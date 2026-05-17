// ============================================================================
// MITRA - Retry Module Tests
// ============================================================================

import {
  assertEquals,
  assertExists,
  assertRejects,
} from "https://deno.land/std@0.220.1/assert/mod.ts";
import {
  fetchWithRetry,
  withRetry,
  RetryOptions,
} from "./retry.ts";

// Mock fetch for testing
const originalFetch = globalThis.fetch;
let mockResponses: Response[] = [];
let mockErrors: Error[] = [];
let callCount = 0;

function setupMockFetch(responses: Response[], errors: Error[] = []) {
  mockResponses = responses;
  mockErrors = errors;
  callCount = 0;
  globalThis.fetch = async () => {
    const errorToThrow = mockErrors[callCount];
    const responseToReturn = mockResponses[callCount];
    callCount++;

    if (errorToThrow) {
      throw errorToThrow;
    }
    return responseToReturn;
  };
}

function restoreFetch() {
  globalThis.fetch = originalFetch;
}

// Helper to create mock responses
function createResponse(status: number, body?: unknown): Response {
  return new Response(body ? JSON.stringify(body) : "OK", {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

// ── Successful Fetch Tests ──────────────────────────────────────────

Deno.test("Retry - Successful fetch on first try", async () => {
  setupMockFetch([createResponse(200, { success: true })]);

  try {
    const response = await fetchWithRetry("https://api.example.com/test");
    assertEquals(response.status, 200);
    assertEquals(callCount, 1);
  } finally {
    restoreFetch();
  }
});

Deno.test("Retry - Successful 201 on first try", async () => {
  setupMockFetch([createResponse(201, { id: "123" })]);

  try {
    const response = await fetchWithRetry("https://api.example.com/create");
    assertEquals(response.status, 201);
    assertEquals(callCount, 1);
  } finally {
    restoreFetch();
  }
});

Deno.test("Retry - Successful 204 No Content on first try", async () => {
  setupMockFetch([createResponse(204)]);

  try {
    const response = await fetchWithRetry("https://api.example.com/delete");
    assertEquals(response.status, 204);
    assertEquals(callCount, 1);
  } finally {
    restoreFetch();
  }
});

// ── Retry on 500+ Errors ────────────────────────────────────────────

Deno.test("Retry - 500 error triggers retry", async () => {
  setupMockFetch([
    createResponse(500),
    createResponse(200, { success: true }),
  ]);

  try {
    const response = await fetchWithRetry("https://api.example.com/test");
    assertEquals(response.status, 200);
    assertEquals(callCount, 2);
  } finally {
    restoreFetch();
  }
});

Deno.test("Retry - 503 Service Unavailable triggers retry", async () => {
  setupMockFetch([
    createResponse(503),
    createResponse(503),
    createResponse(200, { success: true }),
  ]);

  try {
    const response = await fetchWithRetry("https://api.example.com/test", {});
    assertEquals(response.status, 200);
    assertEquals(callCount, 3);
  } finally {
    restoreFetch();
  }
});

Deno.test("Retry - 502 Bad Gateway triggers retry", async () => {
  setupMockFetch([
    createResponse(502),
    createResponse(200, { success: true }),
  ]);

  try {
    const response = await fetchWithRetry("https://api.example.com/test");
    assertEquals(response.status, 200);
  } finally {
    restoreFetch();
  }
});

Deno.test("Retry - 504 Gateway Timeout triggers retry", async () => {
  setupMockFetch([
    createResponse(504),
    createResponse(200, { success: true }),
  ]);

  try {
    const response = await fetchWithRetry("https://api.example.com/test");
    assertEquals(response.status, 200);
  } finally {
    restoreFetch();
  }
});

Deno.test("Retry - 408 Request Timeout triggers retry", async () => {
  setupMockFetch([
    createResponse(408),
    createResponse(200, { success: true }),
  ]);

  try {
    const response = await fetchWithRetry("https://api.example.com/test");
    assertEquals(response.status, 200);
  } finally {
    restoreFetch();
  }
});

Deno.test("Retry - 429 Too Many Requests triggers retry", async () => {
  setupMockFetch([
    createResponse(429),
    createResponse(200, { success: true }),
  ]);

  try {
    const response = await fetchWithRetry("https://api.example.com/test");
    assertEquals(response.status, 200);
  } finally {
    restoreFetch();
  }
});

// ── Non-Retryable Status Codes ──────────────────────────────────────

Deno.test("Retry - 400 Bad Request does not retry", async () => {
  setupMockFetch([createResponse(400)]);

  try {
    const response = await fetchWithRetry("https://api.example.com/test");
    assertEquals(response.status, 400);
    assertEquals(callCount, 1);
  } finally {
    restoreFetch();
  }
});

Deno.test("Retry - 401 Unauthorized does not retry", async () => {
  setupMockFetch([createResponse(401)]);

  try {
    const response = await fetchWithRetry("https://api.example.com/test");
    assertEquals(response.status, 401);
    assertEquals(callCount, 1);
  } finally {
    restoreFetch();
  }
});

Deno.test("Retry - 403 Forbidden does not retry", async () => {
  setupMockFetch([createResponse(403)]);

  try {
    const response = await fetchWithRetry("https://api.example.com/test");
    assertEquals(response.status, 403);
    assertEquals(callCount, 1);
  } finally {
    restoreFetch();
  }
});

Deno.test("Retry - 404 Not Found does not retry", async () => {
  setupMockFetch([createResponse(404)]);

  try {
    const response = await fetchWithRetry("https://api.example.com/test");
    assertEquals(response.status, 404);
    assertEquals(callCount, 1);
  } finally {
    restoreFetch();
  }
});

// ── Max Attempts ────────────────────────────────────────────────────

Deno.test("Retry - Respects maxAttempts = 1", async () => {
  setupMockFetch([createResponse(500), createResponse(200)]);

  try {
    await assertRejects(
      () =>
        fetchWithRetry("https://api.example.com/test", undefined, {
          maxAttempts: 1,
        }),
      Error,
    );
    assertEquals(callCount, 1);
  } finally {
    restoreFetch();
  }
});

Deno.test("Retry - Respects maxAttempts = 2", async () => {
  setupMockFetch([
    createResponse(500),
    createResponse(500),
    createResponse(200),
  ]);

  try {
    await assertRejects(
      () =>
        fetchWithRetry("https://api.example.com/test", undefined, {
          maxAttempts: 2,
        }),
      Error,
    );
    assertEquals(callCount, 2);
  } finally {
    restoreFetch();
  }
});

Deno.test("Retry - Respects maxAttempts = 3 (default)", async () => {
  setupMockFetch([
    createResponse(500),
    createResponse(500),
    createResponse(500),
    createResponse(200),
  ]);

  try {
    await assertRejects(
      () => fetchWithRetry("https://api.example.com/test"),
      Error,
    );
    assertEquals(callCount, 3);
  } finally {
    restoreFetch();
  }
});

Deno.test("Retry - Respects maxAttempts = 5", async () => {
  setupMockFetch([
    createResponse(500),
    createResponse(500),
    createResponse(500),
    createResponse(500),
    createResponse(500),
    createResponse(200),
  ]);

  try {
    await assertRejects(
      () =>
        fetchWithRetry("https://api.example.com/test", undefined, {
          maxAttempts: 5,
        }),
      Error,
    );
    assertEquals(callCount, 5);
  } finally {
    restoreFetch();
  }
});

// ── Exponential Backoff ──────────────────────────────────────────────

Deno.test("Retry - Default exponential backoff", async () => {
  const delays: number[] = [];
  setupMockFetch([
    createResponse(500),
    createResponse(500),
    createResponse(200),
  ]);

  try {
    await fetchWithRetry("https://api.example.com/test", undefined, {
      maxAttempts: 3,
      initialDelayMs: 10,
      onRetry: (_attempt, _error, delayMs) => {
        delays.push(delayMs);
      },
    });
    // First retry should be 10ms, second should be 20ms
    assertEquals(delays.length, 2);
    assertEquals(delays[0], 10);
    assertEquals(delays[1], 20);
  } finally {
    restoreFetch();
  }
});

Deno.test("Retry - Custom backoffFactor", async () => {
  const delays: number[] = [];
  setupMockFetch([
    createResponse(500),
    createResponse(500),
    createResponse(200),
  ]);

  try {
    await fetchWithRetry("https://api.example.com/test", undefined, {
      maxAttempts: 3,
      initialDelayMs: 100,
      backoffFactor: 3,
      onRetry: (_attempt, _error, delayMs) => {
        delays.push(delayMs);
      },
    });
    // First retry 100ms, second should be 300ms
    assertEquals(delays[0], 100);
    assertEquals(delays[1], 300);
  } finally {
    restoreFetch();
  }
});

Deno.test("Retry - Respects maxDelayMs cap", async () => {
  const delays: number[] = [];
  setupMockFetch([
    createResponse(500),
    createResponse(500),
    createResponse(500),
    createResponse(200),
  ]);

  try {
    await fetchWithRetry("https://api.example.com/test", undefined, {
      maxAttempts: 4,
      initialDelayMs: 100,
      backoffFactor: 3,
      maxDelayMs: 250,
      onRetry: (_attempt, _error, delayMs) => {
        delays.push(delayMs);
      },
    });
    // 100, 300->capped to 250, 750->capped to 250
    assertEquals(delays[0], 100);
    assertEquals(delays[1], 250);
    assertEquals(delays[2], 250);
  } finally {
    restoreFetch();
  }
});

Deno.test("Retry - Respects Retry-After header", async () => {
  const delays: number[] = [];
  const responseWithRetryAfter = new Response("Too Many Requests", {
    status: 429,
    headers: {
      "Retry-After": "5",
      "Content-Type": "application/json",
    },
  });

  setupMockFetch([responseWithRetryAfter, createResponse(200)]);

  try {
    await fetchWithRetry("https://api.example.com/test", undefined, {
      initialDelayMs: 1000,
      onRetry: (_attempt, _error, delayMs) => {
        delays.push(delayMs);
      },
    });
    // Should use Retry-After (5 seconds = 5000ms) instead of default backoff
    assertEquals(delays[0], 5000);
  } finally {
    restoreFetch();
  }
});

// ── Network Errors ──────────────────────────────────────────────────

Deno.test("Retry - Network error triggers retry", async () => {
  mockResponses = [];
  mockErrors = [
    new Error("Network error"),
    new Error("Network error"),
    new Error("Network error"),
  ];
  callCount = 0;
  globalThis.fetch = async () => {
    const errorToThrow = mockErrors[callCount];
    callCount++;
    if (errorToThrow) throw errorToThrow;
    return createResponse(200);
  };

  try {
    await assertRejects(
      () => fetchWithRetry("https://api.example.com/test"),
      Error,
    );
    assertEquals(callCount, 3);
  } finally {
    restoreFetch();
  }
});

Deno.test("Retry - Network error then success", async () => {
  mockResponses = [createResponse(200)];
  mockErrors = [new Error("Network error"), undefined, undefined];
  callCount = 0;
  globalThis.fetch = async () => {
    const errorToThrow = mockErrors[callCount];
    callCount++;
    if (errorToThrow) throw errorToThrow;
    return mockResponses[0];
  };

  try {
    const response = await fetchWithRetry("https://api.example.com/test");
    assertEquals(response.status, 200);
    assertEquals(callCount, 2);
  } finally {
    restoreFetch();
  }
});

Deno.test("Retry - onRetry callback is called", async () => {
  const calls: Array<{ attempt: number; delayMs: number }> = [];
  setupMockFetch([createResponse(500), createResponse(200)]);

  try {
    await fetchWithRetry("https://api.example.com/test", undefined, {
      onRetry: (attempt, _error, delayMs) => {
        calls.push({ attempt, delayMs });
      },
    });
    assertEquals(calls.length, 1);
    assertEquals(calls[0].attempt, 1);
    assertExists(calls[0].delayMs);
  } finally {
    restoreFetch();
  }
});

// ── withRetry for Generic Functions ─────────────────────────────────

Deno.test("Retry - withRetry successful on first try", async () => {
  let callCount = 0;
  const result = await withRetry(async () => {
    callCount++;
    return { success: true };
  });
  assertEquals(result.success, true);
  assertEquals(callCount, 1);
});

Deno.test("Retry - withRetry retries on error", async () => {
  let callCount = 0;
  const result = await withRetry(async () => {
    callCount++;
    if (callCount < 2) throw new Error("First attempt fails");
    return { success: true };
  }, { maxAttempts: 3 });
  assertEquals(result.success, true);
  assertEquals(callCount, 2);
});

Deno.test("Retry - withRetry respects maxAttempts", async () => {
  let callCount = 0;
  await assertRejects(
    () =>
      withRetry(async () => {
        callCount++;
        throw new Error("Always fails");
      }, { maxAttempts: 2 }),
    Error,
  );
  assertEquals(callCount, 2);
});

Deno.test("Retry - withRetry with generic type", async () => {
  interface User {
    id: string;
    name: string;
  }

  const user: User = await withRetry(async () => {
    return { id: "123", name: "John" };
  });

  assertEquals(user.id, "123");
  assertEquals(user.name, "John");
});

Deno.test("Retry - withRetry callback on retry", async () => {
  const retries: number[] = [];
  let callCount = 0;

  await withRetry(
    async () => {
      callCount++;
      if (callCount < 2) throw new Error("Fail");
      return { success: true };
    },
    {
      onRetry: (attempt) => {
        retries.push(attempt);
      },
    },
  );

  assertEquals(retries.length, 1);
  assertEquals(retries[0], 1);
});

// ── Request Init Options ────────────────────────────────────────────

Deno.test("Retry - Forwards RequestInit options", async () => {
  let capturedInit: RequestInit | undefined;
  globalThis.fetch = async (url: string | Request, init?: RequestInit) => {
    capturedInit = init;
    return createResponse(200);
  };

  try {
    const init: RequestInit = {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ test: "data" }),
    };
    await fetchWithRetry("https://api.example.com/test", init);
    assertEquals(capturedInit?.method, "POST");
  } finally {
    restoreFetch();
  }
});

// ── Edge Cases ──────────────────────────────────────────────────────

Deno.test("Retry - Empty URL", async () => {
  setupMockFetch([createResponse(200)]);

  try {
    const response = await fetchWithRetry("");
    assertEquals(response.status, 200);
  } finally {
    restoreFetch();
  }
});

Deno.test("Retry - retryableStatuses custom configuration", async () => {
  setupMockFetch([createResponse(400), createResponse(200)]);

  try {
    const response = await fetchWithRetry(
      "https://api.example.com/test",
      undefined,
      {
        retryableStatuses: [400], // Treat 400 as retryable
      },
    );
    assertEquals(response.status, 200);
    assertEquals(callCount, 2);
  } finally {
    restoreFetch();
  }
});

Deno.test("Retry - Empty retryableStatuses", async () => {
  setupMockFetch([createResponse(500), createResponse(200)]);

  try {
    const response = await fetchWithRetry(
      "https://api.example.com/test",
      undefined,
      {
        retryableStatuses: [], // Never retry
      },
    );
    assertEquals(response.status, 500);
    assertEquals(callCount, 1);
  } finally {
    restoreFetch();
  }
});

Deno.test("Retry - Preserves response body after retry", async () => {
  setupMockFetch([
    createResponse(500),
    createResponse(200, { id: "123", name: "test" }),
  ]);

  try {
    const response = await fetchWithRetry("https://api.example.com/test");
    const body = await response.json();
    assertEquals(body.id, "123");
    assertEquals(body.name, "test");
  } finally {
    restoreFetch();
  }
});

Deno.test("Retry - Throws correct error after all attempts exhausted", async () => {
  setupMockFetch([
    createResponse(500),
    createResponse(500),
    createResponse(500),
  ]);

  try {
    await assertRejects(
      () => fetchWithRetry("https://api.example.com/test"),
      Error,
      "failed after 3 attempts",
    );
  } finally {
    restoreFetch();
  }
});
