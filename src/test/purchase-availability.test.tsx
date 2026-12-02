import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { EmailCaptureModal } from '@/components/EmailCaptureModal';

afterEach(() => { cleanup(); vi.unstubAllEnvs(); });

it('shows a clear paused state and blocks guest checkout submission when creation is disabled', async () => {
  vi.stubEnv('VITE_PURCHASE_CREATION_ENABLED', 'false');
  vi.resetModules();
  const { EmailCaptureModal: PausedModal } = await import('@/components/EmailCaptureModal');
  const submit = vi.fn();
  render(<PausedModal open onClose={() => {}} onSubmit={submit} planName="Básico" price={29.9} />);

  expect(screen.getByRole('status')).toHaveTextContent('temporariamente indisponível');
  const submitButton = screen.getByRole('button', { name: 'Ir para Pagamento' });
  expect(submitButton).toBeDisabled();
  fireEvent.submit(submitButton.closest('form')!);
  expect(submit).not.toHaveBeenCalled();
});

it('keeps purchase paused unless both backend paths are explicitly enabled', () => {
  render(<EmailCaptureModal open onClose={() => {}} onSubmit={vi.fn()} planName="Básico" price={29.9} />);
  expect(screen.getByRole('button', { name: 'Ir para Pagamento' })).toBeDisabled();
  expect(screen.getByRole('status')).toHaveTextContent(/temporariamente indisponível/i);
});

it('allows purchase only when both backend paths are explicitly enabled', async () => {
  vi.stubEnv('VITE_PURCHASE_CREATION_ENABLED', 'true');
  vi.stubEnv('VITE_PURCHASE_CLAIM_ENABLED', 'true');
  vi.resetModules();
  const { EmailCaptureModal: EnabledModal } = await import('@/components/EmailCaptureModal');
  render(<EnabledModal open onClose={() => {}} onSubmit={vi.fn()} planName="Básico" price={29.9} />);
  expect(screen.getByRole('button', { name: 'Ir para Pagamento' })).toBeEnabled();
  expect(screen.queryByText(/temporariamente indisponível/i)).not.toBeInTheDocument();
});

it('does not call checkout or claim endpoints while their backend paths are paused', async () => {
  vi.stubEnv('VITE_PURCHASE_CREATION_ENABLED', 'false');
  vi.stubEnv('VITE_PURCHASE_CLAIM_ENABLED', 'false');
  vi.resetModules();
  const fetchSpy = vi.fn();
  vi.stubGlobal('fetch', fetchSpy);
  const { createGuestCheckout, claimPlan } = await import('@/lib/checkout');

  await expect(createGuestCheckout('basico', 'guest@example.test')).rejects.toThrow('temporariamente indisponível');
  await expect(claimPlan('user-id', 'basico', 'cs_test_example')).rejects.toThrow('temporariamente indisponível');
  expect(fetchSpy).not.toHaveBeenCalled();
});

it('reopens checkout with a fixture response when both paths are opted in', async () => {
  vi.stubEnv('VITE_PURCHASE_CREATION_ENABLED', 'true');
  vi.stubEnv('VITE_PURCHASE_CLAIM_ENABLED', 'true');
  vi.resetModules();
  const fetchSpy = vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({ checkoutUrl: 'https://checkout.fixture.invalid/session', sessionId: 'cs_test_fixture' }),
  });
  vi.stubGlobal('fetch', fetchSpy);
  const { createGuestCheckout } = await import('@/lib/checkout');

  await expect(createGuestCheckout('basico', 'guest@example.test')).resolves.toEqual({
    checkoutUrl: 'https://checkout.fixture.invalid/session',
    sessionId: 'cs_test_fixture',
  });
  expect(fetchSpy).toHaveBeenCalledTimes(1);
  expect(fetchSpy.mock.calls[0][0]).toContain('/functions/v1/create-cakto-checkout');
});
