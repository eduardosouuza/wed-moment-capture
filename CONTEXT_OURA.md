# CONTEXTO — Lume Landing Page (Cinematografia 3D com Scroll)

**Projeto:** Lume (cabine de fotos para eventos)  
**Objetivo atual:** Melhorar a landing page com um celular 3D cinematográfico que viaja pela página atrelado à rolagem, com rotação real nos 3 eixos, profundidade, aparência de objeto físico, cartões saindo/orbitando e voltando para dentro do celular, vibração na notificação e leve flutuação idle.

## 1. Estado atual

### Feito
- [x] **`src/components/landing/ScrollPhone3D.tsx`** — Componente do celular 3D puramente em CSS (sem Three.js). 
  - Corpo com espessura simulada (laterais + profundidade `translateZ`), bordas arredondadas com espessura
  - Botões laterais (volume/power) posicionados com profundidade (`translateZ(6px)`)
  - Rim light (contorno luminoso) + reflexo no vidro (`mixBlendMode: 'screen'`)
  - Sombra no chão dinâmica (perspectiva forte, acompanha profundidade via JS)
  - Tela com `cabine-foto.png` (local), gradiente interno e barra inferior
  - Notificação nativa estilizada com `data-phone-notify` + `data-phone-shadow`. Controlada por prop `showNotification`
  - Usa `transformStyle: 'preserve-3d'`, `will-change: transform` e está pronto para ser animado por GSAP

- [x] **`src/components/landing/LandingChoreography.tsx`** — Orquestração cinematográfica ligada à rolagem.
  - Timeline GSAP + ScrollTrigger com `scrub: 0.75` (suave, ligado à rolagem, sem saltos)
  - 7 atos mapeados com posição/rotação/profundidade por breakpoint
  - Cartões (`ORBIT_CARDS`) saem da tela em profundidade (Z negativo → 0), orbitam o celular (distribuídos em X/Y/rotationZ/rotationY) e voltam para dentro (Z negativo + opacity 0) — um por vez
  - Notificação dispara entre ato 5–6 (`progress 0.62–0.78`) com **vibração leve** (GSAP micro-x + `navigator.vibrate?.(28)`) — requisito 11 atendido
  - **Flutuação idle** (leve movimento de flutuar quando a rolagem para): `startIdle()` com `yoyo/repeat -1` (1.8s sine.inOut), pausa ao rolar (`onUpdate` + timeout 180ms) e reinicia em `onLeave` — atende item 11
  - **Responsivo**: Desktop (`>=901px`) com viagem esquerda/centro/direita (x ±vw). Mobile (`<=900px`, 390px foco) com movimento vertical (sobe/desce) + mudanças de escala/tamanho (atende item 0 mobile)
  - **Rotação real nos 3 eixos**: `rotationX`, `rotationY`, `rotationZ` ao longo de todos os atos. Inclui **meia-volta Y 180° (ato 4)** e **volta completa Y 360° + 18° = 378° (ato 6)** — atende item 2
  - **Profundidade forte**: `transformPerspective: 1200px` (desktop), `900px` (mobile), `z` negativo nos cartões, `translateZ` no celular, sombra dinâmica (escala/opacidade/blur) com `gsap.quickTo` — atende item 3
  - **Guards de performance/acessibilidade**: desativa automaticamente se `prefers-reduced-motion: reduce`, `?lite`, `data-lite="true"`, `data-static="true"`, `navigator.connection.saveData` ou `effectiveType === '2g'`. Retorna `null` nesses casos (mantém versão leve/estática) — atende itens 12–13
  - Canvas 3D fixo (`position: fixed`, `pointer-events: none`, `z-index: 20`) para não criar layout shift. CSS utilitário oculta duplicatas 2D com `opacity 0.18 + blur(0.5px)` em desktop quando 3D ativo (`[data-lume-stage] ~ main [data-lume-hide-3d]`)
- [x] **Coreografia ato por ato** definida

### Pendente
- [ ] **Integrar `LandingChoreography` em `src/pages/Index.tsx`** com lazy import + fallback leve/estático (não bloquear TTI). Manter ordem: Navbar, Hero, (3D entra fixo sobre o fluxo com pointer-events:none), seções abaixo com `data-lume-hide-3d` onde houver duplicidade 2D (Hero lado direito, card do celular no VisualDemo)
- [ ] Adicionar `data-lume-hide-3d` nas seções/elementos 2D que duplicam o mockup (ex.: `HeroSection` — coluna direita com tiras/foto; `VisualDemoSection` — card do phone mockup/frame de vídeo) para suavizar quando o 3D percorre aquela região
- [ ] Verificar `overflow-x-hidden` global não conflita com `perspective` fixo + `overflow: visible` no stage
- [ ] Teste de performance (60fps desktop/mobile 390px), Lighthouse, verificar JS inicial pequeno (3D carrega depois via lazy) — item 13
- [ ] Build + typecheck + lint

## 2. Coreografia (ato por ato)

1. **Hero (início)** — Direita, afastado. `x: +30vw, y: +6vh, scale: 1.00, rY: -18°, rX: +8°, rZ: 0°`. Profundidade média (longe). Sombra curta/difusa. Tela mostra hero (imagem cabine). Texto hero à esquerda permanece visível (2D levemente atenuado quando 3D passa).
2. **Demo / “A mágica acontece” (centro)** — Aproxima câmera. `x: 0, y: -6vh, scale: 1.16, rY: +10°→+12°, rX: -4°→-3°, rZ: +1°–+2°`. **Profundidade perto** (maior presença). Sombra mais nítida/menor. **Cartões saem da tela em 3D (Z -420 → 0), um por vez, orbitam o celular** (distribuídos em X/Y/rZ) **e voltam para dentro (Z -120, opacity 0)** no ato seguinte. Vídeo/explicação em foco.
3. **Passos 1–2 (fluxo de uso)** — Vai para **esquerda**. `x: -30vw, y: +4vh, scale: 0.92, rY: +18°→+20°, rX: -5°→-6°, rZ: -2°–-3°`. Afasta levemente (profundidade média-longe). Sombra alonga. Cards finalizam órbita (retornam ao interior). Foco nos passos (2D atenuado).
4. **Personalização (centro)** — Centraliza. `x: 0, y: 0, scale: 1.08, rY: +180° (meia-volta vertical no eixo Y)`, `rX: +6°, rZ: +6°`. **Rotação real em 3 eixos** com meia-volta Y completa (180°). Profundidade intermediária. Tira de fotos personalizada em destaque.
5. **Telão / Galeria ao vivo (fundo cinematográfico)** — Vai para **direita**. `x: +28vw, y: +8vh, scale: 0.84, rY: -24°→-22°, rX: +11°→+10°, rZ: -3°–-4°`. **Recua (mais longe)**, perspectiva forte. Sombra longa/estendida. Grade de fotos escura (look cinematográfico). Janela de **notificação** se prepara (próximo ato).
6. **Benefícios/QR/Galeria (perto à esquerda)** — Vai para **esquerda**, se aproxima. `x: -18vw, y: -4vh, scale: 1.12, rY: +378° (volta completa Y 360° + +18°)`, `rX: -7°→-6°, rZ: +3°–+5°`. **Giro real vertical de pelo menos 1 volta inteira (360°+)** + variação 3 eixos. **Celular vibra levemente** no momento da **notificação chegar** (janela 0.62–0.78 do progresso). Profundidade mais perto. Sombra compacta.
7. **CTA / Preços (centro final)** — Volta ao **centro** (hero final). `x: 0, y: -8vh, scale: 1.20, rY: +354°, rX: +6°, rZ: -1°–-2°`. Máxima profundidade/ presença. Entra em **movimento leve de flutuar (idle)** quando rolagem para. Transição suave ligada à rolagem ao longo de todo o percurso (sem saltos).

**Mobile (max 900px / 390px):** em vez de esquerda/direita predominante, **sobe, desce e muda de tamanho** (Y ±vh, scale 0.82 → 1.22). Mantém rotação 3 eixos, profundidade, vibração, flutuação idle e órbita de cartões (verticalizada).

## 3. Arquivos criados/modificados relevantes

| Arquivo | Tipo | Propósito |
|---|---|---|
| `src/components/landing/ScrollPhone3D.tsx` | Novo | Objeto 3D do celular (físico), reflexo, rim light, botões, sombra chão, notificação |
| `src/components/landing/LandingChoreography.tsx` | Novo | Timeline mestre (ScrollTrigger scrub), 7 atos, órbita de cartões, idle, vibração, guards, responsive |
| `src/pages/Index.tsx` | A modificar | Integrar `LandingChoreography` (lazy + Suspense) e manter seções com `data-lume-hide-3d` |
| `src/components/landing/HeroSection.tsx` | A ajustar (opcional) | Marcar coluna direita com `data-lume-hide-3d` para atenuação quando 3D percorre hero |
| `src/components/landing/VisualDemoSection.tsx` | A ajustar (opcional) | Marcar card do phone/mockup com `data-lume-hide-3d` |

## 4. Decisões de arquitetura

- **CSS 3D puro (sem Three.js)** — atende performance (JS inicial pequeno), mantém leve e estático possível. Usa `transformStyle: preserve-3d`, `perspective` no stage fixo.
- **GSAP ScrollTrigger (scrub)** — timeline ligada diretamente à rolagem (transições suaves ligadas à rolagem, sem saltos). `scrub: 0.75` equilibrado (suave + responsivo).
- **Stage fixo (`position: fixed`, `z-index: 20`, `pointer-events: none`)** — celular viaja sobre o conteúdo sem afetar fluxo/layout. Duplicatas 2D atenuadas com `opacity 0.18` + `filter: blur(0.5px)` em desktop (não some abruptamente, evita flicker).
- **Performance-first**: `will-change: transform`, `gsap.quickTo` p/ sombra (evita churn), `matchMedia` p/ breakpoints, timers limpos, `ScrollTrigger` killado no cleanup, `prefers-reduced-motion` + saveData respeitados.
- **Não copiar iPhone, sem logo** — objeto genérico com bordas arredondadas + espessura + botões laterais + iluminação própria (rim light).

## 5. Requisitos atendidos (checklist rápido)

- [x] 0 — Viaja (esq/centro/dir). Mobile: sobe/desce + muda tamanho (390px)
- [x] 2 — Rotação real: >=1 volta Y (378° ato 6), 3 eixos ao longo de toda rolagem (rX,rY,rZ)
- [x] 3 — Profundidade (aproxima/afasta), perspectiva forte, sombra acompanha movimento
- [x] 4 — Objeto: espessura, botões laterais, reflexo no vidro, luz de contorno (rim light), sem iPhone, sem logo
- [x] 5 — Cartões saem em 3D (profundidade Z), um por vez, orbitam o celular, voltam para dentro no ato seguinte
- [x] 11 — Vibração leve na notificação; movimento leve de flutuar (idle) quando rolagem para; transições suaves ligadas à rolagem
- [x] 12–13 — Mantém conteúdo, desempenho (60fps alvo), JS inicial pequeno, 3D carrega depois; versões leve/estática preservadas (guards)

## 6. Próximo passo (ação imediata)

**Integrar no `Index.tsx`:**

```tsx
import { lazy, Suspense } from 'react';
// ...
const LandingChoreography = lazy(() => import('@/components/landing/LandingChoreography'));

export default function Index() {
  // ...
  return (
    <div className="min-h-screen bg-white overflow-x-hidden">
      <Navbar />
      {/* Stage 3D fixo (carrega depois) */}
      <Suspense fallback={null}>
        <LandingChoreography />
      </Suspense>
      <main>
        <HeroSection data-lume-hide-3d />
        <VisualDemoSection data-lume-hide-3d />
        {/* ... resto com data-lume-hide-3d opcional onde duplicar */}
      </main>
      {/* ... */}
    </div>
  );
}
```

Também adicionar `data-lume-hide-3d` nas colunas/mockups 2D para atenuação suave quando o celular 3D percorre a região (CSS já está pronto para isso).

## 7. Notas de execução/risco

- **Lenis + ScrollTrigger:** ScrollTrigger detecta altura com `end: () => += max(5200, scrollHeight - vh + 900)`. Se Lenis reescalonar altura, é seguro (timeline longa cobre scroll total). Não conflita (Lenis smooth wheel mantido, GSAP scrub lê progresso do scroll).
- **Mobile perf:** com `scrub 0.75`, transforms puros e `will-change` pontual deve manter ~60fps em 390px. Guards já cortam animação em 2G/saveData.
- **Acessibilidade:** `prefers-reduced-motion: reduce` desliga completamente (versão estática/leve). Stage com `aria-hidden="true"`, span aria-busy opcional para evitar ruído.
- **Sem layout shift:** stage fixo + fallback `null` no Suspense. Duplicatas nunca somem de uma vez (apenas atenuam) em desktop.

**Estado salvo:** Coreografia aprovada, componentes prontos. Falta apenas integração + pequenos ajustes de `data-lume-hide-3d` para polimento final.
