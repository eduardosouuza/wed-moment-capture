import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { PaidAccessGate } from '@/components/PaidAccessGate';
const mocks = vi.hoisted(() => ({ rpc: vi.fn(), claim: vi.fn(), claimEnabled: false }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'buyer' } }) }));
vi.mock('@/lib/supabase', () => ({ supabase: { rpc: mocks.rpc } }));
vi.mock('@/lib/checkout', async (importOriginal) => ({ ...(await importOriginal<typeof import('@/lib/checkout')>()), claimPlan: mocks.claim }));
vi.mock('@/lib/purchaseAvailability', () => ({ isPurchaseClaimEnabled: () => mocks.claimEnabled, purchaseClaimUnavailableMessage: 'Ativação pausada' }));
afterEach(() => { cleanup(); vi.resetAllMocks(); mocks.claimEnabled = false; localStorage.clear(); });
function page(initialEntry = '/dashboard', requirePaid = true) {
  return render(<MemoryRouter initialEntries={[initialEntry]}><Routes>
    <Route path="/dashboard" element={<PaidAccessGate requirePaid={requirePaid}><p>Protected content</p></PaidAccessGate>} />
    <Route path="/plans" element={<p>Choose a plan</p>} />
  </Routes></MemoryRouter>);
}
describe('paid route gate', () => {
  it('opens account management without a paid subscription instead of redirecting to plans', async () => {
    mocks.rpc.mockResolvedValue({ data: false, error: null }); page('/dashboard', false);
    expect(await screen.findByText('Protected content')).toBeInTheDocument();
    expect(screen.queryByText('Choose a plan')).not.toBeInTheDocument();
  });
  it('keeps account management accessible while an explicit purchase is pending', async () => {
    mocks.claimEnabled = true;
    mocks.claim.mockResolvedValue({ success: false, status: 'payment_pending' });
    mocks.rpc.mockResolvedValue({ data: false, error: null });
    page('/dashboard?session_id=ck_10000000-0000-0000-0000-000000000001', false);
    expect(await screen.findByText('Protected content')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Acompanhar pagamento' })).toHaveAttribute('href', '/payment?session_id=ck_10000000-0000-0000-0000-000000000001');
  });
  it('redirects an unpaid account to plans', async () => {
    mocks.rpc.mockResolvedValue({ data: false, error: null }); page();
    expect(await screen.findByText('Choose a plan')).toBeInTheDocument();
    expect(screen.queryByText('Protected content')).not.toBeInTheDocument();
  });
  it('preserves a pending session id when claim is disabled and access is not active', async () => {
    mocks.rpc.mockResolvedValue({ data: false, error: null });
    page('/dashboard?session_id=cs_test_pending_fixture');
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Ativação pausada'));
    expect(mocks.claim).not.toHaveBeenCalled();
    expect(localStorage.getItem('lume_pending_payment')).toBe('cs_test_pending_fixture');
  });
  it('keeps a 202 payment pending for retry, then clears it only after confirmed claim and access', async () => {
    mocks.claimEnabled = true;
    mocks.claim.mockResolvedValueOnce({ success: false, status: 'payment_pending' })
      .mockResolvedValueOnce({ success: true, claimed: true });
    mocks.rpc.mockResolvedValueOnce({ data: false, error: null }).mockResolvedValueOnce({ data: true, error: null });
    page('/dashboard?payment=success&session_id=cs_test_pending_fixture');
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('pagamento ainda está sendo confirmado'));
    expect(localStorage.getItem('lume_pending_payment')).toBe('cs_test_pending_fixture');
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(await screen.findByText('Protected content')).toBeInTheDocument();
    expect(mocks.claim).toHaveBeenCalledTimes(2);
    expect(mocks.claim).toHaveBeenCalledWith('buyer', '', 'cs_test_pending_fixture');
    expect(localStorage.getItem('lume_pending_payment')).toBeNull();
  });
  it('keeps existing paid access available when a new claim is temporarily unavailable', async () => {
    mocks.claimEnabled = true;
    mocks.claim.mockRejectedValue(new Error('temporarily unavailable'));
    mocks.rpc.mockResolvedValue({ data: true, error: null });
    page('/dashboard?session_id=cs_test_pending_fixture');
    expect(await screen.findByText('Protected content')).toBeInTheDocument();
    expect(localStorage.getItem('lume_pending_payment')).toBe('cs_test_pending_fixture');
  });
  it('renders only after confirmed entitlement', async () => {
    mocks.rpc.mockResolvedValue({ data: true, error: null }); page();
    expect(await screen.findByText('Protected content')).toBeInTheDocument();
  });
  it('does not claim a stale unpaid checkout when opening the account normally', async () => {
    localStorage.setItem('lume_pending_payment', 'ck_10000000-0000-0000-0000-000000000001');
    mocks.claimEnabled = true;
    mocks.rpc.mockResolvedValue({ data: true, error: null }); page();
    expect(await screen.findByText('Protected content')).toBeInTheDocument();
    expect(mocks.claim).not.toHaveBeenCalled();
    expect(localStorage.getItem('lume_pending_payment')).not.toBeNull();
  });
  it('offers a path back to checkout for an explicitly pending Cakto purchase', async () => {
    mocks.claimEnabled = true;
    mocks.claim.mockResolvedValue({ success: false, status: 'payment_pending' });
    mocks.rpc.mockResolvedValue({ data: false, error: null });
    page('/dashboard?session_id=ck_10000000-0000-0000-0000-000000000001');
    expect(await screen.findByRole('link', { name: 'Continuar meu pagamento' })).toHaveAttribute('href', '/payment?session_id=ck_10000000-0000-0000-0000-000000000001');
    expect(screen.queryByText('Protected content')).not.toBeInTheDocument();
  });
  it('fails closed when the server is unavailable', async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: new Error('offline') }); page();
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.queryByText('Protected content')).not.toBeInTheDocument();
  });
  it('explains a missing server migration and retries without another login', async () => {
    mocks.rpc.mockResolvedValueOnce({ data: null, error: { code: 'PGRST202' } })
      .mockResolvedValueOnce({ data: true, error: null });
    page();
    expect(await screen.findByRole('alert')).toHaveTextContent('atualização do servidor está pendente');
    expect(screen.queryByText('Protected content')).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Entrar novamente' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(await screen.findByText('Protected content')).toBeInTheDocument();
    expect(mocks.rpc).toHaveBeenCalledTimes(2);
  });
});
