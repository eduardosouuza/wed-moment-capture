import { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Check, Palette, Sparkles } from 'lucide-react';
import { useThemeAccent, type AccentTheme } from '@/hooks/useThemeAccent';

export function ThemeLayoutPreview() {
  const { active, themes, setTheme } = useThemeAccent();
  const [hovered, setHovered] = useState<AccentTheme | null>(null);
  const reduceMotion = useReducedMotion();
  const preview = hovered ?? active;
  const transition = { duration: reduceMotion ? 0 : 0.35 };

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-3xl p-6 sm:p-8">
      <div className="mb-5 flex items-center justify-between">
        <motion.div animate={{ backgroundColor: preview.light, color: preview.color }} transition={transition} className="flex h-12 w-12 items-center justify-center rounded-2xl border border-black/5">
          <Palette className="h-6 w-6" aria-hidden="true" />
        </motion.div>
        <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-widest text-gray-500"><Sparkles className="h-3.5 w-3.5" aria-hidden="true" />Experimente</span>
      </div>
      <h3 className="font-display text-xl font-extrabold text-[#1c1c1e] mb-2">Layouts com sua identidade</h3>
      <p className="mb-5 text-sm leading-relaxed text-gray-500">6 temas de cores impecáveis. As fotos saem prontas com a identidade da festa.</p>

      <motion.div animate={{ backgroundColor: preview.light }} transition={transition} className="relative mb-5 flex min-h-[215px] items-center justify-center overflow-hidden rounded-2xl border border-black/5 py-5" aria-hidden="true">
        <div className="absolute inset-0 opacity-30" style={{ backgroundImage: 'radial-gradient(#9ca3af 1px, transparent 1px)', backgroundSize: '16px 16px' }} />
        <motion.div animate={{ rotate: hovered && !reduceMotion ? -9 : -6, borderColor: preview.ring }} transition={transition} className="absolute h-40 w-36 translate-x-4 rounded-lg border bg-white/60 shadow-sm" />
        <motion.div animate={{ rotate: hovered && !reduceMotion ? 4 : 2, y: hovered && !reduceMotion ? -4 : 0, backgroundColor: preview.color }} transition={transition} className="relative w-36 rounded-lg p-2 shadow-[0_12px_25px_-8px_rgba(0,0,0,0.3)]">
          <img src="https://images.unsplash.com/photo-1519741497674-611481863552?w=360&h=260&fit=crop&q=80&auto=format" alt="" loading="lazy" width={360} height={260} className="h-24 w-full rounded object-cover" />
          <div className="mt-2 rounded bg-white/95 px-1 py-2 text-center text-[#1c1c1e]">
            <p className="font-display text-sm font-bold">Sua melhor festa</p>
            <p className="mt-1 text-[7px] uppercase tracking-[0.18em]">Memórias feitas juntos</p>
          </div>
        </motion.div>
        <span className="absolute bottom-2 right-3 text-[9px] text-gray-500">Prévia ilustrativa</span>
      </motion.div>

      <fieldset className="mt-auto min-w-0">
        <legend className="mb-3 text-xs font-medium text-gray-600">Escolha a cor da sua festa</legend>
        <div className="grid grid-cols-6 gap-1">
          {themes.map((theme) => {
            const selected = active.id === theme.id;
            return (
              <button key={theme.id} type="button" aria-label={`Aplicar tema ${theme.label}`} aria-pressed={selected}
                onPointerEnter={(event) => { if (event.pointerType === 'mouse') setHovered(theme); }}
                onPointerLeave={() => setHovered(null)} onFocus={() => setHovered(theme)} onBlur={() => setHovered(null)}
                onClick={(event) => {
                  setHovered(null);
                  if (selected) return;
                  const rect = event.currentTarget.getBoundingClientRect();
                  setTheme(theme, rect.left + rect.width / 2, rect.top + rect.height / 2);
                }}
                className="group flex min-h-14 min-w-0 flex-col items-center justify-center gap-2 rounded-lg py-1.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 hover:bg-gray-50">
                <motion.span animate={{ scale: selected ? 1.08 : 1, boxShadow: selected ? `0 0 0 2px white, 0 0 0 4px ${theme.color}` : '0 2px 5px #00000012' }} transition={transition} style={{ backgroundColor: theme.color }} className="flex h-7 w-7 items-center justify-center rounded-full">
                  {selected && <span className="flex h-4 w-4 items-center justify-center rounded-full bg-white text-gray-800"><Check className="h-3 w-3" strokeWidth={3} /></span>}
                </motion.span>
                <span className={`text-[9px] sm:text-[10px] ${selected ? 'font-bold text-gray-900' : 'text-gray-500'}`}>{theme.label}</span>
              </button>
            );
          })}
        </div>
        <p aria-live="polite" aria-atomic="true" className="mt-3 flex items-center gap-1.5 text-[11px] text-gray-600"><Check className="h-3.5 w-3.5" aria-hidden="true" />Tema {active.label} aplicado ao site</p>
      </fieldset>
    </div>
  );
}
