// ============================================================================
// MITRA - Admin API - Members Route Handler
// ============================================================================
// Member listing, creation, and detail retrieval.
// ============================================================================

import { jsonResponse, forbidden } from "../../_shared/mod.ts";
import type { RouteContext } from "./_types.ts";

/**
 * Garante que `memberId` pertence à mesma organização do staff autenticado.
 * Bloqueia IDOR cross-tenant (service role ignora RLS).
 */
async function memberInOrg(
  // deno-lint-ignore no-explicit-any
  supabase: any,
  memberId: string,
  organizationId: string,
): Promise<boolean> {
  const { data } = await supabase
    .from("profiles")
    .select("id")
    .eq("id", memberId)
    .eq("organization_id", organizationId)
    .maybeSingle();
  return !!data;
}

export async function handleMembers(ctx: RouteContext): Promise<Response> {
  const { supabase, url, method, req, profile, corsOpts, action } = ctx;

  if (action === "index") {
    const page = parseInt(url.searchParams.get("page") || "1");
    const limit = parseInt(url.searchParams.get("limit") || "25");
    const offset = (page - 1) * limit;
    const search = url.searchParams.get("search");
    const status = url.searchParams.get("status");
    const gymId = url.searchParams.get("gym_id");
    const enrolled = url.searchParams.get("face_enrolled");

    let query = supabase
      .from("profiles")
      .select(
        `
        *, subscriptions(*, plans(name, slug, price), home_gym:gyms(id, name))
      `,
        { count: "exact" }
      )
      .eq("role", "student")
      .eq("organization_id", profile.organization_id)
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1);

    if (search) query = query.ilike("full_name", `%${search}%`);
    if (enrolled === "true") query = query.eq("face_enrolled", true);
    if (enrolled === "false") query = query.eq("face_enrolled", false);

    const { data, count } = await query;
    return jsonResponse({ members: data, total: count, page, limit }, 200, corsOpts);
  }

  if (action === "create" && method === "POST") {
    if (!["receptionist", "manager", "owner", "admin"].includes(profile.role)) {
      return forbidden("Only staff can create members", corsOpts);
    }

    const { email, password, full_name, cpf, phone, plan_id, home_gym_id } = await req.json();

    // Criar user no auth
    const { data: authUser, error: authErr } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name },
    });

    if (authErr) {
      return jsonResponse({ error: authErr.message }, 400, corsOpts);
    }

    // Atualizar perfil
    await supabase.from("profiles").update({
      full_name,
      cpf,
      phone,
      organization_id: profile.organization_id,
    }).eq("id", authUser.user.id);

    // Criar assinatura
    if (plan_id && home_gym_id) {
      await supabase.from("subscriptions").insert({
        user_id: authUser.user.id,
        plan_id,
        home_gym_id,
        status: "active",
      });
    }

    return jsonResponse({ user_id: authUser.user.id }, 200, corsOpts);
  }

  // GET /admin-api/members/export — CSV export
  if (action === "export" && method === "GET") {
    const { data: allMembers } = await supabase
      .from("profiles")
      .select(`
        id, full_name, phone, cpf, face_enrolled, total_checkins, current_streak,
        last_checkin_at, created_at,
        subscriptions(status, plans(name, price))
      `)
      .eq("role", "student")
      .eq("organization_id", profile.organization_id)
      .order("created_at", { ascending: false });

    // email vive em auth.users, não em profiles — montar um mapa id -> email
    const emailById = new Map<string, string>();
    try {
      const { data: authList } = await supabase.auth.admin.listUsers({ page: 1, perPage: 1000 });
      for (const u of authList?.users ?? []) {
        if (u.id && u.email) emailById.set(u.id, u.email);
      }
    } catch (_) { /* export ainda funciona sem email */ }

    const rows = (allMembers ?? []).map((m: any) => {
      const activeSub = (m.subscriptions ?? []).find((s: any) => s.status === "active");
      return [
        m.full_name ?? "",
        emailById.get(m.id) ?? "",
        m.phone ?? "",
        m.cpf ?? "",
        m.face_enrolled ? "Sim" : "Não",
        activeSub?.plans?.name ?? "Sem plano",
        activeSub?.status ?? "—",
        activeSub?.plans?.price?.toFixed(2) ?? "0.00",
        m.total_checkins ?? 0,
        m.current_streak ?? 0,
        m.last_checkin_at ?? "—",
        m.created_at?.split("T")[0] ?? "—",
      ].join(",");
    });

    const header = "Nome,Email,Telefone,CPF,Facial,Plano,Status,Valor,Check-ins,Sequência,Último Check-in,Membro Desde";
    const csv = [header, ...rows].join("\n");

    return new Response(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="membros_${new Date().toISOString().split("T")[0]}.csv"`,
        ...Object.fromEntries(new Headers({
          "Access-Control-Allow-Origin": corsOpts.requestOrigin || "*",
          "Access-Control-Allow-Credentials": "true",
        })),
      },
    });
  }

  // PUT /admin-api/members/{userId} — Update member
  if (method === "PUT" && action !== "index" && action !== "create") {
    const memberId = action;
    if (!(await memberInOrg(supabase, memberId, profile.organization_id))) {
      return forbidden("Member not in your organization", corsOpts);
    }
    const body = await req.json();
    const { full_name, phone, cpf, email } = body;

    const updates: Record<string, unknown> = {};
    if (full_name !== undefined) updates.full_name = full_name;
    if (phone !== undefined) updates.phone = phone;
    if (cpf !== undefined) updates.cpf = cpf;

    if (Object.keys(updates).length > 0) {
      const { error } = await supabase
        .from("profiles")
        .update(updates)
        .eq("id", memberId);
      if (error) return jsonResponse({ error: error.message }, 400, corsOpts);
    }

    // Update email in auth if provided
    if (email) {
      const { error: authErr } = await supabase.auth.admin.updateUserById(memberId, { email });
      if (authErr) return jsonResponse({ error: authErr.message }, 400, corsOpts);
    }

    return jsonResponse({ ok: true }, 200, corsOpts);
  }

  // POST /admin-api/members/{userId}/subscription
  if (action !== "index" && action !== "create" && ctx.subAction === "subscription" && method === "POST") {
    const memberId = action;
    if (!(await memberInOrg(supabase, memberId, profile.organization_id))) {
      return forbidden("Member not in your organization", corsOpts);
    }
    const { action: subAction, subscription_id, plan_id, home_gym_id } = await req.json();

    if (subAction === "pause") {
      const { error } = await supabase
        .from("subscriptions")
        .update({ status: "paused", paused_at: new Date().toISOString() })
        .eq("id", subscription_id)
        .eq("user_id", memberId);
      if (error) return jsonResponse({ error: error.message }, 400, corsOpts);

      // Record event
      await supabase.from("subscription_changes").insert({
        subscription_id,
        change_type: "pause",
        changed_by: ctx.userId,
        to_status: "paused",
      });
      return jsonResponse({ ok: true, status: "paused" }, 200, corsOpts);
    }

    if (subAction === "cancel") {
      const { error } = await supabase
        .from("subscriptions")
        .update({ status: "cancelled", cancelled_at: new Date().toISOString(), end_date: new Date().toISOString() })
        .eq("id", subscription_id)
        .eq("user_id", memberId);
      if (error) return jsonResponse({ error: error.message }, 400, corsOpts);

      await supabase.from("subscription_changes").insert({
        subscription_id,
        change_type: "cancel",
        changed_by: ctx.userId,
        to_status: "cancelled",
      });
      return jsonResponse({ ok: true, status: "cancelled" }, 200, corsOpts);
    }

    if (subAction === "reactivate") {
      const { error } = await supabase
        .from("subscriptions")
        .update({ status: "active", paused_at: null, cancelled_at: null, end_date: null })
        .eq("id", subscription_id)
        .eq("user_id", memberId);
      if (error) return jsonResponse({ error: error.message }, 400, corsOpts);

      await supabase.from("subscription_changes").insert({
        subscription_id,
        change_type: "reactivate",
        changed_by: ctx.userId,
        to_status: "active",
      });
      return jsonResponse({ ok: true, status: "active" }, 200, corsOpts);
    }

    if (subAction === "create") {
      const { data: newSub, error } = await supabase
        .from("subscriptions")
        .insert({
          user_id: memberId,
          plan_id,
          home_gym_id,
          status: "active",
          start_date: new Date().toISOString(),
        })
        .select("id")
        .single();
      if (error) return jsonResponse({ error: error.message }, 400, corsOpts);
      return jsonResponse({ ok: true, subscription_id: newSub?.id }, 200, corsOpts);
    }

    return jsonResponse({ error: "Invalid subscription action" }, 400, corsOpts);
  }

  // GET /admin-api/members/{user_id}
  if (action !== "index" && action !== "create") {
    const memberId = action;
    const { data: raw } = await supabase
      .from("profiles")
      .select(
        `
        *,
        subscriptions(*, plans(*), home_gym:gyms(*)),
        check_ins(id, checked_in_at, gym:gyms(name), duration_minutes),
        payments(id, amount, status, due_date, method, paid_at),
        physical_assessments!physical_assessments_user_id_fkey(*, assessed_by:profiles!physical_assessments_assessed_by_fkey(full_name)),
        user_face_data(*, gym:gyms(name))
      `
      )
      .eq("id", memberId)
      .eq("organization_id", profile.organization_id)
      .single();

    if (!raw) {
      return jsonResponse({ error: "Member not found" }, 404, corsOpts);
    }

    // Fetch email from auth.users (not in profiles table)
    let email = raw.email ?? "";
    if (!email) {
      const { data: authData } = await supabase.auth.admin.getUserById(memberId);
      email = authData?.user?.email ?? "";
    }

    // Transform to match frontend MemberDetail type
    const activeSub = (raw.subscriptions ?? []).find((s: any) => s.status === "active");
    const member = {
      ...raw,
      email,
      subscription_status: activeSub?.status ?? null,
      plan_name: activeSub?.plans?.name ?? null,
      subscriptions: (raw.subscriptions ?? []).map((s: any) => ({
        id: s.id,
        plan_id: s.plan_id,
        plan_name: s.plans?.name ?? "—",
        plan_type: s.plans?.slug ?? "",
        status: s.status,
        start_date: s.start_date,
        end_date: s.end_date,
        cancelled_at: s.cancelled_at,
      })),
      recent_checkins: (raw.check_ins ?? [])
        .sort((a: any, b: any) => new Date(b.checked_in_at).getTime() - new Date(a.checked_in_at).getTime())
        .slice(0, 20)
        .map((c: any) => ({
          id: c.id,
          gym_name: c.gym?.name ?? "—",
          checked_in_at: c.checked_in_at,
          checked_out_at: null,
          duration_minutes: c.duration_minutes,
        })),
      payments: (raw.payments ?? [])
        .sort((a: any, b: any) => new Date(b.due_date).getTime() - new Date(a.due_date).getTime())
        .slice(0, 20),
    };
    // Remove raw nested keys
    delete member.check_ins;
    delete member.physical_assessments;
    delete member.user_face_data;

    return jsonResponse({ member }, 200, corsOpts);
  }

  return jsonResponse({ error: "Not found" }, 404, corsOpts);
}
