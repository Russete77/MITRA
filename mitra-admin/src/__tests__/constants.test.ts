// ============================================================================
// MITRA Admin — Constants Tests
// ============================================================================
import { SUBSCRIPTION_STATUS_BADGE, PAYMENT_STATUS_BADGE, STATUS_BADGE } from "@/lib/constants";

describe("Status Badges", () => {
  it("has subscription status badges", () => {
    expect(SUBSCRIPTION_STATUS_BADGE.active).toBe("badge-success");
    expect(SUBSCRIPTION_STATUS_BADGE.cancelled).toBe("badge-error");
    expect(SUBSCRIPTION_STATUS_BADGE.paused).toBe("badge-warning");
  });

  it("has payment status badges", () => {
    expect(PAYMENT_STATUS_BADGE.paid).toBe("badge-success");
    expect(PAYMENT_STATUS_BADGE.overdue).toBe("badge-error");
    expect(PAYMENT_STATUS_BADGE.pending).toBe("badge-warning");
  });

  it("STATUS_BADGE combines both", () => {
    expect(STATUS_BADGE.active).toBeDefined();
    expect(STATUS_BADGE.paid).toBeDefined();
  });
});
