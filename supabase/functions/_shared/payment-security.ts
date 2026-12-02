export const PLAN_AMOUNTS: Record<string, number> = {
  basico: 2990, standard: 4990, premium: 9990,
};

export interface PaidSession {
  id: string;
  livemode: boolean;
  mode: string | null;
  payment_status: string;
  amount_total: number | null;
  currency: string | null;
  metadata: Record<string, string> | null;
  customer_email?: string | null;
  customer_details?: { email?: string | null } | null;
}

export function validatePaidSession(session: PaidSession, testMode: boolean): string {
  const plan = session.metadata?.plan_type || '';
  if (!Object.prototype.hasOwnProperty.call(PLAN_AMOUNTS, plan) || session.mode !== 'payment' ||
      session.payment_status !== 'paid' || session.livemode !== !testMode ||
      session.currency !== 'brl' || session.amount_total !== PLAN_AMOUNTS[plan]) {
    throw new Error('Pagamento não confirmado ou incompatível com o plano.');
  }
  return plan;
}

export function validatePaymentOwner(session: PaidSession, user: { id: string; email?: string; email_confirmed_at?: string | null }) {
  if (session.metadata?.user_id) {
    if (session.metadata.user_id !== user.id) throw new Error('Pagamento pertence a outra conta.');
    return;
  }
  const email = session.customer_details?.email || session.customer_email;
  if (!user.email_confirmed_at || !email || !user.email ||
      email.trim().toLowerCase() !== user.email.trim().toLowerCase()) {
    throw new Error('Confirme o email usado na compra antes de ativar o plano.');
  }
}

// Public checkout verification never includes account or customer identifiers.
export function publicPaymentSummary(session: PaidSession, planType: string) {
  return { success: true, planType, amount: session.amount_total! / 100,
    currency: (session.currency || 'brl').toUpperCase() };
}
