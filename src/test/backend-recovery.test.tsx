import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, cleanup } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { publicPaymentSummary, validatePaymentOwner, type PaidSession } from '../../supabase/functions/_shared/payment-security';
const mocks = vi.hoisted(() => ({ reset: vi.fn(), resend: vi.fn(), signIn: vi.fn(), update: vi.fn(), getSession: vi.fn(), signUp: vi.fn(), user: null as { id: string } | null }));
vi.mock('@/lib/supabase', () => ({ supabase: { auth: {
  resetPasswordForEmail: mocks.reset, resend: mocks.resend, updateUser: mocks.update, getSession: mocks.getSession,
  onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
} } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ signIn: mocks.signIn, signUp: mocks.signUp, user: mocks.user }) }));
vi.mock('@/components/Logo', () => ({ Logo: () => <span>Lume</span> }));
import Login from '../pages/Login';
import Register from '../pages/Register';
import { pendingPurchase, accountReturnPath, claimPlan } from '../lib/checkout';
const paid: PaidSession = { id: 'cs_live_example', livemode: true, mode: 'payment', payment_status: 'paid', amount_total: 2990, currency: 'brl', metadata: { plan_type: 'basico' }, customer_email: 'private@example.com' };
beforeEach(() => { vi.stubEnv('VITE_PURCHASE_CREATION_ENABLED', 'true'); vi.stubEnv('VITE_PURCHASE_CLAIM_ENABLED', 'true'); cleanup(); localStorage.clear(); window.history.replaceState({}, '', '/login'); vi.clearAllMocks(); mocks.user = null; mocks.reset.mockResolvedValue({ error: null }); mocks.resend.mockResolvedValue({ error: null }); mocks.signIn.mockResolvedValue({ error: null }); });
describe('backend payment privacy and recovery', () => {
 it('keeps checkout login visible even if an account is already authenticated', async () => {
  mocks.user = { id: 'fixture-buyer' };
  const login = '/login?session_id=ck_10000000-0000-0000-0000-000000000001&return_to=payment';
  window.history.replaceState({}, '', login);
  render(<MemoryRouter initialEntries={[login]}><Routes><Route path="/login" element={<Login />} /><Route path="/payment" element={<p>Unexpected redirect</p>} /></Routes></MemoryRouter>);
  expect(await screen.findByRole('heading', { name: 'Entrar na sua conta' })).toBeInTheDocument();
  expect(screen.queryByText('Unexpected redirect')).not.toBeInTheDocument();
 });
 it('exposes only the public payment summary', () => { expect(publicPaymentSummary(paid, 'basico')).toEqual({ success: true, planType: 'basico', amount: 29.9, currency: 'BRL' }); });
 it('still rejects a guest claim without verified matching email', () => {
  expect(() => validatePaymentOwner(paid, { id: 'a', email: 'private@example.com' })).toThrow();
  expect(() => validatePaymentOwner(paid, { id: 'a', email: 'other@example.com', email_confirmed_at: 'now' })).toThrow();
  expect(() => validatePaymentOwner(paid, { id: 'a', email: 'private@example.com', email_confirmed_at: 'now' })).not.toThrow();
 });
 it('preserves a valid purchase through confirmation and rejects arbitrary redirects', () => {
  expect(pendingPurchase('?session_id=cs_test_example')).toBe('cs_test_example');
  expect(accountReturnPath()).toBe('/login?session_id=cs_test_example');
  expect(pendingPurchase('?session_id=https://evil.example')).toBeNull();
 });
 it('treats an authenticated 202 response as pending instead of activation', async () => {
  mocks.getSession.mockResolvedValue({ data: { session: { access_token: 'synthetic-jwt' } } });
  const fetchSpy = vi.fn().mockResolvedValue({ status: 202, ok: true, json: async () => ({ success: false, status: 'payment_pending' }) });
  vi.stubGlobal('fetch', fetchSpy);
  await expect(claimPlan('buyer', '', 'cs_test_example')).resolves.toEqual({ success: false, status: 'payment_pending' });
  expect(fetchSpy).toHaveBeenCalledTimes(1);
  expect(fetchSpy.mock.calls[0][1].headers.Authorization).toBe('Bearer synthetic-jwt');
  vi.unstubAllGlobals();
 });
 it('requests recovery with purchase context and generic acknowledgement', async () => {
  render(<MemoryRouter><Login /></MemoryRouter>);
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'private@example.com' } });
  fireEvent.change(screen.getByLabelText(/Identificador/), { target: { value: 'cs_test_example' } });
  fireEvent.click(screen.getByText('Esqueci minha senha'));
  await waitFor(() => expect(mocks.reset).toHaveBeenCalledWith('private@example.com', { redirectTo: window.location.origin + '/login?session_id=cs_test_example&mode=reset' }));
  expect(await screen.findByRole('status')).toHaveTextContent('Se houver uma conta');
 });
 it('does not update passwords without a valid recovery session', async () => {
  window.history.replaceState({}, '', '/login?mode=reset'); mocks.getSession.mockResolvedValue({ data: { session: null } });
  render(<MemoryRouter><Login /></MemoryRouter>);
  fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'new-password' } });
  fireEvent.click(screen.getByText('Salvar nova senha'));
  expect(await screen.findByRole('alert')).toHaveTextContent('Link expirado'); expect(mocks.update).not.toHaveBeenCalled();
 });
 it('keeps registration awaiting confirmation and retains purchase without charging again', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ success: true, planType: 'basico', amount: 29.9, currency: 'BRL' }) }));
  mocks.signUp.mockResolvedValue({ error: null, user: { id: 'buyer' } });
  mocks.getSession.mockResolvedValue({ data: { session: null } });
  render(<MemoryRouter initialEntries={['/register?session_id=cs_test_example']}><Register /></MemoryRouter>);
  const email = await screen.findByLabelText('Email');
  expect(screen.getByText('Básico', { exact: true })).toBeInTheDocument();
  expect(email).not.toBeDisabled(); expect(email).toHaveValue('');
  fireEvent.change(email, { target: { value: 'private@example.com' } });
  fireEvent.change(screen.getByLabelText('Nome completo'), { target: { value: 'Buyer Example' } });
  fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'password' } });
  fireEvent.change(screen.getByLabelText('Confirmar senha'), { target: { value: 'password' } });
  fireEvent.click(screen.getByRole('button', { name: 'Criar conta e ativar plano' }));
  expect(await screen.findByRole('heading', { name: 'Confirme seu email' })).toBeInTheDocument();
  expect(localStorage.getItem('lume_pending_payment')).toBe('cs_test_example');
  expect(screen.getByRole('link', { name: /entrar e ativar compra/ })).toHaveAttribute('href', '/login?session_id=cs_test_example');
  expect(fetch).toHaveBeenCalledTimes(1);
  vi.unstubAllGlobals();
 });
 it('keeps an unavailable checkout on the recovery page with a login path', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, json: async () => ({ error: 'pending' }) }));
  render(<MemoryRouter initialEntries={['/register?session_id=cs_test_example']}><Register /></MemoryRouter>);
  expect(await screen.findByRole('alert')).toHaveTextContent('consultar agora');
  expect(screen.getByRole('link', { name: 'Entrar' })).toHaveAttribute('href', '/login?session_id=cs_test_example');
  expect(localStorage.getItem('lume_pending_payment')).toBe('cs_test_example');
  vi.unstubAllGlobals();
 });

 it('resends confirmation preserving the purchase callback', async () => {
  window.history.replaceState({}, '', '/login?session_id=cs_test_example');
  render(<MemoryRouter><Login /></MemoryRouter>);
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'private@example.com' } });
  fireEvent.click(screen.getByText('Reenviar confirma\u00e7\u00e3o de email'));
  await waitFor(() => expect(mocks.resend).toHaveBeenCalledWith({ type: 'signup', email: 'private@example.com', options: { emailRedirectTo: window.location.origin + '/login?session_id=cs_test_example' } }));
  expect(screen.getByRole('link', { name: 'Criar conta e recuperar compra' })).toHaveAttribute('href', '/register?session_id=cs_test_example');
 });
 it('saves the new password with an authenticated recovery session', async () => {
  window.history.replaceState({}, '', '/login?mode=reset');
  mocks.getSession.mockResolvedValue({ data: { session: { access_token: 'synthetic' } } });
  mocks.update.mockResolvedValue({ error: null });
  render(<MemoryRouter><Login /></MemoryRouter>);
  fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'new-password' } });
  fireEvent.click(screen.getByText('Salvar nova senha'));
  await waitFor(() => expect(mocks.update).toHaveBeenCalledWith({ password: 'new-password' }));
 });
 it('keeps the checkout destination when authentication navigates before signIn resolves', async () => {
  const id = 'ck_10000000-0000-0000-0000-000000000001';
  const login = '/login?session_id=' + id + '&return_to=payment';
  window.history.replaceState({}, '', login);
  mocks.signIn.mockImplementationOnce(async () => {
   window.history.replaceState({}, '', '/payment?session_id=' + id);
   return { error: null };
  });
  render(<MemoryRouter initialEntries={[login]}><Routes>
   <Route path="/login" element={<Login />} />
   <Route path="/payment" element={<p>Retomou o pagamento</p>} />
   <Route path="/dashboard" element={<p>Destino incorreto</p>} />
  </Routes></MemoryRouter>);
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'private@example.com' } });
  fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'password' } });
  fireEvent.click(screen.getByRole('button', { name: /^Entrar$/ }));
  expect(await screen.findByText('Retomou o pagamento')).toBeInTheDocument();
  expect(screen.queryByText('Destino incorreto')).not.toBeInTheDocument();
 });

});
