// ============================================================================
// MITRA - Face Enrollment
// ============================================================================
// Cadastro facial: recebe foto do app, envia para totem Control iD
// ============================================================================

import { serve } from "std/http/server";
import {
  handleCorsOptions,
  createServiceClient,
  jsonResponse,
  badRequest,
  notFound,
  internalError,
  validate,
  schemas,
  recordEvent,
  captureException,
  ControlIdClient,
  handleHealthCheck,
  authorizeUserOrStaff,
} from "../_shared/mod.ts";

const CORS_PROFILE = "app";

serve(async (req: Request) => {
  const corsResponse = handleCorsOptions(req, CORS_PROFILE);
  if (corsResponse) return corsResponse;

  // Health check
  const healthResponse = handleHealthCheck(req);
  if (healthResponse) return healthResponse;

  const supabase = createServiceClient();
  const url = new URL(req.url);
  const action = url.pathname.split("/").pop();
  const requestOrigin = req.headers.get("Origin");

  try {
    switch (action) {
      // ═══════ POST /face-enrollment/enroll ═══════
      // Body: { user_id, gym_id, image_base64 }
      case "enroll": {
        const body = await req.json();
        const validation = validate(body, schemas.faceEnroll);
        if (!validation.valid) {
          return badRequest(
            "Validação falhou",
            validation.errors,
            { corsProfile: CORS_PROFILE, requestOrigin },
          );
        }

        const { user_id, gym_id, image_base64 } = body;

        // Auth: somente o próprio usuário (JWT) ou staff pode cadastrar face
        const authzEnroll = await authorizeUserOrStaff(
          supabase,
          req.headers.get("Authorization"),
          user_id,
        );
        if (authzEnroll instanceof Response) return authzEnroll;

        // 1. Buscar perfil e dispositivo
        const { data: profile } = await supabase
          .from("profiles")
          .select("id, full_name, controlid_user_id")
          .eq("id", user_id)
          .single();

        if (!profile) {
          return notFound("Usuário não encontrado", {
            corsProfile: CORS_PROFILE,
            requestOrigin,
          });
        }

        const { data: device } = await supabase
          .from("controlid_devices")
          .select("*")
          .eq("gym_id", gym_id)
          .eq("status", "online")
          .single();

        if (!device) {
          return jsonResponse(
            { error: "Dispositivo Control iD offline ou não configurado" },
            503,
            { corsProfile: CORS_PROFILE, requestOrigin },
          );
        }

        // 2. Login no dispositivo Control iD
        const client = new ControlIdClient(device.device_ip);
        const loginOk = await client.login();
        if (!loginOk) {
          return jsonResponse(
            { error: "Falha ao conectar com dispositivo Control iD" },
            503,
            { corsProfile: CORS_PROFILE, requestOrigin },
          );
        }

        // 3. Criar usuário no dispositivo se não existe
        let ctrlUserId = profile.controlid_user_id;
        if (!ctrlUserId) {
          // Gerar ID atômico via sequence do PostgreSQL (sem risco de colisão)
          const { data: seqResult } = await supabase.rpc("next_controlid_user_id");
          ctrlUserId = seqResult;
          if (!ctrlUserId) {
            return internalError("Falha ao gerar controlid_user_id", {
              corsProfile: CORS_PROFILE,
              requestOrigin,
            });
          }
          await client.createObjects("users", [
            { id: ctrlUserId, name: profile.full_name, registration: user_id },
          ]);
        }

        // 4. Enviar foto para enrollment facial
        const imageBuffer = Uint8Array.from(atob(image_base64), (c) => c.charCodeAt(0));
        const enrollResult = await client.enrollFace(ctrlUserId, imageBuffer, true);

        if (enrollResult.error) {
          return badRequest(
            "Falha no enrollment facial",
            {
              detail: enrollResult.error,
              match_user_id: enrollResult.match_user_id,
            },
            { corsProfile: CORS_PROFILE, requestOrigin },
          );
        }

        // 5. Atualizar perfil no Supabase
        await supabase
          .from("profiles")
          .update({
            controlid_user_id: ctrlUserId,
            face_enrolled: true,
            face_enrolled_at: new Date().toISOString(),
          })
          .eq("id", user_id);

        // 6. Registrar dados do enrollment
        await supabase.from("user_face_data").insert({
          user_id,
          gym_id,
          controlid_device_id: device.device_id,
          enrollment_method: "app_camera",
          image_kept: false,
        });

        // 7. Se Plano Total, replicar para outras unidades
        const { data: sub } = await supabase
          .from("subscriptions")
          .select("plans!inner(multi_gym_access)")
          .eq("user_id", user_id)
          .eq("status", "active")
          .single();

        if (sub?.plans?.multi_gym_access) {
          // Buscar dispositivos de outras unidades
          const { data: otherDevices } = await supabase
            .from("controlid_devices")
            .select("*")
            .neq("gym_id", gym_id)
            .eq("status", "online");

          for (const otherDev of otherDevices || []) {
            try {
              const otherClient = new ControlIdClient(otherDev.device_ip);
              const otherLoginOk = await otherClient.login();
              if (!otherLoginOk) continue;

              // Criar usuário
              await otherClient.createObjects("users", [
                { id: ctrlUserId, name: profile.full_name, registration: user_id },
              ]);
              // Enviar face
              await otherClient.enrollFace(ctrlUserId, imageBuffer, false);

              await supabase.from("user_face_data").insert({
                user_id,
                gym_id: otherDev.gym_id,
                controlid_device_id: otherDev.device_id,
                enrollment_method: "replication",
                image_kept: false,
              });
            } catch (err) {
              console.error(`[Enrollment] Replica falhou em ${otherDev.device_ip}:`, err);
            }
          }
        }

        // 8. Registrar evento
        await recordEvent(supabase, {
          category: "access",
          eventType: "user.face_enrolled",
          aggregateType: "user",
          aggregateId: user_id,
          actorId: user_id,
          data: { gym_id, device_id: device.device_id, method: "app_camera" },
          gymId: gym_id,
        });

        return jsonResponse(
          { ok: true, controlid_user_id: ctrlUserId },
          200,
          { corsProfile: CORS_PROFILE, requestOrigin },
        );
      }

      // ═══════ GET /face-enrollment/status?user_id=xxx ═══════
      case "status": {
        const userId = url.searchParams.get("user_id");
        if (!userId) {
          return badRequest("user_id required", undefined, {
            corsProfile: CORS_PROFILE,
            requestOrigin,
          });
        }

        // Auth: somente o próprio usuário (JWT) ou staff pode ver status
        const authzStatus = await authorizeUserOrStaff(
          supabase,
          req.headers.get("Authorization"),
          userId,
        );
        if (authzStatus instanceof Response) return authzStatus;

        const { data: profile } = await supabase
          .from("profiles")
          .select("face_enrolled, face_enrolled_at, controlid_user_id")
          .eq("id", userId)
          .single();

        const { data: enrollments } = await supabase
          .from("user_face_data")
          .select("gym_id, controlid_device_id, enrolled_at, template_status, enrollment_method, gym:gyms(name)")
          .eq("user_id", userId)
          .order("enrolled_at", { ascending: false });

        return jsonResponse(
          {
            enrolled: profile?.face_enrolled || false,
            enrolled_at: profile?.face_enrolled_at,
            controlid_user_id: profile?.controlid_user_id,
            devices: enrollments || [],
          },
          200,
          { corsProfile: CORS_PROFILE, requestOrigin },
        );
      }

      // ═══════ POST /face-enrollment/re-enroll ═══════
      case "re-enroll": {
        const body = await req.json();
        const validation = validate(body, schemas.faceEnroll);
        if (!validation.valid) {
          return badRequest(
            "Validação falhou",
            validation.errors,
            { corsProfile: CORS_PROFILE, requestOrigin },
          );
        }

        const { user_id, gym_id, image_base64 } = body;

        // Auth: somente o próprio usuário (JWT) ou staff pode re-cadastrar face
        const authzReEnroll = await authorizeUserOrStaff(
          supabase,
          req.headers.get("Authorization"),
          user_id,
        );
        if (authzReEnroll instanceof Response) return authzReEnroll;

        const { data: profile } = await supabase
          .from("profiles")
          .select("id, full_name, controlid_user_id")
          .eq("id", user_id)
          .single();

        if (!profile?.controlid_user_id) {
          return badRequest(
            "Usuário não tem enrollment anterior. Use /enroll.",
            undefined,
            { corsProfile: CORS_PROFILE, requestOrigin },
          );
        }

        const { data: device } = await supabase
          .from("controlid_devices")
          .select("*")
          .eq("gym_id", gym_id)
          .eq("status", "online")
          .single();

        if (!device) {
          return jsonResponse(
            { error: "Dispositivo offline" },
            503,
            { corsProfile: CORS_PROFILE, requestOrigin },
          );
        }

        const client = new ControlIdClient(device.device_ip);
        const loginOk = await client.login();
        if (!loginOk) {
          return jsonResponse(
            { error: "Falha ao conectar" },
            503,
            { corsProfile: CORS_PROFILE, requestOrigin },
          );
        }

        const imageBuffer = Uint8Array.from(atob(image_base64), (c) => c.charCodeAt(0));
        const result = await client.enrollFace(profile.controlid_user_id, imageBuffer, false);
        if (result.error) {
          return badRequest(
            "Falha no re-enrollment",
            result.error,
            { corsProfile: CORS_PROFILE, requestOrigin },
          );
        }

        await supabase
          .from("profiles")
          .update({ face_enrolled_at: new Date().toISOString() })
          .eq("id", user_id);

        await recordEvent(supabase, {
          category: "access",
          eventType: "user.face_updated",
          aggregateType: "user",
          aggregateId: user_id,
          data: { gym_id, method: "re-enrollment" },
          gymId: gym_id,
        });

        return jsonResponse(
          { ok: true },
          200,
          { corsProfile: CORS_PROFILE, requestOrigin },
        );
      }

      default:
        return badRequest("Unknown action", undefined, {
          corsProfile: CORS_PROFILE,
          requestOrigin,
        });
    }
  } catch (error) {
    console.error("[Face Enrollment] Erro:", error);
    await captureException(error, { functionName: "face-enrollment" });
    return internalError("Internal server error", {
      corsProfile: CORS_PROFILE,
      requestOrigin,
    });
  }
});
