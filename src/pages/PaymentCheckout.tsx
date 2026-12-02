import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { ArrowRight, Check, Clock3, ExternalLink, LockKeyhole } from 'lucide-react';
import { PurchaseShell } from '@/components/PurchaseShell';
import { accountReturnPath, checkoutLoginPath, pendingCaktoCheckout, pendingPurchase, paymentProblem, verifyPayment } from '@/lib/checkout';
import { planFromCheckout } from '@/lib/planDetails';
import { supabase } from '@/lib/supabase';
import { trackProductEvent } from '@/lib/productAnalytics';

export default function PaymentCheckout() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const sessionId = pendingPurchase(params.toString());
  const valid = sessionId?.startsWith('ck_') === true;
  const checkoutUrl = valid ? pendingCaktoCheckout(sessionId!) : null;
  const [attempt, setAttempt] = useState(0);
  const [checking, setChecking] = useState(false);
  const [opened, setOpened] = useState(false);
  const [message, setMessage] = useState('');
  const [terminal, setTerminal] = useState(false);

  useEffect(() => {
    if (!valid || !sessionId) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    async function check() {
      setChecking(true);
      const payment = await verifyPayment(sessionId!);
      if (stopped) return;
      setChecking(false);
      if (payment?.success) {
        const eventKey = 'lume_analytics_paid_' + sessionId;
        if (!sessionStorage.getItem(eventKey)) {
          trackProductEvent('payment_confirmed', { plan_type: payment.planType, amount: payment.amount, currency: payment.currency, provider: 'cakto' });
          sessionStorage.setItem(eventKey, 'true');
        }
        const { data: { session } } = await supabase.auth.getSession();
        if (!stopped) navigate(accountReturnPath(session ? '/dashboard' : '/register', sessionId), { replace: true });
        return;
      }
      if (payment?.status === 'revoked' || payment?.status === 'not_found') { setTerminal(true); setMessage(paymentProblem(payment)); return; }
      setMessage(payment ? '' : 'Não conseguimos consultar agora. Tente novamente em instantes; sua compra continua salva.');
      timer = setTimeout(() => void check(), 15000);
    }
    void check();
    return () => { stopped = true; clearTimeout(timer); };
  }, [valid, sessionId, navigate, attempt]);

  return <PurchaseShell plan={checkoutUrl ? planFromCheckout(checkoutUrl) : undefined}>
    <span className="mb-4 inline-flex items-center gap-1.5 rounded-full bg-[#edf6ef] px-2.5 py-1 text-[10px] font-semibold text-[#4b7658]"><LockKeyhole className="h-3 w-3" />Checkout seguro</span>
    <h2 className="font-display text-2xl font-bold tracking-tight">{valid ? 'Seu plano está quase pronto.' : 'Vamos encontrar sua compra.'}</h2>
    {valid ? <>
      <p className="mb-7 mt-3 text-sm leading-relaxed text-gray-500">Finalize o pagamento na Cakto. Depois, volte a esta aba para continuar no Lume.</p>
      <div className="mb-7 space-y-3">{['Pague com Pix ou cartão no checkout seguro.', 'Use o mesmo email informado no Lume.', 'Após a aprovação, entre ou crie sua conta.'].map(text => <p key={text} className="flex items-start gap-2.5 text-xs leading-5 text-gray-600"><Check className="mt-0.5 h-4 w-4 shrink-0 text-[#d84d66]" />{text}</p>)}</div>
      {checkoutUrl && !terminal && <Button asChild className="h-12 w-full rounded-xl bg-[#E85A70] font-semibold text-white shadow-[0_5px_15px_-6px_#e85a70] hover:bg-[#d94f65]"><a href={checkoutUrl} target="_blank" rel="noopener noreferrer" onClick={() => { setOpened(true); trackProductEvent('checkout_opened', { plan_type: planFromCheckout(checkoutUrl), provider: 'cakto' }); }}>Pagar na Cakto<ExternalLink className="ml-2 h-4 w-4" /></a></Button>}
      <p className="mt-2 text-center text-[10px] text-gray-400">O checkout abre em outra aba.</p>
      <div role="status" aria-live="polite" className="my-6 flex items-start gap-3 rounded-xl border border-[#ece9e5] bg-[#faf9f7] p-4"><Clock3 className={`mt-0.5 h-4 w-4 shrink-0 ${checking ? 'animate-pulse text-[#d84d66]' : 'text-gray-400'}`} /><div><p className="text-xs font-semibold text-gray-700">{terminal ? 'Não é possível ativar esta compra' : opened ? 'Aguardando seu pagamento' : 'Tudo pronto para continuar'}</p><p className="mt-1 text-[11px] leading-relaxed text-gray-500">{message || (opened ? 'Assim que a Cakto aprovar, seguimos para sua conta. Não precisa pagar novamente.' : 'A confirmação aparecerá aqui automaticamente após o pagamento.')}</p></div></div>
      <Button variant="outline" className="h-10 w-full rounded-xl border-[#e7e2df] text-xs font-medium" disabled={checking || terminal} onClick={() => { setOpened(true); setAttempt(value => value + 1); }}>{checking ? 'Verificando pagamento...' : 'Já paguei: verificar agora'}</Button>
      <div className="mt-7 border-t border-[#f0edeb] pt-5 text-center"><p className="mb-2 text-xs text-gray-500">Já usa o Lume? Não precisa criar outra conta.</p><Link to={checkoutLoginPath(sessionId!)} onClick={() => trackProductEvent('checkout_login_clicked')} className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#c34860] hover:text-[#a93e53]">Já tenho conta: entrar<ArrowRight className="h-3.5 w-3.5" /></Link></div>
      <Link to="/recover-purchase" className="mt-5 block text-center text-xs text-[#c34860] underline">Recuperar compra pelo email</Link>
      <details className="mt-6 text-[10px] text-gray-400"><summary className="cursor-pointer">Identificador para suporte</summary><code className="mt-2 block break-all text-[10px]">{sessionId}</code></details>
    </> : <><p className="mb-6 mt-3 text-sm leading-relaxed text-gray-500">Entre com o email usado no pagamento para recuperar seu acesso.</p><Button asChild className="w-full"><Link to="/login">Entrar na minha conta</Link></Button></>}
  </PurchaseShell>;
}
