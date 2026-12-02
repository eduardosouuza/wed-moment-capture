import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import PaymentCheckout from '@/pages/PaymentCheckout';
import { caktoCheckoutPath, pendingCaktoCheckout, checkoutLoginPath, loginDestination } from '@/lib/checkout';
import { displayPlanName, formatBRL } from '@/lib/planDetails';

const mocks = vi.hoisted(() => ({ verify: vi.fn(), session: vi.fn() }));
vi.mock('@/lib/checkout', async original => ({ ...await original<typeof import('@/lib/checkout')>(), verifyPayment: mocks.verify }));
vi.mock('@/lib/supabase', () => ({ supabase: { auth: { getSession: mocks.session } } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: null as null }) }));
vi.mock('@/components/Logo', () => ({ Logo: () => <span>Lume</span> }));
const sessionId = 'ck_10000000-0000-0000-0000-000000000001';
const checkoutUrl = `https://pay.cakto.com.br/qh9podk?callback=${sessionId}`;
afterEach(() => { cleanup(); vi.clearAllMocks(); localStorage.clear(); });
function page() {
  const path = caktoCheckoutPath({ sessionId, checkoutUrl });
  return render(<MemoryRouter initialEntries={[path]}><Routes>
    <Route path="/payment" element={<PaymentCheckout />} />
    <Route path="/register" element={<p>Cadastro após pagamento</p>} />
    <Route path="/dashboard" element={<p>Painel após pagamento</p>} />
  </Routes></MemoryRouter>);
}
describe('Cakto payment return', () => {
  it('keeps the Lume tab open and resumes registration after server confirmation', async () => {
    mocks.verify.mockResolvedValueOnce({ success: false, status: 'payment_pending' });
    mocks.session.mockResolvedValue({ data: { session: null } });
    page();
    const link = screen.getByRole('link', { name: 'Pagar na Cakto' });
    expect(link).toHaveAttribute('href', checkoutUrl);
    expect(link).toHaveAttribute('target', '_blank');
    expect(screen.getByText('Standard')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Já tenho conta: entrar' })).toHaveAttribute('href', checkoutLoginPath(sessionId));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Já paguei: verificar agora' })).toBeEnabled());
    mocks.verify.mockResolvedValue({ success: true });
    fireEvent.click(screen.getByRole('button', { name: 'Já paguei: verificar agora' }));
    expect(await screen.findByText('Cadastro após pagamento')).toBeInTheDocument();
    expect(localStorage.getItem('lume_pending_payment')).toBe(sessionId);
  });
  it('returns an authenticated buyer to the dashboard for the verified claim', async () => {
    mocks.verify.mockResolvedValue({ success: true });
    mocks.session.mockResolvedValue({ data: { session: { access_token: 'fixture' } } });
    page();
    expect(await screen.findByText('Painel após pagamento')).toBeInTheDocument();
  });
  it('does not allow an arbitrary external payment link or a different purchase', () => {
    expect(() => caktoCheckoutPath({ sessionId, checkoutUrl: 'https://evil.example' })).toThrow();
    caktoCheckoutPath({ sessionId, checkoutUrl });
    expect(pendingCaktoCheckout('ck_20000000-0000-0000-0000-000000000002')).toBeNull();
  });
  it('returns checkout logins to the saved purchase and keeps normal account access separate', () => {
    caktoCheckoutPath({ sessionId, checkoutUrl });
    expect(loginDestination(`?session_id=${sessionId}&return_to=payment`)).toBe(`/payment?session_id=${sessionId}`);
    expect(loginDestination('')).toBe('/dashboard');
    expect(loginDestination('?return_to=https://evil.example')).toBe('/dashboard');
    expect(displayPlanName('basico')).toBe('Básico');
    expect(formatBRL(29.9)).toContain('29,90');
  });
});
