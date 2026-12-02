import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, ShieldCheck } from 'lucide-react';
import { AuthShell } from '@/components/AuthShell';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/lib/supabase';
import { accountReturnPath, rememberPurchaseEmail } from '@/lib/checkout';
import { displayPlanName, formatBRL } from '@/lib/planDetails';
import { trackProductEvent } from '@/lib/productAnalytics';

type Order = { id: string; status: string; plan_type: string; amount_cents: number; created_at: string };
export default function RecoverPurchase() {
  const { user, loading: authLoading } = useAuth();
  const [email, setEmail] = useState('');
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const navigate = useNavigate();
  useEffect(() => {
    if (!user || authLoading) return;
    let stopped = false;
    setLoading(true); setError('');
    void (async () => {
      try {
        const { data, error } = await supabase.functions.invoke('recover-cakto-purchases', { body: {} });
        if (error) throw new Error('Não conseguimos consultar agora. Tente novamente.');
        if (!stopped) {
          setOrders(data.orders || []);
          trackProductEvent('purchase_recovery_checked', { orders_found: (data.orders || []).length });
        }
      } catch (err) { if (!stopped) { setError(err instanceof Error ? err.message : 'Tente novamente.'); trackProductEvent('purchase_recovery_failed', { step: 'lookup' }); } }
      finally { if (!stopped) setLoading(false); }
    })();
    return () => { stopped = true; };
  }, [user?.id, authLoading, attempt]);
  const sendLink = async (event: React.FormEvent) => {
    event.preventDefault(); setLoading(true); setError(''); setNotice('');
    trackProductEvent('account_link_requested', { kind: 'purchase_recovery' });
    try {
      const { error } = await supabase.auth.signInWithOtp({ email: email.trim().toLowerCase(), options: {
        shouldCreateUser: true, emailRedirectTo: window.location.origin + '/recover-purchase',
      } });
      if (error) throw new Error('Não foi possível enviar o link agora. Aguarde e tente novamente.');
      trackProductEvent('account_link_sent', { kind: 'purchase_recovery' });
      setNotice('Confira seu email e o spam. Abra o link de acesso para localizar suas compras com segurança.');
    } catch (err) { setError(err instanceof Error ? err.message : 'Tente novamente.'); trackProductEvent('account_link_failed', { kind: 'purchase_recovery' }); }
    finally { setLoading(false); }
  };
  const resume = (order: Order) => {
    trackProductEvent('purchase_recovery_resumed', { plan_type: order.plan_type, payment_status: order.status });
    rememberPurchaseEmail(order.id, user!.email!);
    localStorage.setItem('lume_pending_payment', order.id);
    const path = order.status === 'pending' ? '/payment' : user?.user_metadata?.full_name ? '/dashboard' : '/register';
    navigate(accountReturnPath(path, order.id));
  };
  return <AuthShell>
    <span className="mb-5 inline-flex rounded-2xl bg-[#fcf0f0] p-3 text-[#d84d66]">{user ? <ShieldCheck /> : <Mail />}</span>
    <h1 className="font-display text-3xl font-bold tracking-tight">Sua compra continua aqui.</h1>
    <p className="mb-7 mt-3 text-sm leading-6 text-gray-500">{user ? 'Compras vinculadas ao seu email confirmado.' : 'Use o email informado no pagamento. Enviaremos um link para você retomar, mesmo em outro dispositivo.'}</p>
    {error && <p role="alert" className="mb-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}
    {notice && <p role="status" className="mb-5 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800">{notice}</p>}
    {!user && !authLoading && <form onSubmit={sendLink} className="space-y-4"><Label htmlFor="recovery-email">Email usado no pagamento</Label><Input id="recovery-email" type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} required disabled={loading} /><Button className="btn-rose h-12 w-full rounded-xl" disabled={loading}>{loading ? 'Enviando...' : 'Receber link de acesso'}</Button></form>}
    {(loading || authLoading) && user && <p role="status" className="py-5 text-sm text-gray-500">Buscando suas compras...</p>}
    {user && !loading && !authLoading && <div className="space-y-3">
      <p className="break-all text-xs text-gray-500">{user.email}</p>
      {orders.map(order => <div key={order.id} className="rounded-2xl border border-[#eee3df] p-4"><div className="flex items-center justify-between gap-3"><strong>{displayPlanName(order.plan_type)}</strong><span className="text-sm">{formatBRL(order.amount_cents / 100)}</span></div><p className="my-3 text-xs text-gray-500">{order.status === 'paid' ? 'Pagamento aprovado' : order.status === 'pending' ? 'Aguardando aprovação' : 'Pagamento cancelado, reembolsado ou contestado'}</p>{order.status !== 'revoked' && <Button className="btn-rose w-full" onClick={() => resume(order)}>{order.status === 'paid' ? 'Ativar minha compra' : 'Acompanhar pagamento'}</Button>}</div>)}
      {!orders.length && !error && <p className="rounded-xl bg-[#faf6f3] p-4 text-sm leading-6 text-gray-600">Nenhuma compra encontrada neste email. Confira se você usou outro email na Cakto. A aprovação pode levar alguns instantes.</p>}
      <Button variant="outline" className="w-full" onClick={() => setAttempt(v => v + 1)}>Consultar novamente</Button>
      <Button variant="link" className="w-full" onClick={async () => { await supabase.auth.signOut(); setOrders([]); }}>Usar outro email</Button>
    </div>}
    <Link to="/login?show_login=true" className="mt-7 block text-center text-sm font-semibold text-[#bd4b62]">Já tenho senha: entrar</Link>
  </AuthShell>;
}
