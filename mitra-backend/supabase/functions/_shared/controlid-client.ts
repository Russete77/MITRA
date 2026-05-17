// ============================================================================
// MITRA - Control iD API Client (TD-003)
// ============================================================================
// Client unificado para comunicação com dispositivos Control iD.
// Usado por: controlid-sync, face-enrollment, controlid-webhook.
// ============================================================================

export class ControlIdClient {
  private ip: string;
  private session: string | null = null;

  constructor(ip: string) {
    this.ip = ip;
  }

  private get baseUrl(): string {
    return `https://${this.ip}`;
  }

  // ── Autenticação ────────────────────────────────────────────

  async login(
    username?: string,
    password?: string,
  ): Promise<boolean> {
    const user = username || Deno.env.get("CONTROLID_USERNAME") || "admin";
    const pass = password || Deno.env.get("CONTROLID_PASSWORD") || "admin";

    try {
      const res = await fetch(`${this.baseUrl}/login.fcgi`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ login: user, password: pass }),
      });
      const data = await res.json();
      this.session = data.session;
      return !!this.session;
    } catch (error) {
      console.error(`[Control iD ${this.ip}] Login falhou:`, error);
      return false;
    }
  }

  getSession(): string | null {
    return this.session;
  }

  // ── Request genérico ────────────────────────────────────────

  async request(endpoint: string, body: Record<string, unknown> = {}): Promise<any> {
    if (!this.session) throw new Error("Não autenticado no dispositivo Control iD");

    const res = await fetch(`${this.baseUrl}/${endpoint}?session=${this.session}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return res.json();
  }

  // ── CRUD de Objetos ─────────────────────────────────────────

  async createObjects(object: string, values: Record<string, unknown>[]): Promise<any> {
    return this.request("create_objects.fcgi", { object, values });
  }

  async loadObjects(
    object: string,
    fields?: string[],
    where?: Record<string, unknown>,
  ): Promise<any> {
    const body: Record<string, unknown> = { object };
    if (fields) body.fields = fields;
    if (where) body.where = where;
    return this.request("load_objects.fcgi", body);
  }

  async modifyObjects(
    object: string,
    values: Record<string, unknown>,
    where: Record<string, unknown>,
  ): Promise<any> {
    return this.request("modify_objects.fcgi", { object, values, where });
  }

  // ── Facial Enrollment ───────────────────────────────────────

  async enrollFace(
    userId: number,
    imageBuffer: Uint8Array,
    match = true,
  ): Promise<any> {
    if (!this.session) throw new Error("Não autenticado no dispositivo Control iD");

    const params = new URLSearchParams({
      session: this.session,
      user_id: userId.toString(),
      match: match ? "1" : "0",
      keep_user_image: "0", // LGPD: não manter foto, só template biométrico
    });

    const res = await fetch(`${this.baseUrl}/user_set_image.fcgi?${params}`, {
      method: "POST",
      headers: { "Content-Type": "application/octet-stream" },
      body: imageBuffer,
    });
    return res.json();
  }

  // ── Ações Remotas ───────────────────────────────────────────

  async openTurnstile(direction: "clockwise" | "anticlockwise" | "both" = "clockwise"): Promise<any> {
    return this.request("execute_actions.fcgi", {
      actions: [{ action: "catra", parameters: direction }],
    });
  }

  // ── Sistema ─────────────────────────────────────────────────

  async getSystemInfo(): Promise<any> {
    return this.request("system_information.fcgi");
  }

  async getConfiguration(): Promise<any> {
    return this.request("get_configuration.fcgi");
  }

  async setWebhook(hostname: string, port: number, path: string): Promise<any> {
    return this.request("set_configuration.fcgi", {
      monitor: { hostname, port, path, request_timeout: 5000 },
    });
  }

  async setLivenessMode(mode: 0 | 1): Promise<any> {
    return this.request("set_configuration.fcgi", {
      facial_recognition: { liveness_mode: mode.toString() },
    });
  }
}
