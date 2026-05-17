// ============================================================================
// MITRA - Job Queue Processor
// ============================================================================
// Processes async jobs: push notifications, emails, badge checks, etc.
// Called by cron every minute or on-demand.
// ============================================================================

import { serve } from "std/http/server";
import {
  handleCorsOptions,
  createServiceClient,
  jsonResponse,
  captureException,
  handleHealthCheck,
  requireServiceAuth,
} from "../_shared/mod.ts";

const MAX_JOBS_PER_RUN = 10;

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return handleCorsOptions(req, "internal");
  }

  const healthResponse = handleHealthCheck(req);
  if (healthResponse) return healthResponse;

  // Internal-only: cron / server-to-server credentials required
  const authError = requireServiceAuth(req);
  if (authError) return authError;

  try {
    const supabase = createServiceClient();
    let processedCount = 0;
    let errorCount = 0;

    for (let i = 0; i < MAX_JOBS_PER_RUN; i++) {
      // Claim next job atomically
      const { data: jobs } = await supabase.rpc("claim_next_job");

      if (!jobs || jobs.length === 0) break;

      const job = jobs[0];
      console.log(`[Jobs] Processing ${job.job_type} (${job.id}), attempt ${job.attempts}`);

      try {
        switch (job.job_type) {
          case "push_notification":
            await processPushNotification(supabase, job.payload);
            break;

          case "email":
            await processEmail(supabase, job.payload);
            break;

          case "badge_check":
            await processBadgeCheck(supabase, job.payload);
            break;

          case "streak_update":
            await processStreakUpdate(supabase, job.payload);
            break;

          case "churn_campaign_send":
            await processChurnCampaignSend(supabase, job.payload);
            break;

          default:
            console.warn(`[Jobs] Unknown job type: ${job.job_type}`);
        }

        await supabase.rpc("complete_job", { p_job_id: job.id, p_success: true });
        processedCount++;
      } catch (jobError) {
        console.error(`[Jobs] Error processing ${job.job_type}:`, jobError);
        await supabase.rpc("complete_job", {
          p_job_id: job.id,
          p_success: false,
          p_error: jobError instanceof Error ? jobError.message : "Unknown error",
        });
        errorCount++;
      }
    }

    console.log(`[Jobs] Done. Processed: ${processedCount}, Errors: ${errorCount}`);
    return jsonResponse({
      processed: processedCount,
      errors: errorCount,
    }, 200, { corsProfile: "internal" });

  } catch (error) {
    console.error("[Jobs] Fatal error:", error);
    await captureException(error, { functionName: "process-jobs" });
    return jsonResponse({ error: "Internal server error" }, 500, { corsProfile: "internal" });
  }
});

// ═══════════════════════════════════════════════════════════
// JOB HANDLERS
// ═══════════════════════════════════════════════════════════

async function processPushNotification(supabase: any, payload: any) {
  const { user_id, title, body, data } = payload;
  if (!user_id || !title) return;

  // Get push token
  const { data: prefs } = await supabase
    .from("notification_preferences")
    .select("push_enabled, onesignal_player_id")
    .eq("user_id", user_id)
    .single();

  if (!prefs?.push_enabled || !prefs?.onesignal_player_id) return;

  const onesignalAppId = Deno.env.get("ONESIGNAL_APP_ID");
  const onesignalApiKey = Deno.env.get("ONESIGNAL_API_KEY");
  if (!onesignalAppId || !onesignalApiKey) return;

  const response = await fetch("https://onesignal.com/api/v1/notifications", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Basic ${onesignalApiKey}`,
    },
    body: JSON.stringify({
      app_id: onesignalAppId,
      include_player_ids: [prefs.onesignal_player_id],
      headings: { en: title },
      contents: { en: body },
      data: data || {},
    }),
  });

  if (!response.ok) {
    throw new Error(`OneSignal error: ${response.status}`);
  }
}

async function processEmail(supabase: any, payload: any) {
  const { to, subject, html } = payload;
  if (!to || !subject) return;

  // Use Resend or similar email service
  const resendApiKey = Deno.env.get("RESEND_API_KEY");
  if (!resendApiKey) {
    console.warn("[Jobs/Email] RESEND_API_KEY not configured, skipping");
    return;
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${resendApiKey}`,
    },
    body: JSON.stringify({
      from: "MITRA Academia <noreply@mitra.com.br>",
      to: [to],
      subject,
      html: html || `<p>${subject}</p>`,
    }),
  });

  if (!response.ok) {
    throw new Error(`Resend error: ${response.status}`);
  }
}

async function processBadgeCheck(supabase: any, payload: any) {
  const { user_id } = payload;
  if (!user_id) return;

  const { data: newBadges } = await supabase.rpc("check_and_award_badges", {
    p_user_id: user_id,
  });

  // Create notification for each new badge
  if (newBadges && newBadges.length > 0) {
    for (const badge of newBadges) {
      await supabase.from("notifications").insert({
        user_id,
        title: `${badge.badge_icon} Nova Conquista!`,
        body: `Você desbloqueou "${badge.badge_name}"! +${badge.xp_earned} XP`,
        type: "badge",
        data: { badge_slug: badge.badge_slug },
        sent_via: ["push"],
      });

      // Enqueue push notification
      await supabase.rpc("enqueue_job", {
        p_job_type: "push_notification",
        p_payload: {
          user_id,
          title: `${badge.badge_icon} Nova Conquista!`,
          body: `Você desbloqueou "${badge.badge_name}"! +${badge.xp_earned} XP`,
          data: { badge_slug: badge.badge_slug },
        },
      });
    }
  }
}

async function processStreakUpdate(supabase: any, payload: any) {
  const { user_id } = payload;
  if (!user_id) return;

  await supabase.rpc("update_user_streak", { p_user_id: user_id });
}

async function processChurnCampaignSend(supabase: any, payload: any) {
  const { campaign_id, user_id, title, body } = payload;
  if (!campaign_id || !user_id) return;

  // Create notification
  await supabase.from("notifications").insert({
    user_id,
    title,
    body,
    type: "churn_campaign",
    data: { campaign_id },
    sent_via: ["push"],
  });

  // Enqueue push
  await supabase.rpc("enqueue_job", {
    p_job_type: "push_notification",
    p_payload: { user_id, title, body, data: { campaign_id } },
  });

  // Mark target as sent
  await supabase
    .from("churn_campaign_targets")
    .update({ status: "sent", sent_at: new Date().toISOString() })
    .eq("campaign_id", campaign_id)
    .eq("user_id", user_id);
}
