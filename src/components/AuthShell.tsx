import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Aperture, ArrowLeft, Camera, Heart, Sparkles } from 'lucide-react';

export function AuthShell({ children }: { children: ReactNode }) {
  return <main className="min-h-screen bg-[#faf8f6] px-4 py-6 text-[#282328] sm:px-8 sm:py-10">
    <header className="mx-auto mb-8 flex max-w-6xl items-center justify-between">
      <Link to="/" className="flex items-center gap-2.5" aria-label="Lume: início"><span className="grid h-10 w-10 place-items-center rounded-2xl bg-[#e85a70] text-white"><Aperture className="h-6 w-6" /></span><span className="font-display text-2xl font-bold">Lume<span className="text-[#e85a70]">.</span></span></Link>
      <Link to="/" className="flex items-center gap-2 text-xs text-gray-500"><ArrowLeft className="h-4 w-4" />Voltar ao site</Link>
    </header>
    <div className="mx-auto grid max-w-6xl overflow-hidden rounded-[32px] border border-[#ece4df] bg-white shadow-[0_24px_90px_-50px_#8c6675] lg:grid-cols-2">
      <aside className="relative hidden overflow-hidden bg-[#faeeed] p-14 lg:flex lg:flex-col lg:justify-between">
        <div aria-hidden="true" className="absolute -right-20 -top-20 h-80 w-80 rounded-full border-[45px] border-white/40" />
        <div className="relative"><span className="text-[10px] font-bold uppercase tracking-[.24em] text-[#b64c62]">BOAS MEMÓRIAS COMEÇAM AQUI</span><h1 className="mt-7 font-display text-5xl font-semibold leading-[1.12] tracking-tight">Cada olhar conta<br />uma história.<br /><span className="text-[#d84d66]">Guarde todas.</span></h1><p className="mt-6 max-w-xs text-sm leading-7 text-[#886d74]">Sua cabine digital, seus convidados e os momentos que merecem ficar para sempre.</p></div>
        <div aria-hidden="true" className="relative my-12 flex h-44 items-center justify-center"><div className="absolute h-40 w-32 -rotate-12 rounded-xl border-8 border-white bg-[#e6b8ba] shadow-lg"><Heart className="mx-auto mt-9 h-10 w-10 text-white" /></div><div className="absolute ml-32 h-40 w-32 rotate-12 rounded-xl border-8 border-white bg-[#eebf9b] shadow-lg"><Camera className="mx-auto mt-9 h-10 w-10 text-white" /></div></div>
        <p className="relative flex items-center gap-2 text-xs text-[#9c6a77]"><Sparkles className="h-4 w-4" />Um lugar para reviver o melhor da sua festa.</p>
      </aside>
      <section className="auth-form mx-auto w-full max-w-lg px-6 py-9 sm:px-12 sm:py-12 [&_input]:h-12 [&_input]:rounded-xl [&_input]:bg-[#fdfbf9] [&_input]:text-base">{children}</section>
    </div>
    <footer className="mx-auto mt-7 flex justify-center gap-5 text-xs text-gray-400"><Link to="/termos">Termos de uso</Link><Link to="/privacidade">Privacidade</Link></footer>
  </main>;
}
