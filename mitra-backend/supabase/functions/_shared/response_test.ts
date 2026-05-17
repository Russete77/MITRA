// ============================================================================
// MITRA - Response Module Tests
// ============================================================================

import {
  assertEquals,
  assertExists,
  assert,
} from "https://deno.land/std@0.220.1/assert/mod.ts";
import {
  jsonResponse,
  badRequest,
  unauthorized,
  forbidden,
  notFound,
  internalError,
  ErrorResponse,
} from "./response.ts";

// ── jsonResponse Tests ──────────────────────────────────────────────

Deno.test("Response - jsonResponse default status is 200", () => {
  const response = jsonResponse({ data: "test" });
  assertEquals(response.status, 200);
});

Deno.test("Response - jsonResponse custom status", () => {
  const response = jsonResponse({ data: "test" }, 201);
  assertEquals(response.status, 201);
});

Deno.test("Response - jsonResponse returns JSON content-type", () => {
  const response = jsonResponse({ data: "test" });
  assertEquals(response.headers.get("Content-Type"), "application/json");
});

Deno.test("Response - jsonResponse serializes data correctly", async () => {
  const data = { success: true, id: 123, message: "Created" };
  const response = jsonResponse(data, 201);
  const body = await response.json();
  assertEquals(body.success, true);
  assertEquals(body.id, 123);
  assertEquals(body.message, "Created");
});

Deno.test("Response - jsonResponse with ErrorResponse", () => {
  const errorData: ErrorResponse = {
    error: "Something went wrong",
    code: "INTERNAL_ERROR",
  };
  const response = jsonResponse(errorData, 500);
  assertEquals(response.status, 500);
});

Deno.test("Response - jsonResponse includes CORS headers when profile specified", () => {
  const response = jsonResponse({ data: "test" }, 200, {
    corsProfile: "app",
    requestOrigin: "https://app.mitraacademia.com.br",
  });
  assertEquals(
    response.headers.get("Access-Control-Allow-Origin"),
    "https://app.mitraacademia.com.br",
  );
});

Deno.test("Response - jsonResponse without CORS headers when no profile", () => {
  const response = jsonResponse({ data: "test" });
  assertEquals(response.headers.get("Access-Control-Allow-Origin"), null);
});

Deno.test("Response - jsonResponse with admin CORS profile", () => {
  const response = jsonResponse({ data: "test" }, 200, {
    corsProfile: "admin",
    requestOrigin: "https://admin.mitraacademia.com.br",
  });
  assertEquals(
    response.headers.get("Access-Control-Allow-Origin"),
    "https://admin.mitraacademia.com.br",
  );
});

Deno.test("Response - jsonResponse with webhook CORS profile (no headers)", () => {
  const response = jsonResponse({ data: "test" }, 200, {
    corsProfile: "webhook",
    requestOrigin: "https://webhook.example.com",
  });
  assertEquals(response.headers.get("Access-Control-Allow-Origin"), null);
});

Deno.test("Response - jsonResponse with invalid origin returns no CORS", () => {
  const response = jsonResponse({ data: "test" }, 200, {
    corsProfile: "app",
    requestOrigin: "https://evil.com",
  });
  assertEquals(response.headers.get("Access-Control-Allow-Origin"), null);
});

// ── badRequest Tests ────────────────────────────────────────────────

Deno.test("Response - badRequest status is 400", () => {
  const response = badRequest("Invalid input");
  assertEquals(response.status, 400);
});

Deno.test("Response - badRequest includes error message", async () => {
  const response = badRequest("Email is invalid");
  const body = await response.json();
  assertEquals(body.error, "Email is invalid");
});

Deno.test("Response - badRequest includes BAD_REQUEST code", async () => {
  const response = badRequest("Test error");
  const body = await response.json();
  assertEquals(body.code, "BAD_REQUEST");
});

Deno.test("Response - badRequest with details", async () => {
  const response = badRequest("Validation failed", {
    field: "email",
    reason: "Invalid format",
  });
  const body = await response.json();
  assertEquals(body.error, "Validation failed");
  assertEquals(body.details.field, "email");
});

Deno.test("Response - badRequest with CORS", () => {
  const response = badRequest("Test error", undefined, {
    corsProfile: "app",
    requestOrigin: "https://app.mitraacademia.com.br",
  });
  assertEquals(response.status, 400);
  assertEquals(
    response.headers.get("Access-Control-Allow-Origin"),
    "https://app.mitraacademia.com.br",
  );
});

Deno.test("Response - badRequest returns JSON", () => {
  const response = badRequest("Test error");
  assertEquals(response.headers.get("Content-Type"), "application/json");
});

// ── unauthorized Tests ──────────────────────────────────────────────

Deno.test("Response - unauthorized status is 401", () => {
  const response = unauthorized();
  assertEquals(response.status, 401);
});

Deno.test("Response - unauthorized default message", async () => {
  const response = unauthorized();
  const body = await response.json();
  assertEquals(body.error, "Unauthorized");
});

Deno.test("Response - unauthorized custom message", async () => {
  const response = unauthorized("API key is invalid");
  const body = await response.json();
  assertEquals(body.error, "API key is invalid");
});

Deno.test("Response - unauthorized includes UNAUTHORIZED code", async () => {
  const response = unauthorized();
  const body = await response.json();
  assertEquals(body.code, "UNAUTHORIZED");
});

Deno.test("Response - unauthorized with CORS", () => {
  const response = unauthorized("Token expired", {
    corsProfile: "app",
    requestOrigin: "https://app.mitraacademia.com.br",
  });
  assertEquals(response.status, 401);
  assertEquals(
    response.headers.get("Access-Control-Allow-Origin"),
    "https://app.mitraacademia.com.br",
  );
});

// ── forbidden Tests ────────────────────────────────────────────────

Deno.test("Response - forbidden status is 403", () => {
  const response = forbidden();
  assertEquals(response.status, 403);
});

Deno.test("Response - forbidden default message", async () => {
  const response = forbidden();
  const body = await response.json();
  assertEquals(body.error, "Forbidden");
});

Deno.test("Response - forbidden custom message", async () => {
  const response = forbidden("Access denied");
  const body = await response.json();
  assertEquals(body.error, "Access denied");
});

Deno.test("Response - forbidden includes FORBIDDEN code", async () => {
  const response = forbidden();
  const body = await response.json();
  assertEquals(body.code, "FORBIDDEN");
});

Deno.test("Response - forbidden with CORS", () => {
  const response = forbidden("User not authorized", {
    corsProfile: "app",
    requestOrigin: "https://app.mitraacademia.com.br",
  });
  assertEquals(response.status, 403);
  assertEquals(
    response.headers.get("Access-Control-Allow-Origin"),
    "https://app.mitraacademia.com.br",
  );
});

// ── notFound Tests ────────────────────────────────────────────────

Deno.test("Response - notFound status is 404", () => {
  const response = notFound();
  assertEquals(response.status, 404);
});

Deno.test("Response - notFound default message", async () => {
  const response = notFound();
  const body = await response.json();
  assertEquals(body.error, "Not found");
});

Deno.test("Response - notFound custom message", async () => {
  const response = notFound("User not found");
  const body = await response.json();
  assertEquals(body.error, "User not found");
});

Deno.test("Response - notFound includes NOT_FOUND code", async () => {
  const response = notFound();
  const body = await response.json();
  assertEquals(body.code, "NOT_FOUND");
});

Deno.test("Response - notFound with CORS", () => {
  const response = notFound("Resource not found", {
    corsProfile: "app",
    requestOrigin: "https://app.mitraacademia.com.br",
  });
  assertEquals(response.status, 404);
  assertEquals(
    response.headers.get("Access-Control-Allow-Origin"),
    "https://app.mitraacademia.com.br",
  );
});

// ── internalError Tests ────────────────────────────────────────────

Deno.test("Response - internalError status is 500", () => {
  const response = internalError();
  assertEquals(response.status, 500);
});

Deno.test("Response - internalError default message", async () => {
  const response = internalError();
  const body = await response.json();
  assertEquals(body.error, "Internal server error");
});

Deno.test("Response - internalError custom message", async () => {
  const response = internalError("Database connection failed");
  const body = await response.json();
  assertEquals(body.error, "Database connection failed");
});

Deno.test("Response - internalError includes INTERNAL_ERROR code", async () => {
  const response = internalError();
  const body = await response.json();
  assertEquals(body.code, "INTERNAL_ERROR");
});

Deno.test("Response - internalError with CORS", () => {
  const response = internalError("Server error", {
    corsProfile: "app",
    requestOrigin: "https://app.mitraacademia.com.br",
  });
  assertEquals(response.status, 500);
  assertEquals(
    response.headers.get("Access-Control-Allow-Origin"),
    "https://app.mitraacademia.com.br",
  );
});

// ── Status Code Tests ────────────────────────────────────────────

Deno.test("Response - All error helpers return correct status codes", () => {
  assertEquals(badRequest("error").status, 400);
  assertEquals(unauthorized("error").status, 401);
  assertEquals(forbidden("error").status, 403);
  assertEquals(notFound("error").status, 404);
  assertEquals(internalError("error").status, 500);
});

Deno.test("Response - jsonResponse supports various status codes", () => {
  assertEquals(jsonResponse({}, 200).status, 200);
  assertEquals(jsonResponse({}, 201).status, 201);
  assertEquals(jsonResponse({}, 204).status, 204);
  assertEquals(jsonResponse({}, 400).status, 400);
  assertEquals(jsonResponse({}, 500).status, 500);
});

// ── CORS Headers in Error Responses ────────────────────────────────

Deno.test("Response - badRequest includes all CORS headers", () => {
  const response = badRequest("Error", undefined, {
    corsProfile: "app",
    requestOrigin: "https://app.mitraacademia.com.br",
  });
  assertExists(response.headers.get("Access-Control-Allow-Origin"));
  assertExists(response.headers.get("Access-Control-Allow-Methods"));
  assertExists(response.headers.get("Access-Control-Allow-Headers"));
});

Deno.test("Response - unauthorized includes CORS headers", () => {
  const response = unauthorized("Error", {
    corsProfile: "admin",
    requestOrigin: "https://admin.mitraacademia.com.br",
  });
  assertExists(response.headers.get("Access-Control-Allow-Origin"));
});

// ── Complex Data Structures ────────────────────────────────────────

Deno.test("Response - jsonResponse with nested objects", async () => {
  const data = {
    user: {
      id: "123",
      name: "John",
      profile: {
        age: 30,
        email: "john@example.com",
      },
    },
  };
  const response = jsonResponse(data);
  const body = await response.json();
  assertEquals(body.user.profile.email, "john@example.com");
});

Deno.test("Response - jsonResponse with arrays", async () => {
  const data = {
    items: [
      { id: 1, name: "Item 1" },
      { id: 2, name: "Item 2" },
      { id: 3, name: "Item 3" },
    ],
  };
  const response = jsonResponse(data);
  const body = await response.json();
  assertEquals(body.items.length, 3);
  assertEquals(body.items[0].name, "Item 1");
});

Deno.test("Response - badRequest with complex details", async () => {
  const details = {
    errors: [
      { field: "email", message: "Invalid email" },
      { field: "password", message: "Too short" },
    ],
  };
  const response = badRequest("Validation failed", details);
  const body = await response.json();
  assertEquals(body.details.errors.length, 2);
});

// ── Empty and Null Values ───────────────────────────────────────────

Deno.test("Response - jsonResponse with empty object", async () => {
  const response = jsonResponse({});
  const body = await response.json();
  assertEquals(Object.keys(body).length, 0);
});

Deno.test("Response - badRequest with null details", async () => {
  const response = badRequest("Error", null);
  const body = await response.json();
  assertEquals(body.details, null);
});

Deno.test("Response - jsonResponse with null values in data", async () => {
  const data = { user: null, message: "Not found" };
  const response = jsonResponse(data);
  const body = await response.json();
  assertEquals(body.user, null);
});

// ── Special Characters and Unicode ──────────────────────────────────

Deno.test("Response - jsonResponse with unicode characters", async () => {
  const data = { message: "Olá Mundo 🌍" };
  const response = jsonResponse(data);
  const body = await response.json();
  assertEquals(body.message, "Olá Mundo 🌍");
});

Deno.test("Response - badRequest with unicode in error message", async () => {
  const response = badRequest("Erro: campo inválido");
  const body = await response.json();
  assertEquals(body.error, "Erro: campo inválido");
});

// ── Multiple CORS Options ────────────────────────────────────────

Deno.test("Response - CORS admin profile in error response", () => {
  const response = internalError("Error", {
    corsProfile: "admin",
    requestOrigin: "https://admin.mitraacademia.com.br",
  });
  assertEquals(
    response.headers.get("Access-Control-Allow-Origin"),
    "https://admin.mitraacademia.com.br",
  );
});

Deno.test("Response - CORS internal profile (no headers)", () => {
  const response = jsonResponse({ data: "test" }, 200, {
    corsProfile: "internal",
    requestOrigin: "https://internal.example.com",
  });
  assertEquals(response.headers.get("Access-Control-Allow-Origin"), null);
});

// ── Error Response Structure ────────────────────────────────────────

Deno.test("Response - Error response has required fields", async () => {
  const response = badRequest("Test error");
  const body = await response.json();
  assertExists(body.error);
  assertExists(body.code);
});

Deno.test("Response - Error code matches response type", async () => {
  assertEquals((await badRequest("error").json()).code, "BAD_REQUEST");
  assertEquals((await unauthorized().json()).code, "UNAUTHORIZED");
  assertEquals((await forbidden().json()).code, "FORBIDDEN");
  assertEquals((await notFound().json()).code, "NOT_FOUND");
  assertEquals((await internalError().json()).code, "INTERNAL_ERROR");
});

// ── CORS Variation Tests ────────────────────────────────────────────

Deno.test("Response - Different CORS origins in same batch", () => {
  const resp1 = jsonResponse({}, 200, {
    corsProfile: "app",
    requestOrigin: "https://app.mitraacademia.com.br",
  });
  const resp2 = jsonResponse({}, 200, {
    corsProfile: "app",
    requestOrigin: "https://mitraacademia.com.br",
  });

  assertEquals(
    resp1.headers.get("Access-Control-Allow-Origin"),
    "https://app.mitraacademia.com.br",
  );
  assertEquals(
    resp2.headers.get("Access-Control-Allow-Origin"),
    "https://mitraacademia.com.br",
  );
});

// ── Response Immutability Test ───────────────────────────────────────

Deno.test("Response - Response object can be used multiple times", async () => {
  const data = { test: "value" };
  const response = jsonResponse(data);

  // Can check status multiple times
  assertEquals(response.status, 200);
  assertEquals(response.status, 200);

  // Can get headers multiple times
  assertEquals(response.headers.get("Content-Type"), "application/json");
  assertEquals(response.headers.get("Content-Type"), "application/json");
});

// ── JSON Serialization Edge Cases ────────────────────────────────────

Deno.test("Response - jsonResponse with boolean values", async () => {
  const data = { success: true, error: false };
  const response = jsonResponse(data);
  const body = await response.json();
  assertEquals(body.success, true);
  assertEquals(body.error, false);
});

Deno.test("Response - jsonResponse with zero and negative numbers", async () => {
  const data = { count: 0, balance: -100, temperature: -273.15 };
  const response = jsonResponse(data);
  const body = await response.json();
  assertEquals(body.count, 0);
  assertEquals(body.balance, -100);
  assertEquals(body.temperature, -273.15);
});

// ── Content Type Consistency ────────────────────────────────────────

Deno.test("Response - All response helpers return JSON content type", () => {
  assertEquals(jsonResponse({}).headers.get("Content-Type"), "application/json");
  assertEquals(badRequest("error").headers.get("Content-Type"), "application/json");
  assertEquals(unauthorized().headers.get("Content-Type"), "application/json");
  assertEquals(forbidden().headers.get("Content-Type"), "application/json");
  assertEquals(notFound().headers.get("Content-Type"), "application/json");
  assertEquals(internalError().headers.get("Content-Type"), "application/json");
});
