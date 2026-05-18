import { previewOf, mergeIncoming, type ChatMessage } from "../lib/messaging";

describe("messaging lib", () => {
  it("previewOf usa body ou rótulo de imagem", () => {
    expect(previewOf({ body: "oi", attachment_path: null })).toBe("oi");
    expect(previewOf({ body: null, attachment_path: "t/x.jpg" })).toBe("📎 imagem");
  });

  it("mergeIncoming dedup por id e ordena por created_at asc", () => {
    const a: ChatMessage = { id: "1", sender_id: "u", sender_role: "student", body: "a", attachment_path: null, attachment_type: null, created_at: "2026-01-01T00:00:00Z" };
    const b: ChatMessage = { id: "2", sender_id: "u", sender_role: "staff", body: "b", attachment_path: null, attachment_type: null, created_at: "2026-01-02T00:00:00Z" };
    const dupA: ChatMessage = { ...a, body: "a2" };
    const out = mergeIncoming([a], [b, dupA]);
    expect(out.map((m) => m.id)).toEqual(["1", "2"]);
    expect(out[0].body).toBe("a"); // mantém o existente, não o duplicado
  });
});
