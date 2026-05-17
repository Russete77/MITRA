/**
 * Health check handler for Edge Functions.
 * Returns early with status if request targets /health or ?health=true.
 */
export function handleHealthCheck(req: Request): Response | null {
  const url = new URL(req.url);
  if (url.pathname.endsWith("/health") || url.searchParams.get("health") === "true") {
    return new Response(
      JSON.stringify({
        status: "ok",
        timestamp: new Date().toISOString(),
        function: url.pathname.split("/").filter(Boolean).pop() || "unknown",
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
      }
    );
  }
  return null;
}
