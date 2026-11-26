import { ReactNode, useEffect, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { Clock3, RefreshCw, ShieldAlert } from 'lucide-react';
import { PurchaseShell } from '@/components/PurchaseShell';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/lib/supabase';
import { claimPlan, pendingPurchase } from '@/lib/checkout';
import { isPurchaseClaimEnabled, purchaseClaimUnavailableMessage } from '@/lib/purchaseAvailability';

const ACCESS_CACHE_KEY = 'lume_paid_access_cache';
const CACHE_TTL = 30 * 1000; // 30 segundos

function getCachedAccess(userId: string): boolean | null {
  try {
    const cached = sessionStorage.getItem(ACCESS_CACHE_KEY);
    if (!cached) return null;
    const { userId: cachedUserId, allowed, timestamp } = JSON.parse(cached);
    if (cachedUserId !== userId) return null;
    if (Date.now() - timestamp > CACHE_TTL) return null;
    return allowed;
  } catch {
    return null;
  }
}

function setCachedAccess(userId: string, allowed: boolean) {
  try {
    sessionStorage.setItem(ACCESS_CACHE_KEY, JSON.stringify({ userId, allowed, timestamp: Date.now() }));
  } catch {}
}

export function PaidAccessGate({ children, requirePaid = true }: { children: ReactNode; requirePaid?: boolean }) {
  const { user, refreshProfile } = useAuth();
  const userId = user?.id;
  const location = useLocation();
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<{ userId?: string; allowed: boolean; error?: string; pending?: boolean }>();
  
  // Check cache first for instant render
  const cachedAllowed = userId ? getCachedAccess(userId) : null;
  const [initialCheckDone, setInitialCheckDone] = useState(!!cachedAllowed);
  
  useEffect(() => {
    let disposed = false;
    setState(undefined);
    async function check() {
      try {
        // A saved, unfinished checkout must not hijack an ordinary account login.
        const sessionId = new URLSearchParams(location.search).get('session_id') ? pendingPurchase(location.search) : null;
        let claimPending = false;
        let claimError = '';
        if (sessionId && userId) {
          if (!isPurchaseClaimEnabled()) {
            claimPending = true;
            claimError = purchaseClaimUnavailableMessage;
          } else {
            try {
              const claim = await claimPlan(userId, '', sessionId);
              if (claim?.success === true) { localStorage.removeItem('lume_pending_payment'); await refreshProfile?.(); }
              else {
                claimPending = true;
                claimError = claim?.status === 'payment_pending'
                  ? 'O pagamento ainda está sendo confirmado. Sua compra foi preservada; tente novamente em instantes.'
                  : 'A ativação ainda não foi confirmada. Sua compra foi preservada; tente novamente.';
              }
            } catch (error) {
              claimPending = true;
              claimError = error instanceof Error ? error.message : 'A ativação ainda não foi confirmada. Sua compra foi preservada; tente novamente.';
            }
          }
        }
        const { data, error } = await supabase.rpc('my_paid_access');
        if (error) {
          throw new Error(error.code === 'PGRST202'
            ? 'A verificação de acesso está indisponível porque uma atualização do servidor está pendente. Sua sessão continua ativa. Tente novamente em instantes.'
            : 'Não foi possível confirmar seu acesso. Tente novamente.');
        }
        const allowed = data === true;
        if (userId) setCachedAccess(userId, allowed);
        if (!disposed) setState({ userId, allowed, pending: claimPending, error: claimError || undefined });
      } catch (error) {
        if (!disposed) setState({ userId, allowed: false, error: error instanceof Error ? error.message : 'Falha ao verificar acesso.' });
      } finally {
        if (!disposed) setInitialCheckDone(true);
      }
    }
    void check();
    return () => { disposed = true; };
  }, [userId, location.search, attempt, refreshProfile]);
  
  // If we have cached access, render children immediately while checking in background
  if (cachedAllowed && !initialCheckDone) {
    return <>{children}</>;
  }
  
  if (!state || state.userId !== userId) return <PurchaseShell><div role="status" className="py-12 text-center"><RefreshCw className="mx-auto mb-4 h-6 w-6 animate-spin text-[#d84d66]" /><p className="text-sm text-gray-500">Verificando acesso...</p></div></PurchaseShell>;
  if (!requirePaid) {
    const purchase = pendingPurchase(location.search);
    return <>{state.pending && <div role="status" className="border-b border-[#f0ded6] bg-[#fff7f0] px-5 py-3 text-center text-xs leading-relaxed text-[#805e46]">Sua conta está disponível. Sua compra ainda aguarda confirmação.{purchase?.startsWith('ck_') && <Link className="ml-2 font-semibold underline underline-offset-2" to={'/payment?session_id=' + encodeURIComponent(purchase)}>Acompanhar pagamento</Link>}</div>}{children}</>;
  }
  if (!state.allowed && (state.pending || state.error)) {
    const purchase = pendingPurchase(location.search);
    return <PurchaseShell>
      <span className="mb-5 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#fcf0e8] text-[#b7804d]">{state.pending ? <Clock3 className="h-6 w-6" /> : <ShieldAlert className="h-6 w-6" />}</span>
      <div role={state.pending ? 'status' : 'alert'}><h2 className="font-display text-2xl font-bold tracking-tight">{state.pending ? 'Você já está na sua conta.' : 'Vamos retomar seu acesso.'}</h2><p className="mb-3 mt-3 text-sm leading-relaxed text-gray-500">{state.pending ? 'Sua compra ainda não foi aprovada. Volte ao pagamento para concluir ou consulte a confirmação novamente.' : 'Sua sessão continua ativa. Tente a consulta novamente para abrir seu painel.'}</p><p className="mb-6 text-xs leading-relaxed text-gray-500">{state.error}</p></div>
      {purchase?.startsWith('ck_') && <Button asChild className="mb-3 h-11 w-full rounded-xl bg-[#E85A70] hover:bg-[#d94f65]"><Link to={'/payment?session_id=' + encodeURIComponent(purchase)}>Continuar meu pagamento</Link></Button>}
      <Button type="button" variant="outline" className="h-11 w-full rounded-xl text-xs" onClick={() => { setState(undefined); setAttempt(value => value + 1); }}><RefreshCw className="mr-2 h-3.5 w-3.5" />Tentar novamente</Button>
      <Link to="/plans" className="mt-6 block text-center text-xs font-medium text-[#c34860]">Ver meus planos</Link>
    </PurchaseShell>;
  }
  if (!state.allowed) return <Navigate to="/plans" replace />;
  return <>{state.pending && <p role="status" className="sr-only">{state.error}</p>}{children}</>;
}
