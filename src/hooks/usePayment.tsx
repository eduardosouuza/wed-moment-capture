import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { caktoCheckoutPath } from '@/lib/checkout';
import { trackProductEvent } from '@/lib/productAnalytics';
import { supabase } from '@/lib/supabase';
import { isPurchaseCreationEnabled, purchaseUnavailableMessage } from '@/lib/purchaseAvailability';

interface CreatePaymentParams {
    eventId: string;
    planType: 'basico' | 'standard' | 'premium';
}

interface CreatePaymentResponse {
    paymentId: string;
    checkoutUrl: string;
    sessionId: string;
}

export function usePayment() {
    const navigate = useNavigate();
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const createPayment = async ({ eventId, planType }: CreatePaymentParams) => {
        if (!isPurchaseCreationEnabled()) {
            setError(purchaseUnavailableMessage);
            return { data: null as CreatePaymentResponse | null, error: purchaseUnavailableMessage };
        }
        setLoading(true);
        setError(null);

        try {
            trackProductEvent('checkout_started', { plan_type: planType, provider: 'cakto', account_type: 'existing' });
            const { data, error: functionError } = await supabase.functions.invoke('create-cakto-checkout', {
                body: { eventId, planType }
            });

            if (functionError) throw functionError;

            const response = data as CreatePaymentResponse;
            trackProductEvent('checkout_created', { plan_type: planType, provider: 'cakto', account_type: 'existing' });

            if (response.checkoutUrl) {
                navigate(caktoCheckoutPath(response));
            }

            return { data: response, error: null as string | null };
        } catch (err: unknown) {
            trackProductEvent('checkout_failed', { plan_type: planType, provider: 'cakto', account_type: 'existing' });
            const errorMessage = err instanceof Error ? err.message : 'Erro ao processar pagamento';
            setError(errorMessage);
            console.error('Payment error:', err);
            return { data: null as CreatePaymentResponse | null, error: errorMessage };
        } finally {
            setLoading(false);
        }
    };

    const checkPaymentStatus = async (eventId: string) => {
        try {
            const { data, error } = await supabase
                .from('subscriptions')
                .select('*')
                .eq('event_id', eventId)
                .single();

            if (error) throw error;
            return { data, error: null as string | null };
        } catch (err: unknown) {
            return { data: null as unknown, error: err instanceof Error ? err.message : 'Erro ao consultar pagamento' };
        }
    };

    return {
        createPayment,
        checkPaymentStatus,
        loading,
        error,
    };
}
