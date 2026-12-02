import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Interpreta uma data de evento sem deslocamento de fuso horário.
 * Datas "yyyy-mm-dd" (coluna date do banco) são convertidas para meia-noite
 * no horário local, evitando que o dia apareça anterior em fusos negativos.
 */
export function parseEventDate(dateStr: string): Date {
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr)
  if (dateOnly) {
    return new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]))
  }
  return new Date(dateStr)
}

export function formatEventDate(
  dateStr: string | null | undefined,
  options: Intl.DateTimeFormatOptions = { day: '2-digit', month: 'long', year: 'numeric' },
): string {
  if (!dateStr) return ''
  const date = parseEventDate(dateStr)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('pt-BR', options)
}
