import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import CameraWithLayout from '@/components/CameraWithLayout';
import type { ComponentProps } from 'react';
import type Camera from '@/components/Camera';

const mocks = vi.hoisted(() => ({ layout: vi.fn(), upload: vi.fn() }));
vi.mock('@/components/PhotoLayoutUtils', () => ({
    createPhotoLayout: mocks.layout, uploadPhotoToSupabase: mocks.upload,
}));
vi.mock('@/components/Camera', () => ({
    default: (props: ComponentProps<typeof Camera>) => <>
        <p>{JSON.stringify({ eventId: props.eventId, eventName: props.eventName,
            coupleName1: props.coupleName1, coupleName2: props.coupleName2,
            eventDate: props.eventDate, maxPhotos: props.maxPhotos,
            moderationEnabled: props.moderationEnabled })}</p>
        <button onClick={() => props.onCapture({ type: 'photo', data: 'blob:completed-layout', timestamp: 123 })}>Confirm photo</button>
        <button onClick={() => props.onCapture({ type: 'video', data: 'blob:completed-video', timestamp: 456 })}>Confirm video</button>
        <button onClick={props.onClose}>Close camera</button>
    </>,
}));
afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe('completed camera captures', () => {
    it('forwards the first completed photo without a second layout or upload', () => {
        const onCapture = vi.fn();
        const onClose = vi.fn();
        render(<CameraWithLayout onCapture={onCapture} onClose={onClose} eventId="event-1" />);
        fireEvent.click(screen.getByText('Confirm photo'));
        expect(onCapture).toHaveBeenCalledExactlyOnceWith({ type: 'photo', data: 'blob:completed-layout', timestamp: 123 });
        expect(mocks.layout).not.toHaveBeenCalled();
        expect(mocks.upload).not.toHaveBeenCalled();
        expect(onClose).not.toHaveBeenCalled();
    });
    it('does not aggregate three completed photos into an additional upload', () => {
        const onCapture = vi.fn();
        render(<CameraWithLayout onCapture={onCapture} onClose={vi.fn()} eventId="event-1" />);
        for (let index = 0; index < 3; index++) fireEvent.click(screen.getByText('Confirm photo'));
        expect(onCapture).toHaveBeenCalledTimes(3);
        expect(mocks.layout).not.toHaveBeenCalled();
        expect(mocks.upload).not.toHaveBeenCalled();
    });
    it('forwards video results and explicit close independently', () => {
        const onCapture = vi.fn();
        const onClose = vi.fn();
        render(<CameraWithLayout onCapture={onCapture} onClose={onClose} />);
        fireEvent.click(screen.getByText('Confirm video'));
        expect(onCapture).toHaveBeenCalledExactlyOnceWith({ type: 'video', data: 'blob:completed-video', timestamp: 456 });
        fireEvent.click(screen.getByText('Close camera'));
        expect(onClose).toHaveBeenCalledTimes(1);
    });
    it('preserves event identity, limits, moderation and layout details', () => {
        const details = { eventId: 'event-1', eventName: 'Party', coupleName1: 'Ana',
            coupleName2: 'Bia', eventDate: '18/11/2026', maxPhotos: 30, moderationEnabled: true };
        render(<CameraWithLayout {...details} onCapture={vi.fn()} onClose={vi.fn()} />);
        expect(screen.getByText(JSON.stringify(details))).toBeInTheDocument();
    });
});
