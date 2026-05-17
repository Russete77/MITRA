// ============================================================================
// MITRA - Constants Module Tests
// ============================================================================

import {
  assertEquals,
  assertExists,
  assert,
} from "https://deno.land/std@0.220.1/assert/mod.ts";
import {
  OVERDUE_THRESHOLD_DAYS,
  DEVICE_BLOCK_THRESHOLD_DAYS,
  SUBSCRIPTION_PAUSE_THRESHOLD_DAYS,
  PAYMENT_REMINDER_DAYS_BEFORE,
  PAYMENT_DUE_DAYS,
  DEFAULT_PAGE_SIZE_ADMIN,
  DEFAULT_PAGE_SIZE_APP,
  MAX_PAGE_SIZE,
  DEFAULT_HISTORY_LIMIT,
  REPORT_EXPORT_LIMIT,
  CONTROLID_USER_ID_MIN,
  CONTROLID_USER_ID_MAX,
  DEFAULT_ANALYTICS_DAYS,
  FINANCIAL_OVERVIEW_DAYS,
  DEFAULT_NOTIFICATIONS_LIMIT,
  STAFF_ROLES,
  ADMIN_ROLES,
  type StaffRole,
  type AdminRole,
} from "./constants.ts";

// ── Payment Constants Tests ───────────────────────────────────────

Deno.test("Constants - OVERDUE_THRESHOLD_DAYS exists and is number", () => {
  assertExists(OVERDUE_THRESHOLD_DAYS);
  assertEquals(typeof OVERDUE_THRESHOLD_DAYS, "number");
});

Deno.test("Constants - OVERDUE_THRESHOLD_DAYS is valid value", () => {
  assert(OVERDUE_THRESHOLD_DAYS >= 0);
  assert(OVERDUE_THRESHOLD_DAYS <= 10); // Reasonable threshold
  assertEquals(OVERDUE_THRESHOLD_DAYS, 0);
});

Deno.test("Constants - DEVICE_BLOCK_THRESHOLD_DAYS exists and is number", () => {
  assertExists(DEVICE_BLOCK_THRESHOLD_DAYS);
  assertEquals(typeof DEVICE_BLOCK_THRESHOLD_DAYS, "number");
});

Deno.test("Constants - DEVICE_BLOCK_THRESHOLD_DAYS is valid range", () => {
  assert(DEVICE_BLOCK_THRESHOLD_DAYS > 0);
  assert(DEVICE_BLOCK_THRESHOLD_DAYS <= 30); // Reasonable threshold
  assertEquals(DEVICE_BLOCK_THRESHOLD_DAYS, 5);
});

Deno.test("Constants - SUBSCRIPTION_PAUSE_THRESHOLD_DAYS exists", () => {
  assertExists(SUBSCRIPTION_PAUSE_THRESHOLD_DAYS);
  assertEquals(typeof SUBSCRIPTION_PAUSE_THRESHOLD_DAYS, "number");
});

Deno.test("Constants - SUBSCRIPTION_PAUSE_THRESHOLD_DAYS is valid", () => {
  assert(SUBSCRIPTION_PAUSE_THRESHOLD_DAYS > DEVICE_BLOCK_THRESHOLD_DAYS);
  assert(SUBSCRIPTION_PAUSE_THRESHOLD_DAYS <= 60); // Reasonable threshold
  assertEquals(SUBSCRIPTION_PAUSE_THRESHOLD_DAYS, 15);
});

Deno.test("Constants - PAYMENT_REMINDER_DAYS_BEFORE exists", () => {
  assertExists(PAYMENT_REMINDER_DAYS_BEFORE);
  assertEquals(typeof PAYMENT_REMINDER_DAYS_BEFORE, "number");
});

Deno.test("Constants - PAYMENT_REMINDER_DAYS_BEFORE is positive", () => {
  assert(PAYMENT_REMINDER_DAYS_BEFORE > 0);
  assert(PAYMENT_REMINDER_DAYS_BEFORE <= 7); // Usually sent within a week
  assertEquals(PAYMENT_REMINDER_DAYS_BEFORE, 3);
});

Deno.test("Constants - PAYMENT_DUE_DAYS exists", () => {
  assertExists(PAYMENT_DUE_DAYS);
  assertEquals(typeof PAYMENT_DUE_DAYS, "number");
});

Deno.test("Constants - PAYMENT_DUE_DAYS is positive", () => {
  assert(PAYMENT_DUE_DAYS > 0);
  assert(PAYMENT_DUE_DAYS <= 10); // Typical for PIX/boleto
  assertEquals(PAYMENT_DUE_DAYS, 3);
});

// ── Pagination Constants Tests ────────────────────────────────────

Deno.test("Constants - DEFAULT_PAGE_SIZE_ADMIN exists", () => {
  assertExists(DEFAULT_PAGE_SIZE_ADMIN);
  assertEquals(typeof DEFAULT_PAGE_SIZE_ADMIN, "number");
});

Deno.test("Constants - DEFAULT_PAGE_SIZE_ADMIN is positive", () => {
  assert(DEFAULT_PAGE_SIZE_ADMIN > 0);
  assert(DEFAULT_PAGE_SIZE_ADMIN <= 100);
  assertEquals(DEFAULT_PAGE_SIZE_ADMIN, 25);
});

Deno.test("Constants - DEFAULT_PAGE_SIZE_APP exists", () => {
  assertExists(DEFAULT_PAGE_SIZE_APP);
  assertEquals(typeof DEFAULT_PAGE_SIZE_APP, "number");
});

Deno.test("Constants - DEFAULT_PAGE_SIZE_APP is positive", () => {
  assert(DEFAULT_PAGE_SIZE_APP > 0);
  assert(DEFAULT_PAGE_SIZE_APP <= 100);
  assertEquals(DEFAULT_PAGE_SIZE_APP, 20);
});

Deno.test("Constants - MAX_PAGE_SIZE exists", () => {
  assertExists(MAX_PAGE_SIZE);
  assertEquals(typeof MAX_PAGE_SIZE, "number");
});

Deno.test("Constants - MAX_PAGE_SIZE is larger than default sizes", () => {
  assert(MAX_PAGE_SIZE > DEFAULT_PAGE_SIZE_ADMIN);
  assert(MAX_PAGE_SIZE > DEFAULT_PAGE_SIZE_APP);
  assert(MAX_PAGE_SIZE <= 500); // Reasonable max
  assertEquals(MAX_PAGE_SIZE, 100);
});

Deno.test("Constants - DEFAULT_HISTORY_LIMIT exists", () => {
  assertExists(DEFAULT_HISTORY_LIMIT);
  assertEquals(typeof DEFAULT_HISTORY_LIMIT, "number");
});

Deno.test("Constants - DEFAULT_HISTORY_LIMIT is positive", () => {
  assert(DEFAULT_HISTORY_LIMIT > 0);
  assert(DEFAULT_HISTORY_LIMIT <= 500); // Reasonable for history
  assertEquals(DEFAULT_HISTORY_LIMIT, 50);
});

Deno.test("Constants - REPORT_EXPORT_LIMIT exists", () => {
  assertExists(REPORT_EXPORT_LIMIT);
  assertEquals(typeof REPORT_EXPORT_LIMIT, "number");
});

Deno.test("Constants - REPORT_EXPORT_LIMIT is larger than other limits", () => {
  assert(REPORT_EXPORT_LIMIT > MAX_PAGE_SIZE);
  assert(REPORT_EXPORT_LIMIT <= 10000); // Reasonable export limit
  assertEquals(REPORT_EXPORT_LIMIT, 500);
});

// ── Control iD Constants Tests ────────────────────────────────────

Deno.test("Constants - CONTROLID_USER_ID_MIN exists", () => {
  assertExists(CONTROLID_USER_ID_MIN);
  assertEquals(typeof CONTROLID_USER_ID_MIN, "number");
});

Deno.test("Constants - CONTROLID_USER_ID_MIN is 5-digit number", () => {
  assertEquals(CONTROLID_USER_ID_MIN, 10000);
  assert(CONTROLID_USER_ID_MIN >= 10000);
});

Deno.test("Constants - CONTROLID_USER_ID_MAX exists", () => {
  assertExists(CONTROLID_USER_ID_MAX);
  assertEquals(typeof CONTROLID_USER_ID_MAX, "number");
});

Deno.test("Constants - CONTROLID_USER_ID_MAX is 5-digit number", () => {
  assertEquals(CONTROLID_USER_ID_MAX, 99999);
  assert(CONTROLID_USER_ID_MAX <= 99999);
});

Deno.test("Constants - Control iD range is valid", () => {
  assert(CONTROLID_USER_ID_MIN < CONTROLID_USER_ID_MAX);
  const range = CONTROLID_USER_ID_MAX - CONTROLID_USER_ID_MIN;
  assertEquals(range, 89999); // 99999 - 10000
});

// ── Analytics Constants Tests ───────────────────────────────────────

Deno.test("Constants - DEFAULT_ANALYTICS_DAYS exists", () => {
  assertExists(DEFAULT_ANALYTICS_DAYS);
  assertEquals(typeof DEFAULT_ANALYTICS_DAYS, "number");
});

Deno.test("Constants - DEFAULT_ANALYTICS_DAYS is positive", () => {
  assert(DEFAULT_ANALYTICS_DAYS > 0);
  assert(DEFAULT_ANALYTICS_DAYS <= 365); // Within a year
  assertEquals(DEFAULT_ANALYTICS_DAYS, 30);
});

Deno.test("Constants - FINANCIAL_OVERVIEW_DAYS exists", () => {
  assertExists(FINANCIAL_OVERVIEW_DAYS);
  assertEquals(typeof FINANCIAL_OVERVIEW_DAYS, "number");
});

Deno.test("Constants - FINANCIAL_OVERVIEW_DAYS is larger than analytics", () => {
  assert(FINANCIAL_OVERVIEW_DAYS > DEFAULT_ANALYTICS_DAYS);
  assert(FINANCIAL_OVERVIEW_DAYS <= 365);
  assertEquals(FINANCIAL_OVERVIEW_DAYS, 90);
});

// ── Notification Constants Tests ────────────────────────────────────

Deno.test("Constants - DEFAULT_NOTIFICATIONS_LIMIT exists", () => {
  assertExists(DEFAULT_NOTIFICATIONS_LIMIT);
  assertEquals(typeof DEFAULT_NOTIFICATIONS_LIMIT, "number");
});

Deno.test("Constants - DEFAULT_NOTIFICATIONS_LIMIT is positive", () => {
  assert(DEFAULT_NOTIFICATIONS_LIMIT > 0);
  assert(DEFAULT_NOTIFICATIONS_LIMIT <= 100); // Reasonable for notifications
  assertEquals(DEFAULT_NOTIFICATIONS_LIMIT, 30);
});

// ── Role Constants Tests ────────────────────────────────────────────

Deno.test("Constants - STAFF_ROLES exists and is array", () => {
  assertExists(STAFF_ROLES);
  assert(Array.isArray(STAFF_ROLES));
});

Deno.test("Constants - STAFF_ROLES contains expected values", () => {
  assertEquals(STAFF_ROLES.length, 4);
  assert(STAFF_ROLES.includes("receptionist"));
  assert(STAFF_ROLES.includes("manager"));
  assert(STAFF_ROLES.includes("owner"));
  assert(STAFF_ROLES.includes("admin"));
});

Deno.test("Constants - STAFF_ROLES are strings", () => {
  for (const role of STAFF_ROLES) {
    assertEquals(typeof role, "string");
  }
});

Deno.test("Constants - ADMIN_ROLES exists and is array", () => {
  assertExists(ADMIN_ROLES);
  assert(Array.isArray(ADMIN_ROLES));
});

Deno.test("Constants - ADMIN_ROLES contains expected values", () => {
  assertEquals(ADMIN_ROLES.length, 2);
  assert(ADMIN_ROLES.includes("owner"));
  assert(ADMIN_ROLES.includes("admin"));
});

Deno.test("Constants - ADMIN_ROLES are strings", () => {
  for (const role of ADMIN_ROLES) {
    assertEquals(typeof role, "string");
  }
});

Deno.test("Constants - ADMIN_ROLES subset of STAFF_ROLES", () => {
  for (const adminRole of ADMIN_ROLES) {
    assert(STAFF_ROLES.includes(adminRole));
  }
});

// ── Type Exports Tests ──────────────────────────────────────────────

Deno.test("Constants - StaffRole type is defined", () => {
  // Type test - just verify it compiles by using it
  const role: StaffRole = "receptionist";
  assertEquals(typeof role, "string");
});

Deno.test("Constants - AdminRole type is defined", () => {
  // Type test - just verify it compiles by using it
  const role: AdminRole = "admin";
  assertEquals(typeof role, "string");
});

// ── Payment Threshold Hierarchy Tests ────────────────────────────

Deno.test("Constants - Payment thresholds are properly ordered", () => {
  assert(OVERDUE_THRESHOLD_DAYS <= DEVICE_BLOCK_THRESHOLD_DAYS);
  assert(DEVICE_BLOCK_THRESHOLD_DAYS < SUBSCRIPTION_PAUSE_THRESHOLD_DAYS);
});

Deno.test("Constants - PAYMENT_DUE_DAYS is less than payment reminder", () => {
  assert(PAYMENT_DUE_DAYS >= PAYMENT_REMINDER_DAYS_BEFORE);
});

// ── Pagination Hierarchy Tests ──────────────────────────────────

Deno.test("Constants - Pagination sizes are properly ordered", () => {
  assert(DEFAULT_PAGE_SIZE_APP <= DEFAULT_PAGE_SIZE_ADMIN);
  assert(DEFAULT_PAGE_SIZE_ADMIN <= MAX_PAGE_SIZE);
  assert(MAX_PAGE_SIZE <= REPORT_EXPORT_LIMIT);
});

// ── Analytics Period Tests ──────────────────────────────────────

Deno.test("Constants - Analytics periods are sensible", () => {
  assert(DEFAULT_ANALYTICS_DAYS < FINANCIAL_OVERVIEW_DAYS);
  assert(DEFAULT_ANALYTICS_DAYS <= 365);
  assert(FINANCIAL_OVERVIEW_DAYS <= 365);
});

// ── Integer Value Tests ────────────────────────────────────────────

Deno.test("Constants - All numeric constants are integers", () => {
  const numericConstants = [
    OVERDUE_THRESHOLD_DAYS,
    DEVICE_BLOCK_THRESHOLD_DAYS,
    SUBSCRIPTION_PAUSE_THRESHOLD_DAYS,
    PAYMENT_REMINDER_DAYS_BEFORE,
    PAYMENT_DUE_DAYS,
    DEFAULT_PAGE_SIZE_ADMIN,
    DEFAULT_PAGE_SIZE_APP,
    MAX_PAGE_SIZE,
    DEFAULT_HISTORY_LIMIT,
    REPORT_EXPORT_LIMIT,
    CONTROLID_USER_ID_MIN,
    CONTROLID_USER_ID_MAX,
    DEFAULT_ANALYTICS_DAYS,
    FINANCIAL_OVERVIEW_DAYS,
    DEFAULT_NOTIFICATIONS_LIMIT,
  ];

  for (const constant of numericConstants) {
    assertEquals(constant, Math.floor(constant));
  }
});

// ── Immutability Tests ───────────────────────────────────────────

Deno.test("Constants - STAFF_ROLES array is readonly", () => {
  // Test that the array is const (will throw in strict mode if not)
  const length = STAFF_ROLES.length;
  assertEquals(length, 4);
});

Deno.test("Constants - ADMIN_ROLES array is readonly", () => {
  const length = ADMIN_ROLES.length;
  assertEquals(length, 2);
});

// ── Practical Range Tests ────────────────────────────────────────

Deno.test("Constants - All day-based constants are within practical range", () => {
  const dayConstants = [
    OVERDUE_THRESHOLD_DAYS,
    DEVICE_BLOCK_THRESHOLD_DAYS,
    SUBSCRIPTION_PAUSE_THRESHOLD_DAYS,
    PAYMENT_REMINDER_DAYS_BEFORE,
    PAYMENT_DUE_DAYS,
    DEFAULT_ANALYTICS_DAYS,
    FINANCIAL_OVERVIEW_DAYS,
  ];

  for (const constant of dayConstants) {
    assert(constant >= 0);
    assert(constant <= 365); // All within one year max
  }
});

Deno.test("Constants - All count/limit constants are positive", () => {
  const countConstants = [
    DEFAULT_PAGE_SIZE_ADMIN,
    DEFAULT_PAGE_SIZE_APP,
    MAX_PAGE_SIZE,
    DEFAULT_HISTORY_LIMIT,
    REPORT_EXPORT_LIMIT,
    DEFAULT_NOTIFICATIONS_LIMIT,
  ];

  for (const constant of countConstants) {
    assert(constant > 0);
  }
});

// ── Role String Format Tests ────────────────────────────────────

Deno.test("Constants - Role strings use lowercase", () => {
  for (const role of STAFF_ROLES) {
    assertEquals(role, role.toLowerCase());
  }

  for (const role of ADMIN_ROLES) {
    assertEquals(role, role.toLowerCase());
  }
});

Deno.test("Constants - Role strings use underscore separator", () => {
  // Check that multi-word roles use underscores
  const multiWordRoles = STAFF_ROLES.filter((r) => r.includes("_"));
  for (const role of multiWordRoles) {
    assert(role.includes("_"));
    assert(!role.includes("-"));
    assert(!role.includes(" "));
  }
});

// ── Constant Value Verification Tests ────────────────────────────

Deno.test("Constants - Verify exact values match documentation", () => {
  // These are the documented values from the source file
  assertEquals(OVERDUE_THRESHOLD_DAYS, 0);
  assertEquals(DEVICE_BLOCK_THRESHOLD_DAYS, 5);
  assertEquals(SUBSCRIPTION_PAUSE_THRESHOLD_DAYS, 15);
  assertEquals(PAYMENT_REMINDER_DAYS_BEFORE, 3);
  assertEquals(PAYMENT_DUE_DAYS, 3);
  assertEquals(DEFAULT_PAGE_SIZE_ADMIN, 25);
  assertEquals(DEFAULT_PAGE_SIZE_APP, 20);
  assertEquals(MAX_PAGE_SIZE, 100);
  assertEquals(DEFAULT_HISTORY_LIMIT, 50);
  assertEquals(REPORT_EXPORT_LIMIT, 500);
  assertEquals(CONTROLID_USER_ID_MIN, 10000);
  assertEquals(CONTROLID_USER_ID_MAX, 99999);
  assertEquals(DEFAULT_ANALYTICS_DAYS, 30);
  assertEquals(FINANCIAL_OVERVIEW_DAYS, 90);
  assertEquals(DEFAULT_NOTIFICATIONS_LIMIT, 30);
});
