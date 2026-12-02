import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { useEvent } from '@/hooks/useEvent';

const { guest } = vi.hoisted(() => ({ guest: vi.fn() }));
vi.mock('@/lib/eventAccess', () => ({ getGuestEvent: guest }));
vi.mock('@/lib/supabase', () => ({ supabase: { from: vi.fn(() => { throw new Error('Unexpected database access'); }) } }));

describe('event loading isolation', () => {
    beforeEach(() => guest.mockReset());

    it('discards an older slug response after the current event loads', async () => {
        let resolveOld!: (value: unknown) => void;
        guest.mockImplementationOnce(() => new Promise(resolve => { resolveOld = resolve; }));
        guest.mockResolvedValueOnce({ event: { id: 'new', name: 'Current event' }, locked: false });
        const { result, rerender } = renderHook(({ slug }) => useEvent(slug), { initialProps: { slug: 'old' } });
        rerender({ slug: 'new' });
        await waitFor(() => expect(result.current.event?.id).toBe('new'));
        await act(async () => resolveOld({ event: { id: 'old' }, locked: true }));
        expect(result.current.event?.id).toBe('new');
        expect(result.current.loading).toBe(false);
    });

    it('clears a previous event when the next event cannot be loaded', async () => {
        guest.mockResolvedValueOnce({ event: { id: 'first' }, locked: false });
        const { result, rerender } = renderHook(({ slug }) => useEvent(slug), { initialProps: { slug: 'first' } });
        await waitFor(() => expect(result.current.event?.id).toBe('first'));
        guest.mockRejectedValueOnce(new Error('Unavailable'));
        rerender({ slug: 'missing' });
        await waitFor(() => expect(result.current.error).toBe('Unavailable'));
        expect(result.current.event).toBeNull();
        expect(result.current.loading).toBe(false);
    });
});
