import { previewOf, mergeIncoming, type ChatMessage } from "../lib/messaging";

describe("admin messaging lib", () => {
  it("previewOf", () => {
    expect(previewOf({ body: "x", attachment_path: null })).toBe("x");
    expect(previewOf({ body: null, attachment_path: "t/a.png" })).toBe("📎 imagem");
  });
  it("mergeIncoming dedup + ordena", () => {
    const a: ChatMessage = { id: "1", sender_id: "s", sender_role: "staff", body: "a", attachment_path: null, attachment_type: null, created_at: "2026-01-01T00:00:00Z" };
    const b: ChatMessage = { id: "2", sender_id: "u", sender_role: "student", body: "b", attachment_path: null, attachment_type: null, created_at: "2026-01-02T00:00:00Z" };
    expect(mergeIncoming([a], [b, { ...a, body: "z" }]).map((m) => m.id)).toEqual(["1", "2"]);
  });
});
