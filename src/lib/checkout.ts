import { supabase } from './supabase';
import { trackProductEvent } from './productAnalytics';
import { isPurchaseClaimEnabled, isPurchaseCreationEnabled, purchaseClaimUnavailableMessage, purchaseUnavailableMessage } from './purchaseAvailability';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;



export async function createGuestCheckout(planType: string, email: string) {
    if (!isPurchaseCreationEnabled()) throw new Error(purchaseUnavailableMessage);
    trackProductEvent('checkout_started', { plan_type: planType, provider: 'cakto', account_type: 'guest' });
    try {
        const response = await fetch(
            `${SUPABASE_URL}/functions/v1/create-cakto-checkout`,
            {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'apikey': SUPABASE_ANON_KEY,
                    'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
                },
                body: JSON.stringify({ planType, email }),
            }
        );

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(errorData.error || 'Failed to create checkout');
        }

        const checkout = await response.json();
        trackProductEvent('checkout_created', { plan_type: planType, provider: 'cakto', account_type: 'guest' });
        if (typeof checkout.sessionId === 'string') { localStorage.setItem('lume_pending_payment', checkout.sessionId); rememberPurchaseEmail(checkout.sessionId, email); }
        return checkout;
    } catch (error) {
        trackProductEvent('checkout_failed', { plan_type: planType, provider: 'cakto', account_type: 'guest' });
        console.error('Error creating guest checkout:', error);
        throw error;
    }
}

// Compras antigas continuam sendo verificadas pelo provedor original.
export async function verifyPayment(sessionId: string): Promise<PaymentSummary | null> {
    try {
        const response = await fetch(
            `${SUPABASE_URL}/functions/v1/${sessionId.startsWith('ck_') ? 'verify-cakto-payment' : 'verify-payment'}`,
            {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'apikey': SUPABASE_ANON_KEY,
                    'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
                },
                body: JSON.stringify({ sessionId }),
            }
        );

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            if (response.status === 404 || response.status === 409) return { success: false, status: response.status === 404 ? 'not_found' : 'revoked', error: errorData.error, planType: '', amount: 0, currency: 'BRL' };
            throw new Error(errorData.error || 'Payment verification failed');
        }

        return await response.json();
    } catch (error) {
        console.error('Error verifying payment:', error);
        return null;
    }
}

// Atualiza o plano do usuário via Edge Function (server-side, bypasses RLS)
export async function claimPlan(userId: string, planType: string, sessionId: string) {
    if (!isPurchaseClaimEnabled()) throw new Error(purchaseClaimUnavailableMessage);
    try {
        // Get the user's actual JWT token for authentication
        const { data: { session } } = await supabase.auth.getSession();
        if (!session?.access_token) {
            throw new Error('Usuário não autenticado. Faça login para continuar.');
        }
        const userToken = session.access_token;

        const response = await fetch(
            `${SUPABASE_URL}/functions/v1/${sessionId.startsWith('ck_') ? 'verify-cakto-payment' : 'verify-payment'}`,
            {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'apikey': SUPABASE_ANON_KEY,
                    'Authorization': `Bearer ${userToken}`,
                },
                body: JSON.stringify({
                    sessionId,
                    userId,
                    action: 'claim',
                }),
            }
        );

        const data = await response.json().catch(() => ({}));
        if (response.status === 202 || data?.status === 'payment_pending') {
            return { success: false, status: 'payment_pending' as const };
        }
        if (!response.ok) throw new Error(data.error || 'Não foi possível confirmar a ativação. Tente novamente.');
        if (data?.success !== true) throw new Error(data?.error || 'A ativação não foi confirmada pelo servidor.');
        trackProductEvent('purchase_claimed', { plan_type: data.planType, provider: sessionId.startsWith('ck_') ? 'cakto' : 'legacy' });
        return data;
    } catch (error) {
        console.error('Error claiming plan:', error);
        throw error;
    }
}

// Preserve purchase context across confirmation, login and password recovery.
export function pendingPurchase(search = window.location.search): string | null {
    const supplied = new URLSearchParams(search).get('session_id');
    const value = supplied || localStorage.getItem('lume_pending_payment');
    if (!value || !/^(?:cs_(?:test_|live_)?[A-Za-z0-9_]+|ck_[a-f0-9-]{36})$/.test(value) || value.length > 255) return null;
    if (supplied) localStorage.setItem('lume_pending_payment', supplied);
    return value;
}
export function accountReturnPath(path = '/login', sessionId = pendingPurchase()): string {
    return path + (sessionId ? '?session_id=' + encodeURIComponent(sessionId) : '');
}
export function checkoutLoginPath(sessionId: string) {
    return accountReturnPath('/login', sessionId) + '&return_to=payment';
}
export function loginDestination(search = window.location.search) {
    const params = new URLSearchParams(search);
    const sessionId = params.has('session_id') ? pendingPurchase(search) : null;
    if (params.get('return_to') === 'payment' && sessionId?.startsWith('ck_')) return accountReturnPath('/payment', sessionId);
    return accountReturnPath('/dashboard', sessionId);
}
export interface PaymentSummary { success: boolean; planType: string; amount: number; currency: string; status?: 'payment_pending' | 'revoked' | 'not_found'; error?: string }

export function caktoCheckoutPath(checkout: { sessionId: string; checkoutUrl: string }) {
    const url = new URL(checkout.checkoutUrl);
    if (!/^ck_[a-f0-9-]{36}$/.test(checkout.sessionId) || url.origin !== 'https://pay.cakto.com.br') throw new Error('Checkout inválido');
    localStorage.setItem('lume_pending_payment', checkout.sessionId);
    localStorage.setItem('lume_pending_checkout', JSON.stringify(checkout));
    return '/payment?session_id=' + encodeURIComponent(checkout.sessionId);
}

export function pendingCaktoCheckout(sessionId: string): string | null {
    try {
        const checkout = JSON.parse(localStorage.getItem('lume_pending_checkout') || 'null');
        const url = new URL(checkout?.checkoutUrl);
        return checkout?.sessionId === sessionId && url.origin === 'https://pay.cakto.com.br' ? url.href : null;
    } catch { return null; }
}

// The email is a local convenience only; the server checks verified ownership.
export function rememberPurchaseEmail(sessionId: string, email: string) {
    sessionStorage.setItem('lume_purchase_email_' + sessionId, email.trim().toLowerCase());
}
export function purchaseEmail(sessionId = pendingPurchase()): string {
    return sessionId ? sessionStorage.getItem('lume_purchase_email_' + sessionId) || '' : '';
}
export const paymentProblem = (payment: PaymentSummary | null) =>
    payment?.status === 'revoked' ? 'Este pagamento foi cancelado, reembolsado ou contestado. Ele não pode ativar um plano.' :
    payment?.status === 'not_found' ? 'Não encontramos esta compra. Recupere pelo email usado no pagamento.' :
    payment ? 'O pagamento ainda aguarda aprovação. Volte ao pagamento para acompanhar.' :
    'Não conseguimos consultar agora. Tente novamente em instantes.';
