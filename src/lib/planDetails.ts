export const planDetails = {
  basico: { name: 'Básico', price: 29.90, media: 'Até 30 fotos', detail: 'Apenas fotos, sem vídeo. Um evento ativo por vez.' },
  standard: { name: 'Standard', price: 49.90, media: 'Até 300 fotos e 50 vídeos', detail: 'Fotos e vídeos. Um evento ativo por vez.' },
  premium: { name: 'Premium', price: 99.90, media: 'Até 9.999 fotos e 9.999 vídeos', detail: 'Eventos ilimitados.' },
} as const;
export type PurchasePlan = keyof typeof planDetails;
export const formatBRL = (value: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
export function displayPlanName(value: string) {
  return Object.prototype.hasOwnProperty.call(planDetails, value) ? planDetails[value as PurchasePlan].name : 'Seu plano';
}
export function planFromCheckout(url: string): PurchasePlan | undefined {
  try {
    const offer = new URL(url).pathname.split('/')[1].split('_')[0];
    return ({ '38qd9yp': 'basico', qh9podk: 'standard', sqaywnk: 'premium' } as Record<string, PurchasePlan>)[offer];
  } catch { return undefined; }
}
