import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Aperture, ArrowLeft, Camera, Check, ShieldCheck } from 'lucide-react';
import { formatBRL, planDetails, type PurchasePlan } from '@/lib/planDetails';

export function PurchaseShell({ children, plan, step = 2 }: { children: ReactNode; plan?: PurchasePlan; step?: number }) {
  const selected = plan ? planDetails[plan] : null;
  return <main className="min-h-screen bg-[#faf8f6] px-4 py-6 text-[#242326] sm:px-6 sm:py-10">
    <div className="mx-auto max-w-5xl">
      <header className="mb-7 flex items-center justify-between">
        <Link to="/" aria-label="Lume: início" className="flex items-center gap-2.5"><span className="flex h-10 w-10 items-center justify-center rounded-[14px] bg-[#E85A70] text-white"><Aperture className="h-6 w-6" /></span><span className="font-display text-2xl font-bold tracking-tight">Lume<span className="text-[#E85A70]">.</span></span></Link>
        <Link to="/" className="flex items-center gap-1.5 text-xs font-medium text-gray-500 transition hover:text-[#E85A70]"><ArrowLeft className="h-3.5 w-3.5" />Voltar ao site</Link>
      </header>
      <div className="overflow-hidden rounded-[28px] border border-[#ebe5e1] bg-white shadow-[0_16px_70px_-35px_rgba(52,36,41,0.25)] md:grid md:grid-cols-[0.9fr_1.1fr]">
        <aside className={`relative overflow-hidden border-b border-[#efe4e4] bg-[#fbf0f0] p-4 sm:p-9 md:block md:border-b-0 md:border-r md:p-10 ${selected ? '' : 'hidden'}`}>
          <div aria-hidden="true" className="absolute -right-16 -top-20 h-64 w-64 rounded-full border-[35px] border-white/35" />
          <div className="relative">
            <span className="hidden text-[10px] font-bold uppercase tracking-[0.22em] text-[#b14b60] md:inline">Sua celebração merece ser lembrada</span>
            <h1 className="mt-4 hidden max-w-xs font-display text-4xl font-semibold leading-[1.15] tracking-tight md:block">Uma festa.<br />Muitos olhares.<br /><span className="text-[#d84d66]">Tudo guardado.</span></h1>
            <p className="mt-4 hidden max-w-xs text-sm leading-relaxed text-[#78646a] md:block">Seu próximo evento começa aqui. Escolha o plano, confirme o pagamento e prepare sua cabine digital.</p>
            <div className="rounded-2xl border border-white/90 bg-white/80 p-5 md:mt-7">
              <div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#fce7eb] text-[#d84d66]"><Camera className="h-5 w-5" /></span><div><p className="text-[10px] font-semibold uppercase tracking-widest text-gray-500">{selected ? 'Plano escolhido' : 'Cabine digital Lume'}</p><p className="mt-0.5 font-display text-lg font-bold">{selected?.name || 'Memórias do seu evento'}</p></div>{selected && <div className="ml-auto text-right md:hidden"><p className="text-lg font-bold">{formatBRL(selected.price)}</p><p className="text-[9px] text-gray-400">pagamento único</p></div>}</div>
              {selected && <div className="hidden md:block"><div className="my-4 h-px bg-[#eee5e5]" /><div className="flex items-baseline justify-between gap-3"><strong className="font-display text-2xl tracking-tight">{formatBRL(selected.price)}</strong><span className="text-xs text-gray-500">pagamento único</span></div><p className="mt-3 flex items-start gap-2 text-xs leading-5 text-gray-600"><Check className="mt-0.5 h-4 w-4 shrink-0 text-[#d84d66]" />{selected.media} por evento</p></div>}
            </div>
            <p className="mt-5 hidden items-center gap-2 text-[11px] text-[#886b73] md:flex"><ShieldCheck className="h-4 w-4 shrink-0" />Pagamento protegido pela Cakto. Sem mensalidade.</p>
          </div>
        </aside>
        <section className="p-6 sm:p-9 md:p-10">
          <ol aria-label="Etapas da compra" className="mb-9 flex items-center gap-2 text-[10px] font-semibold sm:gap-3 sm:text-xs">{['Seu plano', 'Pagamento', 'Sua conta'].map((label, index) => <li key={label} className={`flex items-center gap-1.5 ${index + 1 === step ? 'text-[#c34860]' : 'text-gray-400'}`}><span className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] ${index + 1 === step ? 'bg-[#fce7eb]' : 'bg-gray-100'}`}>{index + 1 < step ? <Check className="h-3 w-3" /> : index + 1}</span>{label}{index < 2 && <span aria-hidden="true" className="ml-1 text-gray-300">/</span>}</li>)}</ol>
          {children}
        </section>
      </div>
      <footer className="mt-6 flex justify-center gap-5 text-[11px] text-gray-400"><Link to="/termos" className="hover:text-gray-600">Termos de uso</Link><Link to="/privacidade" className="hover:text-gray-600">Privacidade</Link><span>Feito para boas memórias.</span></footer>
    </div>
  </main>;
}
