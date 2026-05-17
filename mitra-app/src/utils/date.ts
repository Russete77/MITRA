// ============================================================================
// MITRA App — Formatação de Datas (com date-fns)
// ============================================================================
import { format, formatDistanceToNow, isToday, isYesterday, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";

const LOCALE = { locale: ptBR };

/** "12 de mar de 2026" */
export function formatDate(date: string | Date): string {
  const d = typeof date === "string" ? parseISO(date) : date;
  return format(d, "dd 'de' MMM 'de' yyyy", LOCALE);
}

/** "12 mar" */
export function formatDateShort(date: string | Date): string {
  const d = typeof date === "string" ? parseISO(date) : date;
  return format(d, "dd MMM", LOCALE);
}

/** "14:30" */
export function formatTime(date: string | Date): string {
  const d = typeof date === "string" ? parseISO(date) : date;
  return format(d, "HH:mm", LOCALE);
}

/** "12 mar às 14:30" */
export function formatDateTime(date: string | Date): string {
  const d = typeof date === "string" ? parseISO(date) : date;
  return format(d, "dd MMM 'às' HH:mm", LOCALE);
}

/** "há 2 horas" / "há 3 dias" */
export function formatRelative(date: string | Date): string {
  const d = typeof date === "string" ? parseISO(date) : date;
  return formatDistanceToNow(d, { addSuffix: true, ...LOCALE });
}

/** "Hoje" / "Ontem" / "12 mar" */
export function formatSmartDate(date: string | Date): string {
  const d = typeof date === "string" ? parseISO(date) : date;
  if (isToday(d)) return "Hoje";
  if (isYesterday(d)) return "Ontem";
  return formatDateShort(d);
}

/** "Hoje às 14:30" / "Ontem às 09:15" / "12 mar às 14:30" */
export function formatSmartDateTime(date: string | Date): string {
  const d = typeof date === "string" ? parseISO(date) : date;
  const time = formatTime(d);
  if (isToday(d)) return `Hoje às ${time}`;
  if (isYesterday(d)) return `Ontem às ${time}`;
  return formatDateTime(d);
}

/** "Março 2026" */
export function formatMonthYear(date: string | Date): string {
  const d = typeof date === "string" ? parseISO(date) : date;
  return format(d, "MMMM yyyy", LOCALE);
}

/** "Seg", "Ter", etc. */
export function formatWeekday(date: string | Date): string {
  const d = typeof date === "string" ? parseISO(date) : date;
  return format(d, "EEE", LOCALE);
}

/** R$ 149,90 */
export function formatCurrency(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value);
}
