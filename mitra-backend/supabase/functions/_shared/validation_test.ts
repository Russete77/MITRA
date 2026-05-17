// ============================================================================
// MITRA - Validation Module Tests
// ============================================================================

import {
  assertEquals,
  assertExists,
  assert,
} from "https://deno.land/std@0.220.1/assert/mod.ts";
import {
  validate,
  ValidationSchema,
  ValidationResult,
  schemas,
} from "./validation.ts";

Deno.test("Validation - Basic valid string", () => {
  const schema: ValidationSchema = {
    name: { type: "string", required: true },
  };
  const data = { name: "John" };
  const result = validate(data, schema);
  assertEquals(result.valid, true);
  assertEquals(result.errors, []);
});

Deno.test("Validation - Required field missing", () => {
  const schema: ValidationSchema = {
    email: { type: "string", required: true },
  };
  const data = {};
  const result = validate(data, schema);
  assertEquals(result.valid, false);
  assert(result.errors.some((e) => e.includes("email")));
  assert(result.errors.some((e) => e.includes("obrigatório")));
});

Deno.test("Validation - Required field is empty string", () => {
  const schema: ValidationSchema = {
    email: { type: "string", required: true },
  };
  const data = { email: "" };
  const result = validate(data, schema);
  assertEquals(result.valid, false);
});

Deno.test("Validation - Required field is null", () => {
  const schema: ValidationSchema = {
    email: { type: "string", required: true },
  };
  const data = { email: null };
  const result = validate(data, schema);
  assertEquals(result.valid, false);
});

Deno.test("Validation - Required field is undefined", () => {
  const schema: ValidationSchema = {
    email: { type: "string", required: true },
  };
  const data = { email: undefined };
  const result = validate(data, schema);
  assertEquals(result.valid, false);
});

Deno.test("Validation - Optional string field omitted", () => {
  const schema: ValidationSchema = {
    nickname: { type: "string" },
  };
  const data = {};
  const result = validate(data, schema);
  assertEquals(result.valid, true);
  assertEquals(result.errors, []);
});

Deno.test("Validation - Optional string field null", () => {
  const schema: ValidationSchema = {
    nickname: { type: "string" },
  };
  const data = { nickname: null };
  const result = validate(data, schema);
  assertEquals(result.valid, true);
});

Deno.test("Validation - Wrong type string instead of number", () => {
  const schema: ValidationSchema = {
    age: { type: "number", required: true },
  };
  const data = { age: "25" };
  const result = validate(data, schema);
  assertEquals(result.valid, false);
  assert(result.errors.some((e) => e.includes("número")));
});

Deno.test("Validation - Wrong type number instead of string", () => {
  const schema: ValidationSchema = {
    name: { type: "string", required: true },
  };
  const data = { name: 123 };
  const result = validate(data, schema);
  assertEquals(result.valid, false);
});

Deno.test("Validation - String minLength valid", () => {
  const schema: ValidationSchema = {
    password: { type: "string", minLength: 8 },
  };
  const data = { password: "password123" };
  const result = validate(data, schema);
  assertEquals(result.valid, true);
});

Deno.test("Validation - String minLength too short", () => {
  const schema: ValidationSchema = {
    password: { type: "string", minLength: 8 },
  };
  const data = { password: "pass" };
  const result = validate(data, schema);
  assertEquals(result.valid, false);
  assert(result.errors.some((e) => e.includes("mínimo")));
});

Deno.test("Validation - String maxLength valid", () => {
  const schema: ValidationSchema = {
    title: { type: "string", maxLength: 50 },
  };
  const data = { title: "Valid Title" };
  const result = validate(data, schema);
  assertEquals(result.valid, true);
});

Deno.test("Validation - String maxLength exceeded", () => {
  const schema: ValidationSchema = {
    title: { type: "string", maxLength: 10 },
  };
  const data = { title: "This is a very long title that exceeds limit" };
  const result = validate(data, schema);
  assertEquals(result.valid, false);
  assert(result.errors.some((e) => e.includes("máximo")));
});

Deno.test("Validation - String pattern valid", () => {
  const schema: ValidationSchema = {
    email: { type: "string", pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ },
  };
  const data = { email: "user@example.com" };
  const result = validate(data, schema);
  assertEquals(result.valid, true);
});

Deno.test("Validation - String pattern invalid", () => {
  const schema: ValidationSchema = {
    email: { type: "string", pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ },
  };
  const data = { email: "invalid-email" };
  const result = validate(data, schema);
  assertEquals(result.valid, false);
  assert(result.errors.some((e) => e.includes("formato")));
});

Deno.test("Validation - Number min valid", () => {
  const schema: ValidationSchema = {
    age: { type: "number", min: 18 },
  };
  const data = { age: 25 };
  const result = validate(data, schema);
  assertEquals(result.valid, true);
});

Deno.test("Validation - Number min boundary", () => {
  const schema: ValidationSchema = {
    age: { type: "number", min: 18 },
  };
  const data = { age: 18 };
  const result = validate(data, schema);
  assertEquals(result.valid, true);
});

Deno.test("Validation - Number min below threshold", () => {
  const schema: ValidationSchema = {
    age: { type: "number", min: 18 },
  };
  const data = { age: 17 };
  const result = validate(data, schema);
  assertEquals(result.valid, false);
  assert(result.errors.some((e) => e.includes("mínimo")));
});

Deno.test("Validation - Number max valid", () => {
  const schema: ValidationSchema = {
    rating: { type: "number", max: 5 },
  };
  const data = { rating: 4 };
  const result = validate(data, schema);
  assertEquals(result.valid, true);
});

Deno.test("Validation - Number max boundary", () => {
  const schema: ValidationSchema = {
    rating: { type: "number", max: 5 },
  };
  const data = { rating: 5 };
  const result = validate(data, schema);
  assertEquals(result.valid, true);
});

Deno.test("Validation - Number max exceeded", () => {
  const schema: ValidationSchema = {
    rating: { type: "number", max: 5 },
  };
  const data = { rating: 6 };
  const result = validate(data, schema);
  assertEquals(result.valid, false);
  assert(result.errors.some((e) => e.includes("máximo")));
});

Deno.test("Validation - Number negative valid", () => {
  const schema: ValidationSchema = {
    balance: { type: "number", min: -1000 },
  };
  const data = { balance: -500 };
  const result = validate(data, schema);
  assertEquals(result.valid, true);
});

Deno.test("Validation - Number zero", () => {
  const schema: ValidationSchema = {
    count: { type: "number", min: 0 },
  };
  const data = { count: 0 };
  const result = validate(data, schema);
  assertEquals(result.valid, true);
});

Deno.test("Validation - Boolean type valid", () => {
  const schema: ValidationSchema = {
    active: { type: "boolean" },
  };
  const data = { active: true };
  const result = validate(data, schema);
  assertEquals(result.valid, true);
});

Deno.test("Validation - Boolean type invalid (string)", () => {
  const schema: ValidationSchema = {
    active: { type: "boolean" },
  };
  const data = { active: "true" };
  const result = validate(data, schema);
  assertEquals(result.valid, false);
});

Deno.test("Validation - Array type valid", () => {
  const schema: ValidationSchema = {
    tags: { type: "array" },
  };
  const data = { tags: ["a", "b", "c"] };
  const result = validate(data, schema);
  assertEquals(result.valid, true);
});

Deno.test("Validation - Array type invalid (object)", () => {
  const schema: ValidationSchema = {
    tags: { type: "array" },
  };
  const data = { tags: { 0: "a" } };
  const result = validate(data, schema);
  assertEquals(result.valid, false);
});

Deno.test("Validation - Array type invalid (string)", () => {
  const schema: ValidationSchema = {
    tags: { type: "array" },
  };
  const data = { tags: "not-an-array" };
  const result = validate(data, schema);
  assertEquals(result.valid, false);
});

Deno.test("Validation - Array empty", () => {
  const schema: ValidationSchema = {
    items: { type: "array" },
  };
  const data = { items: [] };
  const result = validate(data, schema);
  assertEquals(result.valid, true);
});

Deno.test("Validation - Enum valid option", () => {
  const schema: ValidationSchema = {
    status: { type: "string", enum: ["pending", "approved", "rejected"] },
  };
  const data = { status: "approved" };
  const result = validate(data, schema);
  assertEquals(result.valid, true);
});

Deno.test("Validation - Enum invalid option", () => {
  const schema: ValidationSchema = {
    status: { type: "string", enum: ["pending", "approved", "rejected"] },
  };
  const data = { status: "unknown" };
  const result = validate(data, schema);
  assertEquals(result.valid, false);
  assert(result.errors.some((e) => e.includes("deve ser um de")));
});

Deno.test("Validation - Enum with numbers", () => {
  const schema: ValidationSchema = {
    priority: { type: "number", enum: [1, 2, 3] },
  };
  const data = { priority: 2 };
  const result = validate(data, schema);
  assertEquals(result.valid, true);
});

Deno.test("Validation - Multiple fields valid", () => {
  const schema: ValidationSchema = {
    name: { type: "string", required: true },
    age: { type: "number", min: 0 },
    email: { type: "string", pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ },
  };
  const data = {
    name: "John Doe",
    age: 30,
    email: "john@example.com",
  };
  const result = validate(data, schema);
  assertEquals(result.valid, true);
  assertEquals(result.errors, []);
});

Deno.test("Validation - Multiple fields with errors", () => {
  const schema: ValidationSchema = {
    name: { type: "string", required: true, minLength: 2 },
    age: { type: "number", min: 18 },
    email: { type: "string", pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ },
  };
  const data = {
    name: "X",
    age: 16,
    email: "invalid",
  };
  const result = validate(data, schema);
  assertEquals(result.valid, false);
  assertEquals(result.errors.length, 3);
});

// ── Schema Tests ──────────────────────────────────────────

Deno.test("Schemas - profileUpdate valid", () => {
  const data = {
    full_name: "Jane Doe",
    phone: "+5511999999999",
    date_of_birth: "1990-01-15",
  };
  const result = validate(data, schemas.profileUpdate);
  assertEquals(result.valid, true);
});

Deno.test("Schemas - profileUpdate invalid phone", () => {
  const data = {
    phone: "invalid",
  };
  const result = validate(data, schemas.profileUpdate);
  assertEquals(result.valid, false);
});

Deno.test("Schemas - subscriptionUpgrade valid", () => {
  const data = { to_plan_id: "plan-123" };
  const result = validate(data, schemas.subscriptionUpgrade);
  assertEquals(result.valid, true);
});

Deno.test("Schemas - subscriptionUpgrade missing required", () => {
  const data = {};
  const result = validate(data, schemas.subscriptionUpgrade);
  assertEquals(result.valid, false);
});

Deno.test("Schemas - workoutSessionCreate valid", () => {
  const data = { template_id: "tpl-1", gym_id: "gym-1" };
  const result = validate(data, schemas.workoutSessionCreate);
  assertEquals(result.valid, true);
});

Deno.test("Schemas - workoutComplete valid", () => {
  const data = {
    session_id: "session-1",
    exercises_completed: 5,
    rating: 4,
    notes: "Great workout!",
  };
  const result = validate(data, schemas.workoutComplete);
  assertEquals(result.valid, true);
});

Deno.test("Schemas - workoutComplete invalid rating", () => {
  const data = {
    session_id: "session-1",
    rating: 6, // max is 5
  };
  const result = validate(data, schemas.workoutComplete);
  assertEquals(result.valid, false);
});

Deno.test("Schemas - classBook valid", () => {
  const data = {
    class_schedule_id: "sched-1",
    class_date: "2025-03-15",
  };
  const result = validate(data, schemas.classBook);
  assertEquals(result.valid, true);
});

Deno.test("Schemas - classBook invalid date format", () => {
  const data = {
    class_schedule_id: "sched-1",
    class_date: "15/03/2025", // wrong format
  };
  const result = validate(data, schemas.classBook);
  assertEquals(result.valid, false);
});

Deno.test("Schemas - paymentCreate valid", () => {
  const data = {
    subscription_id: "sub-1",
    method: "pix",
  };
  const result = validate(data, schemas.paymentCreate);
  assertEquals(result.valid, true);
});

Deno.test("Schemas - paymentCreate invalid method", () => {
  const data = {
    subscription_id: "sub-1",
    method: "bitcoin", // invalid enum
  };
  const result = validate(data, schemas.paymentCreate);
  assertEquals(result.valid, false);
});

Deno.test("Schemas - paymentCreate all valid methods", () => {
  for (const method of ["pix", "credit_card", "boleto"]) {
    const data = {
      subscription_id: "sub-1",
      method,
    };
    const result = validate(data, schemas.paymentCreate);
    assertEquals(result.valid, true);
  }
});

Deno.test("Schemas - memberCreate valid", () => {
  const data = {
    email: "new@example.com",
    password: "SecurePass123",
    full_name: "John Doe",
  };
  const result = validate(data, schemas.memberCreate);
  assertEquals(result.valid, true);
});

Deno.test("Schemas - memberCreate weak password", () => {
  const data = {
    email: "new@example.com",
    password: "short", // less than 8 chars
    full_name: "John Doe",
  };
  const result = validate(data, schemas.memberCreate);
  assertEquals(result.valid, false);
});

Deno.test("Schemas - memberCreate invalid email", () => {
  const data = {
    email: "invalid-email",
    password: "SecurePass123",
    full_name: "John Doe",
  };
  const result = validate(data, schemas.memberCreate);
  assertEquals(result.valid, false);
});

Deno.test("Schemas - memberCreate valid cpf with formatting", () => {
  const data = {
    email: "new@example.com",
    password: "SecurePass123",
    full_name: "John Doe",
    cpf: "123.456.789-10",
  };
  const result = validate(data, schemas.memberCreate);
  assertEquals(result.valid, true);
});

Deno.test("Schemas - memberCreate cpf without formatting", () => {
  const data = {
    email: "new@example.com",
    password: "SecurePass123",
    full_name: "John Doe",
    cpf: "12345678910",
  };
  const result = validate(data, schemas.memberCreate);
  assertEquals(result.valid, true);
});

Deno.test("Schemas - faceEnroll valid", () => {
  const longBase64 = "data:image/jpeg;base64," + "A".repeat(150);
  const data = {
    user_id: "user-1",
    gym_id: "gym-1",
    image_base64: longBase64,
  };
  const result = validate(data, schemas.faceEnroll);
  assertEquals(result.valid, true);
});

Deno.test("Schemas - faceEnroll short image", () => {
  const data = {
    user_id: "user-1",
    gym_id: "gym-1",
    image_base64: "short", // less than 100 chars
  };
  const result = validate(data, schemas.faceEnroll);
  assertEquals(result.valid, false);
});

Deno.test("Schemas - asaasWebhook valid", () => {
  const data = { event: "payment.created" };
  const result = validate(data, schemas.asaasWebhook);
  assertEquals(result.valid, true);
});

Deno.test("Schemas - controlidWebhook valid", () => {
  const data = {
    device_id: "device-123",
    event_type: "access_granted",
  };
  const result = validate(data, schemas.controlidWebhook);
  assertEquals(result.valid, true);
});

Deno.test("Schemas - signup valid", () => {
  const data = {
    user_id: "uuid-123",
    full_name: "Jane Smith",
    email: "jane@example.com",
  };
  const result = validate(data, schemas.signup);
  assertEquals(result.valid, true);
});

Deno.test("Validation - Object type not supported explicitly but handled", () => {
  const schema: ValidationSchema = {
    metadata: { type: "object" },
  };
  const data = { metadata: { key: "value" } };
  const result = validate(data, schema);
  // Object type is not explicitly validated in the function
  // but typeof check will fail
  assertEquals(result.valid, false);
});

Deno.test("Validation - Combined constraints", () => {
  const schema: ValidationSchema = {
    username: {
      type: "string",
      required: true,
      minLength: 3,
      maxLength: 20,
      pattern: /^[a-zA-Z0-9_]+$/,
    },
  };
  const data = { username: "valid_user_123" };
  const result = validate(data, schema);
  assertEquals(result.valid, true);
});

Deno.test("Validation - Combined constraints failed minLength", () => {
  const schema: ValidationSchema = {
    username: {
      type: "string",
      required: true,
      minLength: 3,
      maxLength: 20,
      pattern: /^[a-zA-Z0-9_]+$/,
    },
  };
  const data = { username: "ab" };
  const result = validate(data, schema);
  assertEquals(result.valid, false);
});

Deno.test("Validation - Combined constraints failed pattern", () => {
  const schema: ValidationSchema = {
    username: {
      type: "string",
      required: true,
      minLength: 3,
      maxLength: 20,
      pattern: /^[a-zA-Z0-9_]+$/,
    },
  };
  const data = { username: "invalid-user!" };
  const result = validate(data, schema);
  assertEquals(result.valid, false);
});

Deno.test("Validation result structure", () => {
  const schema: ValidationSchema = { name: { type: "string", required: true } };
  const result = validate({}, schema);
  assertExists(result.valid);
  assertExists(result.errors);
  assert(Array.isArray(result.errors));
});
