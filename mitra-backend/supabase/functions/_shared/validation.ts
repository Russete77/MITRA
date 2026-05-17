// ============================================================================
// MITRA - Input Validation (TD-008)
// ============================================================================
// Validação leve sem dependência externa (Zod requer build step no Deno).
// Valida schemas de request body antes de processar.
// ============================================================================

export interface ValidationRule {
  type: "string" | "number" | "boolean" | "object" | "array";
  required?: boolean;
  minLength?: number;
  maxLength?: number;
  min?: number;
  max?: number;
  pattern?: RegExp;
  enum?: unknown[];
}

export interface ValidationSchema {
  [field: string]: ValidationRule;
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

/**
 * Valida um objeto contra um schema de validação.
 */
export function validate(data: Record<string, unknown>, schema: ValidationSchema): ValidationResult {
  const errors: string[] = [];

  for (const [field, rule] of Object.entries(schema)) {
    const value = data[field];

    // Campo obrigatório
    if (rule.required && (value === undefined || value === null || value === "")) {
      errors.push(`Campo '${field}' é obrigatório`);
      continue;
    }

    // Se não é obrigatório e não foi fornecido, pular
    if (value === undefined || value === null) continue;

    // Tipo
    if (rule.type === "array") {
      if (!Array.isArray(value)) {
        errors.push(`Campo '${field}' deve ser um array`);
        continue;
      }
    } else if (typeof value !== rule.type) {
      errors.push(`Campo '${field}' deve ser do tipo ${rule.type}, recebido ${typeof value}`);
      continue;
    }

    // String validations
    if (rule.type === "string" && typeof value === "string") {
      if (rule.minLength && value.length < rule.minLength) {
        errors.push(`Campo '${field}' deve ter no mínimo ${rule.minLength} caracteres`);
      }
      if (rule.maxLength && value.length > rule.maxLength) {
        errors.push(`Campo '${field}' deve ter no máximo ${rule.maxLength} caracteres`);
      }
      if (rule.pattern && !rule.pattern.test(value)) {
        errors.push(`Campo '${field}' tem formato inválido`);
      }
    }

    // Number validations
    if (rule.type === "number" && typeof value === "number") {
      if (rule.min !== undefined && value < rule.min) {
        errors.push(`Campo '${field}' deve ser no mínimo ${rule.min}`);
      }
      if (rule.max !== undefined && value > rule.max) {
        errors.push(`Campo '${field}' deve ser no máximo ${rule.max}`);
      }
    }

    // Enum validation
    if (rule.enum && !rule.enum.includes(value)) {
      errors.push(`Campo '${field}' deve ser um de: ${rule.enum.join(", ")}`);
    }
  }

  return { valid: errors.length === 0, errors };
}

// ── Schemas reutilizáveis ───────────────────────────────────

export const schemas = {
  // App API
  profileUpdate: {
    full_name: { type: "string" as const, maxLength: 200 },
    phone: { type: "string" as const, pattern: /^\+?\d{10,15}$/ },
    date_of_birth: { type: "string" as const, pattern: /^\d{4}-\d{2}-\d{2}$/ },
    emergency_contact: { type: "string" as const, maxLength: 200 },
    emergency_phone: { type: "string" as const, pattern: /^\+?\d{10,15}$/ },
  },

  subscriptionUpgrade: {
    to_plan_id: { type: "string" as const, required: true, minLength: 1 },
  },

  subscriptionCancel: {
    reason: { type: "string" as const, maxLength: 500 },
  },

  workoutSessionCreate: {
    template_id: { type: "string" as const, required: true },
    gym_id: { type: "string" as const, required: true },
  },

  workoutComplete: {
    session_id: { type: "string" as const, required: true },
    exercises_completed: { type: "number" as const, min: 0 },
    rating: { type: "number" as const, min: 1, max: 5 },
    notes: { type: "string" as const, maxLength: 1000 },
  },

  classBook: {
    class_schedule_id: { type: "string" as const, required: true },
    class_date: { type: "string" as const, required: true, pattern: /^\d{4}-\d{2}-\d{2}$/ },
  },

  paymentCreate: {
    subscription_id: { type: "string" as const, required: true },
    method: { type: "string" as const, required: true, enum: ["pix", "credit_card", "boleto"] },
  },

  // Admin API
  memberCreate: {
    email: { type: "string" as const, required: true, pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ },
    password: { type: "string" as const, required: true, minLength: 8 },
    full_name: { type: "string" as const, required: true, minLength: 2, maxLength: 200 },
    cpf: { type: "string" as const, pattern: /^\d{3}\.?\d{3}\.?\d{3}-?\d{2}$/ },
    phone: { type: "string" as const },
    plan_id: { type: "string" as const },
    home_gym_id: { type: "string" as const },
  },

  // Face Enrollment
  faceEnroll: {
    user_id: { type: "string" as const, required: true },
    gym_id: { type: "string" as const, required: true },
    image_base64: { type: "string" as const, required: true, minLength: 100 },
  },

  // Webhook payloads
  asaasWebhook: {
    event: { type: "string" as const, required: true },
  },

  controlidWebhook: {
    device_id: { type: "string" as const, required: true },
    event_type: { type: "string" as const },
  },

  // Auth hooks
  signup: {
    user_id: { type: "string" as const, required: true },
    full_name: { type: "string" as const, required: true },
    email: { type: "string" as const, required: true },
  },
};
