import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { EmailCaptureModal } from '@/components/EmailCaptureModal';
import Gallery from '@/components/Gallery';
import { Navbar } from '@/components/landing/Navbar';
import { listEventMedia } from '@/lib/eventAccess';

vi.mock('@/lib/eventAccess', () => ({ listEventMedia: vi.fn() }));
vi.mock('@/components/Slideshow', () => ({ default: (): React.ReactNode => null }));
vi.mock('@/lib/purchaseAvailability', () => ({ isPurchaseCreationEnabled: () => true, isPurchaseClaimEnabled: () => true, purchaseUnavailableMessage: 'paused', purchaseClaimUnavailableMessage: 'paused' }));
const list = vi.mocked(listEventMedia);
let intersect: IntersectionObserverCallback;
const items = (start: number, count: number) => Array.from({ length: count }, (_, i) => ({
  id: String(start + i), media_type: 'photo' as const, url: `https://example.test/${start + i}.jpg`, uploaded_at: '2026-01-01T12:00:00Z',
}));

beforeEach(() => {
  list.mockReset();
  vi.stubGlobal('IntersectionObserver', class {
    constructor(callback: IntersectionObserverCallback) { intersect = callback; }
    observe() {} disconnect() {} unobserve() {}
  });
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
});
afterEach(() => { vi.restoreAllMocks(); cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('frontend recovery', () => {
  it('restores checkout controls after failure and retries with the same email', async () => {
    const submit = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(undefined);
    render(<EmailCaptureModal open onClose={() => {}} onSubmit={submit} planName="Teste" price={10} />);
    fireEvent.change(screen.getByLabelText('Seu email'), { target: { value: 'guest@example.test' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ir para Pagamento' }));
    expect(await screen.findByRole('alert')).toBeVisible();
    expect(screen.getByLabelText('Seu email')).toHaveValue('guest@example.test');
    expect(screen.getByRole('button', { name: 'Ir para Pagamento' })).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'Ir para Pagamento' }));
    await waitFor(() => expect(submit).toHaveBeenCalledTimes(2));
    expect(submit).toHaveBeenLastCalledWith('guest@example.test');
  });

  it('keeps loaded pages and order on refresh, and retains cards after a failed next page', async () => {
    let refresh: () => void = () => {};
    vi.spyOn(window, 'setInterval').mockImplementation((callback, delay) => { if (delay === 60000) refresh = callback as () => void; return 123 as unknown as ReturnType<typeof window.setInterval>; });
    list.mockResolvedValueOnce(items(0, 20)).mockResolvedValueOnce(items(20, 20));
    render(<Gallery eventId="a" />);
    await waitFor(() => expect(screen.getAllByRole('img')).toHaveLength(20));
    act(() => intersect([{ isIntersecting: true }] as IntersectionObserverEntry[], {} as IntersectionObserver));
    await waitFor(() => expect(screen.getAllByRole('img')).toHaveLength(40));
    list.mockResolvedValueOnce(items(0, 20)).mockResolvedValueOnce(items(20, 20));
    await act(async () => { refresh(); });
    expect(screen.getAllByRole('img')).toHaveLength(40);
    expect(list).toHaveBeenCalledTimes(4);
    expect(screen.getAllByRole('img')[20]).toHaveAttribute('src', 'https://example.test/20.jpg');
    list.mockRejectedValueOnce(new Error('offline'));
    act(() => intersect([{ isIntersecting: true }] as IntersectionObserverEntry[], {} as IntersectionObserver));
    expect(await screen.findByRole('alert')).toHaveTextContent('offline');
    expect(screen.getAllByRole('img')).toHaveLength(40);
  });

  it('discards an older event response', async () => {
    let resolveOld: (value: ReturnType<typeof items>) => void = () => {};
    list.mockImplementationOnce(() => new Promise(resolve => { resolveOld = resolve; }));
    const view = render(<Gallery eventId="a" />);
    list.mockResolvedValueOnce(items(50, 1));
    view.rerender(<Gallery eventId="b" />);
    await screen.findByRole('img');
    await act(async () => { resolveOld(items(0, 20)); });
    expect(screen.getAllByRole('img')).toHaveLength(1);
    expect(screen.getByRole('img')).toHaveAttribute('src', 'https://example.test/50.jpg');
  });

  it('renews every loaded card without moving it when new photos arrive', async () => {
    let refresh: () => void = () => {};
    vi.spyOn(window, 'setInterval').mockImplementation((callback, delay) => {
      if (delay === 60000) refresh = callback as () => void;
      return 123 as unknown as ReturnType<typeof window.setInterval>;
    });
    list.mockResolvedValueOnce(items(0, 20)).mockResolvedValueOnce(items(20, 20));
    render(<Gallery eventId="a" />);
    await waitFor(() => expect(screen.getAllByRole('img')).toHaveLength(20));
    act(() => intersect([{ isIntersecting: true }] as IntersectionObserverEntry[], {} as IntersectionObserver));
    await waitFor(() => expect(screen.getAllByRole('img')).toHaveLength(40));
    list.mockResolvedValueOnce(items(-1, 20)).mockResolvedValueOnce(items(19, 20)).mockResolvedValueOnce(items(39, 1));
    await act(async () => { refresh(); });
    const photos = screen.getAllByRole('img');
    expect(photos).toHaveLength(41);
    expect(photos[0]).toHaveAttribute('src', 'https://example.test/0.jpg');
    expect(photos[39]).toHaveAttribute('src', 'https://example.test/39.jpg');
    expect(photos[40]).toHaveAttribute('src', 'https://example.test/-1.jpg');
  });

  it('opens a named modal and closes with Escape, restoring focus', async () => {
    list.mockResolvedValue(items(0, 1));
    render(<Gallery eventId="a" />);
    const trigger = await screen.findByRole('button', { name: /Abrir foto/ });
    trigger.focus();
    fireEvent.click(trigger);
    expect(screen.getByRole('dialog', { name: 'Momento capturado' })).toBeVisible();
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it('removes closed mobile navigation from the accessibility tree and closes on Escape', () => {
    render(<MemoryRouter><Navbar /></MemoryRouter>);
    const trigger = screen.getByRole('button', { name: 'Abrir menu' });
    const menu = document.getElementById('landing-mobile-menu')!;
    expect(menu).not.toBeVisible();
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(menu).toBeVisible();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(menu).not.toBeVisible();
    expect(trigger).toHaveFocus();
  });
});
