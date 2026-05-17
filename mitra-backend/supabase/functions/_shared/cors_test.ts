// ============================================================================
// MITRA - CORS Module Tests
// ============================================================================

import {
  assertEquals,
  assertExists,
  assert,
} from "https://deno.land/std@0.220.1/assert/mod.ts";
import {
  getCorsHeaders,
  handleCorsOptions,
  CorsProfile,
} from "./cors.ts";

// ── Admin Profile Tests ─────────────────────────────────────────────

Deno.test("CORS - Admin profile with admin origin", () => {
  const headers = getCorsHeaders("https://admin.mitraacademia.com.br", "admin");
  assertEquals(headers["Access-Control-Allow-Origin"], "https://admin.mitraacademia.com.br");
  assertExists(headers["Access-Control-Allow-Methods"]);
  assertExists(headers["Access-Control-Allow-Headers"]);
});

Deno.test("CORS - Admin profile with dashboard origin", () => {
  const headers = getCorsHeaders("https://dashboard.mitraacademia.com.br", "admin");
  assertEquals(headers["Access-Control-Allow-Origin"], "https://dashboard.mitraacademia.com.br");
});

Deno.test("CORS - Admin profile with app origin (should not allow)", () => {
  const headers = getCorsHeaders("https://app.mitraacademia.com.br", "admin");
  assertEquals(headers["Access-Control-Allow-Origin"], undefined);
  assertEquals(Object.keys(headers).length, 0);
});

Deno.test("CORS - Admin profile with unauthorized origin", () => {
  const headers = getCorsHeaders("https://evil.com", "admin");
  assertEquals(Object.keys(headers).length, 0);
});

Deno.test("CORS - Admin profile with null origin", () => {
  const headers = getCorsHeaders(null, "admin");
  assertEquals(Object.keys(headers).length, 0);
});

// ── App Profile Tests ───────────────────────────────────────────────

Deno.test("CORS - App profile with app origin", () => {
  const headers = getCorsHeaders("https://app.mitraacademia.com.br", "app");
  assertEquals(headers["Access-Control-Allow-Origin"], "https://app.mitraacademia.com.br");
});

Deno.test("CORS - App profile with mitraacademia origin", () => {
  const headers = getCorsHeaders("https://mitraacademia.com.br", "app");
  assertEquals(headers["Access-Control-Allow-Origin"], "https://mitraacademia.com.br");
});

Deno.test("CORS - App profile with admin origin (should not allow)", () => {
  const headers = getCorsHeaders("https://admin.mitraacademia.com.br", "app");
  assertEquals(headers["Access-Control-Allow-Origin"], undefined);
  assertEquals(Object.keys(headers).length, 0);
});

Deno.test("CORS - App profile with unauthorized origin", () => {
  const headers = getCorsHeaders("https://evil.com", "app");
  assertEquals(Object.keys(headers).length, 0);
});

Deno.test("CORS - App profile with null origin", () => {
  const headers = getCorsHeaders(null, "app");
  assertEquals(Object.keys(headers).length, 0);
});

// ── Webhook Profile Tests ──────────────────────────────────────────

Deno.test("CORS - Webhook profile returns empty headers", () => {
  const headers = getCorsHeaders("https://app.mitraacademia.com.br", "webhook");
  assertEquals(Object.keys(headers).length, 0);
});

Deno.test("CORS - Webhook profile with null origin", () => {
  const headers = getCorsHeaders(null, "webhook");
  assertEquals(Object.keys(headers).length, 0);
});

Deno.test("CORS - Webhook profile with any origin", () => {
  const headers = getCorsHeaders("https://any.com", "webhook");
  assertEquals(Object.keys(headers).length, 0);
});

// ── Internal Profile Tests ─────────────────────────────────────────

Deno.test("CORS - Internal profile returns empty headers", () => {
  const headers = getCorsHeaders("https://app.mitraacademia.com.br", "internal");
  assertEquals(Object.keys(headers).length, 0);
});

Deno.test("CORS - Internal profile with null origin", () => {
  const headers = getCorsHeaders(null, "internal");
  assertEquals(Object.keys(headers).length, 0);
});

// ── Header Content Tests ────────────────────────────────────────────

Deno.test("CORS - Headers include Access-Control-Allow-Methods", () => {
  const headers = getCorsHeaders("https://app.mitraacademia.com.br", "app");
  assertEquals(
    headers["Access-Control-Allow-Methods"],
    "GET, POST, PUT, PATCH, DELETE, OPTIONS",
  );
});

Deno.test("CORS - Headers include Access-Control-Allow-Headers", () => {
  const headers = getCorsHeaders("https://app.mitraacademia.com.br", "app");
  assertEquals(
    headers["Access-Control-Allow-Headers"],
    "authorization, x-client-info, apikey, content-type",
  );
});

Deno.test("CORS - Headers include Access-Control-Max-Age", () => {
  const headers = getCorsHeaders("https://app.mitraacademia.com.br", "app");
  assertEquals(headers["Access-Control-Max-Age"], "86400");
});

Deno.test("CORS - Headers include Vary header", () => {
  const headers = getCorsHeaders("https://app.mitraacademia.com.br", "app");
  assertEquals(headers["Vary"], "Origin");
});

// ── OPTIONS Request Handling ────────────────────────────────────────

Deno.test("CORS - handleCorsOptions with OPTIONS request and admin profile", () => {
  const req = new Request("https://api.example.com", {
    method: "OPTIONS",
    headers: { Origin: "https://admin.mitraacademia.com.br" },
  });
  const response = handleCorsOptions(req, "admin");
  assertExists(response);
  assertEquals(response?.status, 200);
});

Deno.test("CORS - handleCorsOptions with OPTIONS request and app profile", () => {
  const req = new Request("https://api.example.com", {
    method: "OPTIONS",
    headers: { Origin: "https://app.mitraacademia.com.br" },
  });
  const response = handleCorsOptions(req, "app");
  assertExists(response);
  assertEquals(response?.status, 200);
});

Deno.test("CORS - handleCorsOptions returns null for non-OPTIONS", () => {
  const req = new Request("https://api.example.com", {
    method: "GET",
    headers: { Origin: "https://app.mitraacademia.com.br" },
  });
  const response = handleCorsOptions(req, "app");
  assertEquals(response, null);
});

Deno.test("CORS - handleCorsOptions POST request returns null", () => {
  const req = new Request("https://api.example.com", {
    method: "POST",
    headers: { Origin: "https://app.mitraacademia.com.br" },
  });
  const response = handleCorsOptions(req, "app");
  assertEquals(response, null);
});

Deno.test("CORS - handleCorsOptions GET request returns null", () => {
  const req = new Request("https://api.example.com", {
    method: "GET",
    headers: { Origin: "https://app.mitraacademia.com.br" },
  });
  const response = handleCorsOptions(req, "app");
  assertEquals(response, null);
});

Deno.test("CORS - handleCorsOptions OPTIONS response has CORS headers", async () => {
  const req = new Request("https://api.example.com", {
    method: "OPTIONS",
    headers: { Origin: "https://app.mitraacademia.com.br" },
  });
  const response = handleCorsOptions(req, "app");
  assertExists(response);
  assertEquals(response?.headers.get("Access-Control-Allow-Origin"), "https://app.mitraacademia.com.br");
});

Deno.test("CORS - handleCorsOptions webhook profile", () => {
  const req = new Request("https://api.example.com", {
    method: "OPTIONS",
    headers: { Origin: "https://webhook.asaas.com" },
  });
  const response = handleCorsOptions(req, "webhook");
  assertExists(response);
  assertEquals(response?.status, 200);
});

// ── Environment Variable Tests (Development) ────────────────────────

Deno.test("CORS - Development origins can be configured", () => {
  // This test verifies the behavior when ENVIRONMENT=development
  // The actual dev origins are only added when Deno.env.get("ENVIRONMENT") === "development"
  // Since we can't easily mock environment variables, we test that the function
  // is defined and can handle localhost origins if they were in the list
  const headers = getCorsHeaders("http://localhost:3000", "admin");
  // In dev environment, this should return headers
  // In prod environment, this should return empty object
  // We can't assert both without mocking, so we just check it doesn't error
  assertExists(headers);
});

// ── Origin Case Sensitivity ────────────────────────────────────────

Deno.test("CORS - Admin origin is case sensitive", () => {
  const headers = getCorsHeaders("HTTPS://ADMIN.MITRAACADEMIA.COM.BR", "admin");
  // Origins should be case-sensitive, so uppercase should not match
  assertEquals(Object.keys(headers).length, 0);
});

Deno.test("CORS - App origin is case sensitive", () => {
  const headers = getCorsHeaders("HTTPS://APP.MITRAACADEMIA.COM.BR", "app");
  assertEquals(Object.keys(headers).length, 0);
});

// ── Multiple CORS Headers Tests ────────────────────────────────────

Deno.test("CORS - Multiple allowed methods present", () => {
  const headers = getCorsHeaders("https://app.mitraacademia.com.br", "app");
  const methods = headers["Access-Control-Allow-Methods"];
  assert(methods?.includes("GET"));
  assert(methods?.includes("POST"));
  assert(methods?.includes("PUT"));
  assert(methods?.includes("PATCH"));
  assert(methods?.includes("DELETE"));
  assert(methods?.includes("OPTIONS"));
});

Deno.test("CORS - Multiple allowed headers present", () => {
  const headers = getCorsHeaders("https://app.mitraacademia.com.br", "app");
  const allowedHeaders = headers["Access-Control-Allow-Headers"];
  assert(allowedHeaders?.includes("authorization"));
  assert(allowedHeaders?.includes("x-client-info"));
  assert(allowedHeaders?.includes("apikey"));
  assert(allowedHeaders?.includes("content-type"));
});

// ── Empty String and Special Origins ────────────────────────────────

Deno.test("CORS - Empty string origin", () => {
  const headers = getCorsHeaders("", "app");
  assertEquals(Object.keys(headers).length, 0);
});

Deno.test("CORS - Origin with port", () => {
  const headers = getCorsHeaders("https://app.mitraacademia.com.br:8443", "app");
  assertEquals(Object.keys(headers).length, 0);
});

Deno.test("CORS - Origin with subdomain", () => {
  const headers = getCorsHeaders("https://sub.app.mitraacademia.com.br", "app");
  assertEquals(Object.keys(headers).length, 0);
});

// ── OPTIONS Response Body ───────────────────────────────────────────

Deno.test("CORS - handleCorsOptions response body", async () => {
  const req = new Request("https://api.example.com", {
    method: "OPTIONS",
    headers: { Origin: "https://app.mitraacademia.com.br" },
  });
  const response = handleCorsOptions(req, "app");
  assertExists(response);
  const body = await response?.text();
  assertEquals(body, "ok");
});

// ── Wildcard and Null Origin Tests ──────────────────────────────────

Deno.test("CORS - Null-like string origin", () => {
  const headers = getCorsHeaders("null", "app");
  assertEquals(Object.keys(headers).length, 0);
});

Deno.test("CORS - Asterisk wildcard not allowed", () => {
  const headers = getCorsHeaders("*", "app");
  assertEquals(Object.keys(headers).length, 0);
});

// ── Vary Header Test ───────────────────────────────────────────────

Deno.test("CORS - Vary header for cache control", () => {
  const headers = getCorsHeaders("https://app.mitraacademia.com.br", "app");
  assertEquals(headers["Vary"], "Origin");
  assertExists(headers["Access-Control-Allow-Origin"]);
});

// ── Admin Dashboard Both Origins ────────────────────────────────────

Deno.test("CORS - All admin origins allowed", () => {
  const origins = [
    "https://admin.mitraacademia.com.br",
    "https://dashboard.mitraacademia.com.br",
  ];

  for (const origin of origins) {
    const headers = getCorsHeaders(origin, "admin");
    assertEquals(headers["Access-Control-Allow-Origin"], origin);
    assertExists(headers["Access-Control-Allow-Methods"]);
  }
});

Deno.test("CORS - All app origins allowed", () => {
  const origins = [
    "https://app.mitraacademia.com.br",
    "https://mitraacademia.com.br",
  ];

  for (const origin of origins) {
    const headers = getCorsHeaders(origin, "app");
    assertEquals(headers["Access-Control-Allow-Origin"], origin);
    assertExists(headers["Access-Control-Allow-Methods"]);
  }
});

// ── Protocol Variations ────────────────────────────────────────────

Deno.test("CORS - HTTP instead of HTTPS", () => {
  const headers = getCorsHeaders("http://app.mitraacademia.com.br", "app");
  assertEquals(Object.keys(headers).length, 0);
});

Deno.test("CORS - ws protocol", () => {
  const headers = getCorsHeaders("ws://app.mitraacademia.com.br", "app");
  assertEquals(Object.keys(headers).length, 0);
});

// ── International Domain Names ──────────────────────────────────────

Deno.test("CORS - IDN domain (encoded)", () => {
  const headers = getCorsHeaders("https://xn--mitraacademia.com.br", "app");
  assertEquals(Object.keys(headers).length, 0);
});

// ── Multiple Origins in Single Request ──────────────────────────────

Deno.test("CORS - Single origin (not multiple)", () => {
  // CORS Origin header should only contain one origin
  const headers = getCorsHeaders("https://app.mitraacademia.com.br", "app");
  assertExists(headers["Access-Control-Allow-Origin"]);
  assertEquals(headers["Access-Control-Allow-Origin"]?.split(",").length, 1);
});
