/**
 * COREOGRAFIA (6 linhas) — celular viaja pela página ligado à rolagem:
 * 1 Hero→direita: x+32vw y0 scale1.00 rY-18 rX8 sombra curta — hero à esquerda, tiras + Ao vivo atrás.
 * 2 Demo centro: x0 y-6vh scale1.16 rY8→22 rX-4 profundidade perto, sombra difusa — “a mágica acontece” + vídeo.
 * 3 Passos 1-2→esquerda: x-30vw y4vh scale0.92 rY18 rX-5 cartões orbitam 1-a-1 em Z e voltam pro vidro.
 * 4 Personalização→centro: x0 y0 scale1.08 meia-volta Y 180º rZ6 — tira estilizada domina, preview ao fundo.
 * 5 Telão→direita fundo: x28vw y8vh scale0.84 rY-24 rX11 sombra longa esticada — grade escura cinematográfica.
 * 6 Benefícios→esquerda perto: x-18vw y-4vh scale1.12 volta completa Y 360º+18º + vibra notificação — QR/galeria.
 * 7 CTA→centro hero final: x0 y-8vh scale1.20 rY-6 rX6 rZ-2 profundidade máxima — preços/CTA limpam, flutuar idle.
 */

import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ScrollPhone3D } from './ScrollPhone3D';

gsap.registerPlugin(ScrollTrigger);

const ORBIT_CARDS = [
  { id: 0, rot: -8, label: 'Ana & Rafael', date: '15 Mar 2025' },
  { id: 1, rot: 0, label: 'Sofia & Lucas', date: '22 Jan 2025' },
  { id: 2, rot: 8, label: 'Juliana & Pedro', date: '08 Fev 2025' },
];

export function LandingChoreography() {
  const phoneWrapRef = useRef<HTMLDivElement>(null);
  const phoneRef = useRef<HTMLDivElement>(null);
  const cardsRef = useRef<HTMLDivElement>(null);
  const [notify, setNotify] = useState(false);
  const idleTweenRef = useRef<gsap.core.Tween | null>(null);
  const vibrateTweenRef = useRef<gsap.core.Tween | null>(null);
  const hasMounted = useRef(false);

  // Respect lite/static — SSR safe
  const shouldDisable = (() => {
    if (typeof window === 'undefined') return false;
    try {
      const rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      // light version via query ?lite or data-lite
      const lite = new URLSearchParams(window.location.search).has('lite') || document.documentElement.dataset.lite === 'true';
      const staticMode = document.documentElement.dataset.static === 'true';
      // save-data
      const conn = (navigator as unknown as { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
      const saveData = !!conn?.saveData || conn?.effectiveType === '2g';
      return rm || lite || staticMode || saveData;
    } catch { return false; }
  })();

  useEffect(() => {
    if (shouldDisable) return;
    hasMounted.current = true;
    const wrap = phoneWrapRef.current;
    const phone = phoneRef.current;
    const cardsEl = cardsRef.current;
    if (!wrap || !phone) return;

    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia();

      // ——— shared helpers ———
      const phoneShadow = phone.querySelector('[data-phone-shadow]') as HTMLElement | null;
      const notifyEl = phone.querySelector('[data-phone-notify]') as HTMLElement | null;

      // quickTo for buttery depth/shadow updates
      const qShadowScale = phoneShadow ? gsap.quickTo(phoneShadow, 'scale', { duration: 0.5, ease: 'power2.out' }) : null;
      const qShadowOpacity = phoneShadow ? gsap.quickTo(phoneShadow, 'opacity', { duration: 0.5, ease: 'power2.out' }) : null;
      const qShadowBlur = phoneShadow ? gsap.quickTo(phoneShadow as unknown as { style: CSSStyleDeclaration }, 'filter' as never, { duration: 0.5 } as never) : null;

      // floating idle (quando rolagem para)
      const startIdle = () => {
        if (idleTweenRef.current) idleTweenRef.current.kill();
        idleTweenRef.current = gsap.to(wrap, {
          y: '+=10',
          duration: 1.8,
          ease: 'sine.inOut',
          yoyo: true,
          repeat: -1,
        });
      };
      const stopIdle = () => {
        if (idleTweenRef.current) idleTweenRef.current.pause();
      };

      // timeline mestre — scrub ligado ao scroll da página toda
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: document.body,
          start: 'top top',
          end: () => `+=${Math.max(5200, document.documentElement.scrollHeight - window.innerHeight + 900)}`,
          scrub: 0.75,
          anticipatePin: 0,
          onUpdate: (self) => {
            const p = self.progress;
            // depth-driven shadow
            if (phoneShadow && qShadowScale && qShadowOpacity) {
              // perto = sombra menor e mais nítida; longe = maior e difusa
              const depth = Math.abs((p < 0.3 ? 0.3 - p : p < 0.7 ? p - 0.3 : 0.85 - p) * 2);
              const s = 0.7 + depth * 0.95;
              const o = 0.55 + (1 - depth) * 0.35;
              qShadowScale(s);
              qShadowOpacity(o);
              if (qShadowBlur) {
                const blur = 6 + depth * 14;
                (phoneShadow as HTMLElement).style.filter = `blur(${blur}px)`;
              }
            }
            // notificação: dispara entre ato 5-6
            const inNotifyWindow = p > 0.62 && p < 0.78;
            setNotify((prev) => (prev !== inNotifyWindow ? inNotifyWindow : prev));
            if (inNotifyWindow && notifyEl && !vibrateTweenRef.current?.isActive()) {
              if (vibrateTweenRef.current) vibrateTweenRef.current.kill();
              vibrateTweenRef.current = gsap.fromTo(
                phone,
                { x: '+=0' },
                {
                  x: '+=1.5',
                  duration: 0.065,
                  yoyo: true,
                  repeat: 7,
                  ease: 'none',
                  onComplete: () => gsap.set(phone, { x: 0 }),
                }
              );
              // haptics
              try { navigator.vibrate?.(28); } catch { /* Haptics may be unavailable; animation continues. */ }
            }

            // idle control
            stopIdle();
            clearTimeout((self as unknown as { _idleT?: number })._idleT);
            (self as unknown as { _idleT: number })._idleT = window.setTimeout(() => startIdle(), 180) as unknown as number;
          },
          onLeave: () => startIdle(),
          onEnterBack: () => stopIdle(),
        },
      });

      startIdle();

      // ——— Desktop choreo ———
      mm.add('(min-width: 901px)', () => {
        // estado inicial
        gsap.set(wrap, { xPercent: -50, yPercent: -50, x: '30vw', y: '6vh', scale: 1, rotationY: -18, rotationX: 8, rotationZ: 0, transformPerspective: 1100 });
        gsap.set(phone, { rotationY: -18, rotationX: 8, rotationZ: 0 });

        // Ato 1 → 2: desliza ao centro, gira Y levemente, aproxima
        tl.to(wrap, { x: '0vw', y: '-6vh', scale: 1.16, rotationY: 10, rotationX: -4, rotationZ: 2, duration: 1, ease: 'sine.inOut' }, 0)
          .to(phone, { rotationY: 12, rotationX: -3, rotationZ: 1, duration: 1, ease: 'sine.inOut' }, 0);

        // cartões: saem em profundidade 1-a-1 e orbitam (ato 2→3)
        if (cardsEl) {
          tl.fromTo(cardsEl, { opacity: 0 }, { opacity: 1, duration: 0.35 }, 0.55);
          const cardEls = cardsEl.querySelectorAll('[data-orbit-card]');
          cardEls.forEach((el, i) => {
            gsap.set(el, { z: -420 - i * 90, rotationY: -22 + i * 18, opacity: 0, scale: 0.72 });
            tl.to(el, { z: 0, rotationY: 0, opacity: 1, scale: 1, duration: 0.55, ease: 'power2.out' }, 0.68 + i * 0.14)
              .to(el, { x: (i - 1) * 82, y: (i === 1 ? -18 : 10), rotationZ: (i - 1) * 9, duration: 0.6, ease: 'sine.inOut' }, 1.05 + i * 0.06)
              .to(el, { z: -120, opacity: 0.0, scale: 0.78, duration: 0.42, ease: 'power2.in' }, 1.9 + i * 0.08);
          });
        }

        // Ato 3: vai à esquerda, inclina, afasta levemente
        tl.to(wrap, { x: '-30vw', y: '4vh', scale: 0.92, rotationY: 18, rotationX: -5, rotationZ: -3, duration: 1, ease: 'sine.inOut' }, 1)
          .to(phone, { rotationY: 20, rotationX: -6, rotationZ: -2, duration: 1, ease: 'sine.inOut' }, 1);

        // Ato 4: centro + meia-volta vertical (180)
        tl.to(wrap, { x: '0vw', y: '0vh', scale: 1.08, rotationY: 180, rotationX: 6, rotationZ: 6, duration: 1.15, ease: 'power2.inOut' }, 2)
          .to(phone, { rotationY: 178, rotationX: 5, rotationZ: 4, duration: 1.15, ease: 'power2.inOut' }, 2);

        // Ato 5: direita fundo, inclina forte, recua
        tl.to(wrap, { x: '28vw', y: '8vh', scale: 0.84, rotationY: -24, rotationX: 11, rotationZ: -4, duration: 1, ease: 'sine.inOut' }, 3.15)
          .to(phone, { rotationY: -22, rotationX: 10, rotationZ: -3, duration: 1, ease: 'sine.inOut' }, 3.15);

        // Ato 6: esquerda perto + volta completa (360+18 = 378)
        tl.to(wrap, { x: '-18vw', y: '-4vh', scale: 1.12, rotationY: 378, rotationX: -7, rotationZ: 5, duration: 1.2, ease: 'power2.inOut' }, 4.15)
          .to(phone, { rotationY: 376, rotationX: -6, rotationZ: 3, duration: 1.2, ease: 'power2.inOut' }, 4.15);

        // Ato 7: CTA centro hero final, profundidade máxima
        tl.to(wrap, { x: '0vw', y: '-8vh', scale: 1.20, rotationY: 354, rotationX: 6, rotationZ: -2, duration: 1, ease: 'sine.inOut' }, 5.35)
          .to(phone, { rotationY: 354, rotationX: 5, rotationZ: -1, duration: 1, ease: 'sine.inOut' }, 5.35);
      });

      // ——— Mobile 390 — vertical + size (sem esquerda/direita) ———
      mm.add('(max-width: 900px)', () => {
        gsap.set(wrap, { xPercent: -50, yPercent: -50, x: '0vw', y: '18vh', scale: 0.96, rotationY: -14, rotationX: 10, rotationZ: 0, transformPerspective: 900 });
        gsap.set(phone, { rotationY: -14, rotationX: 10, rotationZ: 0 });

        tl.to(wrap, { y: '-2vh', scale: 1.14, rotationY: 12, rotationX: -6, rotationZ: 2, duration: 1, ease: 'sine.inOut' }, 0)
          .to(phone, { rotationY: 10, duration: 1 }, 0);

        if (cardsEl) {
          tl.fromTo(cardsEl, { opacity: 0 }, { opacity: 1, duration: 0.3 }, 0.5);
          const cardEls = cardsEl.querySelectorAll('[data-orbit-card]');
          cardEls.forEach((el, i) => {
            gsap.set(el, { z: -360 - i * 70, opacity: 0, scale: 0.7, y: 18 });
            tl.to(el, { z: 0, opacity: 1, scale: 1, y: 0, duration: 0.5, ease: 'power2.out' }, 0.65 + i * 0.14)
              .to(el, { y: (i - 1) * 28, rotationZ: (i - 1) * 7, duration: 0.55 }, 1.05 + i * 0.06)
              .to(el, { z: -90, opacity: 0, scale: 0.78, duration: 0.4 }, 1.85 + i * 0.08);
          });
        }

        tl.to(wrap, { y: '10vh', scale: 0.88, rotationY: 16, rotationX: -4, duration: 1, ease: 'sine.inOut' }, 1)
          .to(wrap, { y: '2vh', scale: 1.06, rotationY: 180, rotationX: 7, rotationZ: 5, duration: 1.1, ease: 'power2.inOut' }, 2)
          .to(wrap, { y: '14vh', scale: 0.82, rotationY: -22, rotationX: 12, duration: 1, ease: 'sine.inOut' }, 3.15)
          .to(wrap, { y: '-6vh', scale: 1.12, rotationY: 378, rotationX: -7, duration: 1.15, ease: 'power2.inOut' }, 4.15)
          .to(wrap, { y: '-10vh', scale: 1.22, rotationY: 354, rotationX: 6, duration: 1, ease: 'sine.inOut' }, 5.35);
        tl.to(phone, { rotationY: 376, duration: 1.15 }, 4.15);
      });

      return () => {
        mm.revert();
      };
    }, wrap);

    return () => ctx.revert();
  }, [shouldDisable]);

  if (shouldDisable) return null;

  const showForA11y = hasMounted.current ? undefined : 'loading';

  return (
    <>
      {/* canvas 3D fixo — perspective forte */}
      <div
        aria-hidden="true"
        data-lume-stage
        style={{
          position: 'fixed',
          inset: 0,
          pointerEvents: 'none',
          zIndex: 20,
          perspective: '1200px',
          perspectiveOrigin: '50% 46%',
          overflow: 'visible',
        }}
      >
        {/* wrap que viaja (x/y/scale/rotate) */}
        <div
          ref={phoneWrapRef}
          style={{
            position: 'absolute',
            left: '50%',
            top: '50%',
            transformStyle: 'preserve-3d',
            willChange: 'transform',
          }}
        >
          <div style={{ transformStyle: 'preserve-3d' }}>
            <ScrollPhone3D ref={phoneRef} showNotification={notify} />
          </div>

          {/* cartões orbitando — saem da tela em profundidade */}
          <div
            ref={cardsRef}
            style={{
              position: 'absolute',
              left: '50%',
              top: '50%',
              width: '0',
              height: '0',
              transformStyle: 'preserve-3d',
              pointerEvents: 'none',
            }}
          >
            {ORBIT_CARDS.map((c) => (
              <div
                key={c.id}
                data-orbit-card
                style={{
                  position: 'absolute',
                  left: '-56px',
                  top: '-74px',
                  width: '112px',
                  borderRadius: '16px',
                  background: '#f7f3ee',
                  border: '1px solid #e8dfd5',
                  overflow: 'hidden',
                  boxShadow: '0 16px 32px rgba(0,0,0,0.18), 0 0 0 1px rgba(0,0,0,0.04)',
                  transformStyle: 'preserve-3d',
                  willChange: 'transform, opacity',
                }}
              >
                <div style={{ padding: '6px 6px 0', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <img
                    src="/cabine-foto.png"
                    alt=""
                    width={100}
                    height={62}
                    loading="lazy"
                    style={{ width: '100%', height: '62px', objectFit: 'cover', borderRadius: '8px', display: 'block', objectPosition: c.id === 0 ? 'top' : c.id === 1 ? 'center' : 'bottom' }}
                  />
                  <div style={{ height: '44px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '1px' }}>
                    <span style={{ fontSize: '8px', fontWeight: 800, color: '#1c1c1e', letterSpacing: '-0.01em' }}>{c.label}</span>
                    <span style={{ fontSize: '6px', color: '#9ca3af' }}>{c.date}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* esconder duplicatas 2D quando 3D ativo — sem layout shift, só opacity */}
      <style>{`
        @media (prefers-reduced-motion: no-preference) {
          [data-lume-stage] ~ * { --lume-3d-on: 1; }
        }
        @media (min-width: 901px) {
          [data-lume-hide-3d] { transition: opacity 300ms ease; }
          [data-lume-stage] ~ main [data-lume-hide-3d],
          [data-lume-stage] ~ div [data-lume-hide-3d] { opacity: 0.18; filter: blur(0.5px); }
        }
        @media (max-width: 900px) {
          [data-lume-stage] { perspective: 900px !important; }
        }
      `}</style>
      <span aria-live="polite" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0,0,0,0)' }} aria-busy={showForA11y ? true : undefined} />
    </>
  );
}

export default LandingChoreography;
