import { describe, it, expect } from 'vitest';
import { cn, parseEventDate, formatEventDate } from './utils';

describe('cn', () => {
  it('combina nomes de classe', () => {
    expect(cn('foo', 'bar')).toBe('foo bar');
  });

  it('descarta classes condicionais falsas', () => {
    expect(cn('foo', { bar: false }, 'baz')).toBe('foo baz');
  });

  it('resolve conflitos de classes Tailwind (última vence)', () => {
    expect(cn('text-red-500', 'text-blue-500')).toBe('text-blue-500');
  });

  it('ignora undefined e null', () => {
    expect(cn('foo', undefined, null as unknown as string, 'bar')).toBe('foo bar');
  });

  it('retorna string vazia sem argumentos', () => {
    expect(cn()).toBe('');
  });

  it('suporta sintaxe de objeto', () => {
    expect(cn({ 'text-red-500': true, 'text-blue-500': false })).toBe('text-red-500');
  });

  it('suporta sintaxe de array', () => {
    expect(cn(['foo', 'bar'], 'baz')).toBe('foo bar baz');
  });

  it('remove classes duplicadas do Tailwind', () => {
    expect(cn('p-4', 'p-2')).toBe('p-2');
  });

  it('combina variantes de margem corretamente', () => {
    expect(cn('mt-2', 'mt-4')).toBe('mt-4');
  });
});

describe('parseEventDate', () => {
  it('interpreta yyyy-mm-dd como meia-noite local sem deslocamento de fuso', () => {
    const date = parseEventDate('2026-12-12');
    expect(date.getFullYear()).toBe(2026);
    expect(date.getMonth()).toBe(11);
    expect(date.getDate()).toBe(12);
  });

  it('mantém strings com horário completas', () => {
    const date = parseEventDate('2026-12-12T10:00:00Z');
    expect(Number.isNaN(date.getTime())).toBe(false);
  });
});

describe('formatEventDate', () => {
  it('formata a data no dia correto (sem cair para o dia anterior)', () => {
    expect(formatEventDate('2026-12-12')).toBe('12 de dezembro de 2026');
  });

  it('respeita opções de formatação', () => {
    expect(formatEventDate('2026-12-12', { day: '2-digit', month: 'short', year: 'numeric' }))
      .toBe('12 de dez. de 2026');
  });

  it('retorna string vazia para datas ausentes ou inválidas', () => {
    expect(formatEventDate(null)).toBe('');
    expect(formatEventDate(undefined)).toBe('');
    expect(formatEventDate('data-invalida')).toBe('');
  });
});
