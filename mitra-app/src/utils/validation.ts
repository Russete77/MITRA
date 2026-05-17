// ============================================================================
// MITRA App — Validação de Forms
// ============================================================================

export const RULES = {
  EMAIL_REGEX: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  PASSWORD_MIN: 6,
  NAME_MIN: 3,
  PHONE_REGEX: /^\(?\d{2}\)?\s?\d{4,5}-?\d{4}$/,
  CPF_REGEX: /^\d{3}\.\d{3}\.\d{3}-\d{2}$/,
} as const;

export interface ValidationResult {
  valid: boolean;
  message: string;
}

export function validateEmail(email: string): ValidationResult {
  if (!email.trim()) return { valid: false, message: "E-mail é obrigatório." };
  if (!RULES.EMAIL_REGEX.test(email.trim()))
    return { valid: false, message: "E-mail inválido." };
  return { valid: true, message: "" };
}

export function validatePassword(password: string): ValidationResult {
  if (!password) return { valid: false, message: "Senha é obrigatória." };
  if (password.length < RULES.PASSWORD_MIN)
    return {
      valid: false,
      message: `Senha deve ter pelo menos ${RULES.PASSWORD_MIN} caracteres.`,
    };
  return { valid: true, message: "" };
}

export function validatePasswordMatch(
  password: string,
  confirm: string
): ValidationResult {
  if (password !== confirm)
    return { valid: false, message: "As senhas não coincidem." };
  return { valid: true, message: "" };
}

export function validateName(name: string): ValidationResult {
  if (!name.trim()) return { valid: false, message: "Nome é obrigatório." };
  if (name.trim().length < RULES.NAME_MIN)
    return {
      valid: false,
      message: `Nome deve ter pelo menos ${RULES.NAME_MIN} caracteres.`,
    };
  if (!name.trim().includes(" "))
    return { valid: false, message: "Informe nome e sobrenome." };
  return { valid: true, message: "" };
}

export function validatePhone(phone: string): ValidationResult {
  if (!phone.trim()) return { valid: true, message: "" }; // Opcional
  if (!RULES.PHONE_REGEX.test(phone.trim()))
    return { valid: false, message: "Telefone inválido. Use (XX) XXXXX-XXXX." };
  return { valid: true, message: "" };
}

export function validateCPF(cpf: string): ValidationResult {
  if (!cpf.trim()) return { valid: true, message: "" }; // Opcional
  const clean = cpf.replace(/\D/g, "");
  if (clean.length !== 11) return { valid: false, message: "CPF deve ter 11 dígitos." };

  // Validação matemática do CPF
  if (/^(\d)\1+$/.test(clean)) return { valid: false, message: "CPF inválido." };

  let sum = 0;
  for (let i = 0; i < 9; i++) sum += parseInt(clean[i]) * (10 - i);
  let remainder = (sum * 10) % 11;
  if (remainder === 10) remainder = 0;
  if (remainder !== parseInt(clean[9]))
    return { valid: false, message: "CPF inválido." };

  sum = 0;
  for (let i = 0; i < 10; i++) sum += parseInt(clean[i]) * (11 - i);
  remainder = (sum * 10) % 11;
  if (remainder === 10) remainder = 0;
  if (remainder !== parseInt(clean[10]))
    return { valid: false, message: "CPF inválido." };

  return { valid: true, message: "" };
}

/** Valida múltiplos campos de uma vez. Retorna o primeiro erro. */
export function validateAll(
  ...results: ValidationResult[]
): ValidationResult {
  for (const r of results) {
    if (!r.valid) return r;
  }
  return { valid: true, message: "" };
}
