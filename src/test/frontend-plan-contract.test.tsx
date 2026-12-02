import React from 'react';
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { render, screen, waitFor, cleanup, within, fireEvent } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { PricingCards } from '@/components/PricingCards';
import Plans from '@/pages/Plans';
import Dashboard from '@/pages/Dashboard';
const state = vi.hoisted(() => ({ plan: 'basico', events: [] as { id: string; name: string; is_active: boolean }[] }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user, profile: { plan: state.plan }, signOut: vi.fn(), isAdmin: false }) }));
const user = { id: 'test-user' };
const toast = vi.fn();
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast }) }));
const createPayment = vi.fn().mockResolvedValue({ error: null });
vi.mock('@/hooks/usePayment', () => ({ usePayment: () => ({ createPayment, loading: false }) }));
vi.mock('@/lib/purchaseAvailability', async importOriginal => ({
  ...await importOriginal<typeof import('@/lib/purchaseAvailability')>(),
  isPurchaseCreationEnabled: () => true,
}));
vi.mock('@/components/EventCard', () => ({ EventCard: () => <div>Evento</div> }));
vi.mock('driver.js', () => ({ driver: vi.fn() }));
vi.mock('@/lib/supabase', () => ({ supabase: {
 auth: { getSession: async () => ({ data: { session: { user } } }), getUser: async () => ({ data: { user } }) },
 from: (table: string) => ({ select: () => ({ eq: () => table === 'events' ? { order: async () => ({ data: state.events }) } : Promise.resolve({ count: 0 }) }) }),
} }));
afterEach(cleanup);
beforeEach(() => { state.plan = 'basico'; state.events = []; createPayment.mockClear(); });
const wrap = (element: React.ReactNode) => render(<MemoryRouter>{element}</MemoryRouter>);
describe('local plan contract UI', () => {
 it.each(['landing', 'plans'])('shows finite media limits and one-time prices on %s', async view => {
  const { container } = wrap(view === 'landing' ? <PricingCards onSelectPlan={() => {}} /> : <Plans />);
  for (const price of ['29,90', '49,90', '99,90']) expect(screen.getByText(price)).toBeVisible();
  if (view === 'plans') await screen.findByText('Nenhum evento encontrado');
  const standard = screen.getByRole('heading', { name: 'Standard' }).parentElement!.parentElement!;
  expect(within(standard).getAllByText(/300 fotos e 50 vídeos/).length).toBeGreaterThan(0);
  const premium = screen.getByRole('heading', { name: 'Premium' }).parentElement!.parentElement!;
  expect(within(premium).getAllByText(/9.999 fotos e 9.999 vídeos/).length).toBeGreaterThan(0);
  expect(container.textContent).not.toMatch(/vitalício|domínio|\/evento|armazenamento/i);
  expect(screen.getAllByText('Pagamento único').length).toBeGreaterThan(0);
 });
 it('routes accounts without an event to event creation and never invokes checkout', async () => {
  createPayment.mockClear();
  const fetchSpy = vi.spyOn(globalThis, 'fetch');
  render(<MemoryRouter initialEntries={['/plans']}><Routes>
    <Route path="/plans" element={<Plans />} />
    <Route path="/events/new" element={<h1>Create event route</h1>} />
  </Routes></MemoryRouter>);
  await screen.findByText('Nenhum evento encontrado');
  expect(screen.getByText('Crie um evento antes de contratar um plano.')).toBeVisible();
  expect(screen.getByRole('link', { name: 'Criar evento' })).toHaveAttribute('href', '/events/new');
  expect([...document.querySelectorAll('#plan-options button')].every(button => (button as HTMLButtonElement).disabled)).toBe(true);
  fireEvent.click(screen.getByRole('link', { name: 'Criar evento' }));
  expect(await screen.findByRole('heading', { name: 'Create event route' })).toBeVisible();
  expect(createPayment).not.toHaveBeenCalled();
  expect(fetchSpy).not.toHaveBeenCalled();
  fetchSpy.mockRestore();
 });
 it('accepts an explicit event only when it is in the signed-in user event list', async () => {
  const eventId = '11111111-1111-4111-8111-111111111111';
  state.events = [{ id: eventId, name: 'Evento fixture', is_active: true }];
  render(<MemoryRouter initialEntries={[`/plans?eventId=${eventId}`]}><Plans /></MemoryRouter>);
  const button = await screen.findByRole('button', { name: /Come/ });
  await waitFor(() => expect(button).toBeEnabled());
  fireEvent.click(button);
  await waitFor(() => expect(createPayment).toHaveBeenCalledWith({ eventId, planType: 'standard' }));
 });
 it('requires selecting an owned event when multiple events are available', async () => {
  const firstId = '11111111-1111-4111-8111-111111111111';
  const secondId = '22222222-2222-4222-8222-222222222222';
  state.events = [
    { id: firstId, name: 'Evento um', is_active: true },
    { id: secondId, name: 'Evento dois', is_active: true },
  ];
  render(<MemoryRouter initialEntries={['/plans']}><Plans /></MemoryRouter>);
  const select = await screen.findByLabelText('Evento para o plano');
  const button = screen.getByRole('button', { name: /Come/ });
  expect(button).toBeDisabled();
  fireEvent.change(select, { target: { value: secondId } });
  expect(button).toBeEnabled();
  fireEvent.click(button);
  await waitFor(() => expect(createPayment).toHaveBeenCalledWith({ eventId: secondId, planType: 'standard' }));
 }); it.each([
  ['basico', false, false], ['basico', true, true],
  ['standard', false, false], ['standard', true, true], ['premium', true, false],
 ])('uses active events for %s (active=%s)', async (plan, active, disabled) => {
  state.plan = plan as string;
  state.events = [{ id: 'one', name: 'Evento um', is_active: active as boolean }, { id: 'two', name: 'Evento dois', is_active: false }];
  wrap(<Dashboard />);
  const button = await screen.findByRole('button', { name: 'Novo Evento' });
  await waitFor(() => expect(button).toHaveProperty('disabled', disabled));
 });
});
