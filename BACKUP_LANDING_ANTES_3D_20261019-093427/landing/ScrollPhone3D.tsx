import { forwardRef } from 'react';

type Props = {
  className?: string;
  showNotification?: boolean;
};

export const ScrollPhone3D = forwardRef<HTMLDivElement, Props>(function ScrollPhone3D(
  { className, showNotification },
  ref
) {
  return (
    <div
      ref={ref}
      className={className}
      aria-hidden="true"
      style={{
        width: 'min(240px, 62vw)',
        aspectRatio: '9 / 19.2',
        transformStyle: 'preserve-3d',
        willChange: 'transform',
      }}
    >
      {/* ——— sombra no chão (perspectiva) ——— */}
      <div
        data-phone-shadow
        style={{
          position: 'absolute',
          left: '50%',
          bottom: '-36px',
          width: '72%',
          height: '28px',
          transform: 'translateX(-50%) translateZ(-80px) rotateX(75deg)',
          background: 'radial-gradient(ellipse at center, rgba(28,28,30,0.28) 0%, rgba(28,28,30,0.14) 42%, transparent 72%)',
          filter: 'blur(6px)',
          borderRadius: '50%',
          opacity: 0.9,
          pointerEvents: 'none',
          willChange: 'transform, opacity, filter',
        }}
      />

      {/* ——— corpo com espessura simulada ——— */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          borderRadius: '2.6rem',
          background: 'linear-gradient(180deg, #2a2a2e 0%, #1c1c1e 55%, #111114 100%)',
          transform: 'translateZ(-12px)',
          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.09)',
        }}
      />
      {/* espessura lateral direita (fina) */}
      <div
        style={{
          position: 'absolute',
          top: '14px',
          bottom: '14px',
          right: '-6px',
          width: '12px',
          borderRadius: '0 1.2rem 1.2rem 0',
          background: 'linear-gradient(90deg, #1c1c1e, #2d2d30 60%, #3a3a3e)',
          transform: 'rotateY(86deg) translateZ(0)',
          transformOrigin: 'left center',
          opacity: 0.95,
        }}
      />
      {/* espessura lateral esquerda */}
      <div
        style={{
          position: 'absolute',
          top: '14px',
          bottom: '14px',
          left: '-6px',
          width: '12px',
          borderRadius: '1.2rem 0 0 1.2rem',
          background: 'linear-gradient(270deg, #18181b, #232326)',
          transform: 'rotateY(-86deg) translateZ(0)',
          transformOrigin: 'right center',
          opacity: 0.95,
        }}
      />
      {/* botões laterais (sem logo) */}
      <div
        style={{
          position: 'absolute',
          right: '-3px',
          top: '22%',
          width: '4px',
          height: '28px',
          borderRadius: '999px',
          background: 'linear-gradient(90deg, #3a3a3e, #5a5a60)',
          boxShadow: '0 1px 2px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.15)',
          transform: 'translateZ(6px)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          right: '-3px',
          top: '33%',
          width: '4px',
          height: '52px',
          borderRadius: '999px',
          background: 'linear-gradient(90deg, #3a3a3e, #5a5a60)',
          boxShadow: '0 1px 2px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.15)',
          transform: 'translateZ(6px)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          right: '-3px',
          top: '46%',
          width: '4px',
          height: '52px',
          borderRadius: '999px',
          background: 'linear-gradient(90deg, #3a3a3e, #5a5a60)',
          boxShadow: '0 1px 2px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.15)',
          transform: 'translateZ(6px)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: '-3px',
          top: '18%',
          width: '4px',
          height: '38px',
          borderRadius: '999px',
          background: 'linear-gradient(270deg, #2d2d30, #4a4a50)',
          boxShadow: '0 1px 2px rgba(0,0,0,0.35)',
          transform: 'translateZ(6px)',
        }}
      />

      {/* ——— face frontal ——— */}
      <div
        style={{
          position: 'absolute',
          inset: '6px',
          borderRadius: '2.2rem',
          overflow: 'hidden',
          background: '#0a0a0c',
          transform: 'translateZ(12px)',
          boxShadow:
            'inset 0 0 0 1px rgba(255,255,255,0.08), inset 0 1px 12px rgba(255,255,255,0.05), 0 18px 40px -14px rgba(0,0,0,0.55)',
        }}
      >
        {/* rim light */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: '2.2rem',
            padding: '1px',
            background: 'linear-gradient(130deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0) 38%, rgba(232,90,112,0.35) 88%, rgba(232,90,112,0.55) 100%)',
            WebkitMask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
            WebkitMaskComposite: 'xor',
            maskComposite: 'exclude',
            opacity: 0.95,
            pointerEvents: 'none',
          }}
        />

        {/* notch / ilha genérica (sem logo, sem cópia) */}
        <div
          style={{
            position: 'absolute',
            top: '10px',
            left: '50%',
            transform: 'translateX(-50%)',
            width: '36%',
            height: '18px',
            borderRadius: '999px',
            background: 'linear-gradient(180deg, #000 0%, #111114 100%)',
            boxShadow: 'inset 0 1px 2px rgba(255,255,255,0.08), 0 1px 6px rgba(0,0,0,0.5)',
            zIndex: 4,
          }}
        >
          <div
            style={{
              position: 'absolute',
              right: '14%',
              top: '50%',
              transform: 'translateY(-50%)',
              width: '7px',
              height: '7px',
              borderRadius: '50%',
              background: 'radial-gradient(circle at 35% 35%, #6b7cff 0%, #1a1a2e 65%)',
              boxShadow: '0 0 6px rgba(107,124,255,0.7)',
              opacity: 0.95,
            }}
          />
        </div>

        {/* reflexo no vidro */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: '2.2rem',
            background:
              'linear-gradient(112deg, rgba(255,255,255,0.16) 0%, rgba(255,255,255,0.08) 14%, rgba(255,255,255,0) 36%, transparent 36%), radial-gradient(ellipse 520px 220px at 18% 12%, rgba(255,255,255,0.10), transparent 58%)',
            pointerEvents: 'none',
            zIndex: 3,
            mixBlendMode: 'screen',
          }}
        />

        {/* conteúdo da tela — sem imagem externa, usa gradiente + foto local */}
        <div style={{ position: 'absolute', inset: 0, zIndex: 1 }}>
          <img
            src="/cabine-foto.png"
            alt=""
            width={420}
            height={860}
            loading="eager"
            fetchPriority="high"
            style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center top', display: 'block' }}
          />
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background:
                'linear-gradient(180deg, rgba(0,0,0,0.18) 0%, transparent 28%, transparent 68%, rgba(0,0,0,0.42) 100%)',
            }}
          />
        </div>

        {/* faixa inferior da tela */}
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            height: '42px',
            background: 'linear-gradient(180deg, transparent, rgba(0,0,0,0.55))',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 2,
          }}
        >
          <div
            style={{
              width: '36%',
              height: '4px',
              borderRadius: '999px',
              background: 'rgba(255,255,255,0.92)',
              boxShadow: '0 1px 6px rgba(0,0,0,0.35)',
            }}
          />
        </div>

        {/* notificação (vibra quando showNotification) */}
        <div
          data-phone-notify
          style={{
            position: 'absolute',
            top: '42px',
            left: '10px',
            right: '10px',
            borderRadius: '16px',
            padding: '10px 11px',
            background: 'rgba(255,255,255,0.96)',
            backdropFilter: 'blur(10px)',
            boxShadow: '0 10px 24px rgba(0,0,0,0.22), 0 0 0 1px rgba(0,0,0,0.04)',
            display: 'flex',
            alignItems: 'center',
            gap: '9px',
            opacity: showNotification ? 1 : 0,
            transform: showNotification ? 'translateY(0) scale(1)' : 'translateY(-8px) scale(0.98)',
            transition: 'opacity 220ms ease, transform 220ms ease',
            zIndex: 5,
            pointerEvents: 'none',
          }}
        >
          <span
            style={{
              width: '28px',
              height: '28px',
              borderRadius: '999px',
              background: 'linear-gradient(135deg, #E85A70, #ff8fa3)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '13px',
              flexShrink: 0,
            }}
          >
            📸
          </span>
          <span style={{ minWidth: 0, flex: 1 }}>
            <span style={{ display: 'block', fontSize: '11px', fontWeight: 800, color: '#1c1c1e', lineHeight: 1.1 }}>Nova foto ao vivo</span>
            <span style={{ display: 'block', fontSize: '10px', color: '#71717A', lineHeight: 1.2, marginTop: '1px' }}>Ana enviou agora • toque para ver</span>
          </span>
          <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#E85A70', flexShrink: 0, boxShadow: '0 0 8px rgba(232,90,112,0.6)' }} />
        </div>
      </div>
    </div>
  );
});
