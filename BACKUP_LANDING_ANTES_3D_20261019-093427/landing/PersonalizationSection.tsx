import { useState } from 'react';
import { ArrowRight, Check, Download, QrCode, Smartphone } from 'lucide-react';

const styles = [
  { name: 'Romântico', color: '#B8425C', background: '#FDF2F4' },
  { name: 'Botânico', color: '#4E6553', background: '#F0F5EF' },
  { name: 'Clássico', color: '#2D3436', background: '#F0F2F3' },
  { name: 'Solar', color: '#A56532', background: '#FBF3E9' },
];

const photos = [
  { id: 'photo-1519741497674-611481863552', alt: 'Celebração de casamento ao ar livre' },
  { id: 'photo-1511285560929-80b456fea0bc', alt: 'Casal celebrando seu casamento' },
  { id: 'photo-1529634806980-85c3dd6d34ac', alt: 'Detalhes de um dia especial' },
];

const details = [
  { icon: Smartphone, title: 'Abriu, fotografou.', text: 'Tudo pelo navegador do celular. Seus convidados não precisam baixar um aplicativo.' },
  { icon: QrCode, title: 'Um QR Code conecta todos.', text: 'Nas mesas, no convite ou pelo WhatsApp: o acesso à cabine fica sempre à mão.' },
  { icon: Download, title: 'A festa passa. As fotos ficam.', text: 'Reúna os registros em uma galeria e reviva os momentos depois da celebração.' },
];

export function PersonalizationSection() {
  const [eventName, setEventName] = useState('Eduardo e Vitória');
  const [selectedStyle, setSelectedStyle] = useState(styles[0]);

  return (
    <section id="personalizacao" aria-labelledby="personalization-title" className="bg-white px-4 py-20 sm:px-6 sm:py-24 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
          <figure className="bento-card relative flex min-h-[510px] flex-col items-center justify-between px-6 py-8 sm:min-h-[560px] motion-reduce:transition-none" style={{ backgroundColor: selectedStyle.background }}>
            <p className="text-center text-[10px] font-bold uppercase tracking-[0.2em] text-gray-500">Feito para combinar com você</p>
            <div className="my-7 w-[190px] -rotate-[7deg] p-2 pb-4 shadow-[0_22px_45px_-15px_rgba(0,0,0,0.3)] transition-colors duration-500 sm:w-[210px] motion-reduce:transition-none" style={{ backgroundColor: selectedStyle.color }}>
              <div className="flex flex-col gap-1.5">
                {photos.map((photo) => (
                  <img key={photo.id} src={`https://images.unsplash.com/${photo.id}?w=420&h=240&fit=crop&q=80&auto=format`} alt={photo.alt} width={420} height={240} loading="lazy" className="aspect-[7/4] w-full object-cover" />
                ))}
              </div>
              <div className="px-2 pt-4 text-center text-white">
                <p className="break-words font-display text-xl font-bold leading-snug sm:text-2xl">{eventName.trim() || 'Seu evento'}</p>
                <p className="mt-3 text-[7px] font-semibold uppercase tracking-[0.18em]">Memórias feitas juntos</p>
                <p className="mt-2 text-sm font-extrabold tracking-tight">lume</p>
              </div>
            </div>
            <figcaption className="text-center text-xs text-gray-500">Prévia ilustrativa da personalização</figcaption>
          </figure>

          <div className="min-w-0">
            <span className="badge-rose mb-5 inline-block rounded-full px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest sm:text-xs">Seu evento, sua identidade</span>
            <h2 id="personalization-title" className="font-display text-4xl font-extrabold leading-[1.15] text-[#1c1c1e] sm:text-5xl">
              Cada detalhe conta.<br />
              <span className="text-[#E85A70]">Até a lembrança.</span>
            </h2>
            <p className="mb-7 mt-5 text-base leading-relaxed text-gray-500">Uma festa tem cores, histórias e um jeito só dela. Suas fotos também podem ter. Experimente uma combinação:</p>

            <label htmlFor="preview-event-name" className="mb-2 block text-sm font-semibold text-[#1c1c1e]">Nome do evento</label>
            <input id="preview-event-name" type="text" value={eventName} onChange={(event) => setEventName(event.target.value)} maxLength={60} autoComplete="off" className="w-full rounded-2xl border border-[#ede7e4] bg-[#F8F9FA] px-4 py-3.5 text-base text-[#1c1c1e] focus:border-[#E85A70] focus:outline-none focus:ring-2 focus:ring-[#E85A70]/20" placeholder="O nome da sua celebração" />

            <fieldset className="mt-6">
              <legend className="mb-3 text-sm font-semibold text-[#1c1c1e]">Escolha um estilo</legend>
              <div className="grid grid-cols-4 gap-2 sm:max-w-[360px] sm:gap-3">
                {styles.map((style) => (
                  <label key={style.name} className="relative cursor-pointer">
                    <input type="radio" name="preview-style" value={style.name} checked={selectedStyle.name === style.name} onChange={() => setSelectedStyle(style)} className="peer sr-only" />
                    <span className="flex flex-col items-center gap-2 rounded-2xl border border-transparent px-1 py-3 text-[10px] font-medium text-gray-600 transition-colors hover:bg-[#F8F9FA] peer-checked:border-[#ede7e4] peer-checked:bg-[#F8F9FA] peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[#E85A70] sm:text-xs">
                      <span className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-white shadow-sm" style={{ backgroundColor: style.color }}>{selectedStyle.name === style.name && <Check className="h-4 w-4 text-white" aria-hidden="true" />}</span>
                      {style.name}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            <a href="#pricing" className="btn-rose mt-8 inline-flex min-h-12 items-center justify-center gap-3 px-6 py-3 text-sm">Encontrar meu plano <ArrowRight className="h-4 w-4" aria-hidden="true" /></a>
          </div>
        </div>

        <div className="mt-14 grid gap-8 border-t border-[#ede7e4] pt-10 md:grid-cols-3 md:gap-10">
          {details.map(({ icon: Icon, title, text }) => (
            <div key={title}>
              <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-[#FDF2F4] text-[#E85A70]"><Icon className="h-5 w-5" aria-hidden="true" /></div>
              <h3 className="mb-2 text-base font-bold tracking-tight">{title}</h3>
              <p className="text-sm leading-relaxed text-gray-500">{text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
