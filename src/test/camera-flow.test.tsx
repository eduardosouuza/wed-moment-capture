import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useCamera } from '@/hooks/useCamera';
import { CameraConfirmationModal } from '@/components/camera/CameraConfirmationModal';
import CameraWithLayout from '@/components/CameraWithLayout';
import { validateMedia } from '../../supabase/functions/_shared/media-security';

const mocks = vi.hoisted(() => ({ upload: vi.fn(), from: vi.fn() }));
vi.mock('@/lib/eventAccess', () => ({ uploadEventMedia: mocks.upload }));
vi.mock('@/lib/supabase', () => ({ supabase: { from: mocks.from } }));

let camera: ReturnType<typeof useCamera>;
let getUserMedia: ReturnType<typeof vi.fn>;
let stopTrack: ReturnType<typeof vi.fn>;

function CameraHarness({ onCapture, maxPhotos }: { onCapture: Parameters<typeof useCamera>[0]['onCapture']; maxPhotos?: number }) {
    camera = useCamera({ eventId: 'isolated-event', coupleName1: 'Ana', coupleName2: 'Bia',
        eventDate: '18/11/2026', onCapture, onClose: vi.fn(), maxPhotos });
    return <>
        <video ref={camera.videoRef} />
        <canvas ref={camera.canvasRef} />
        <p role="status">{camera.status}</p>
        {camera.error && <p role="alert">{camera.error}</p>}
        {camera.showConfirmation && <CameraConfirmationModal finalImageData={camera.finalImageData}
            onConfirm={() => { void camera.confirmSave(); }} onCancel={camera.cancelSave}
            pending={camera.isSaving} error={camera.saveError} />}
    </>;
}

beforeEach(() => {
    vi.useFakeTimers();
    mocks.upload.mockResolvedValue({ mediaId: 'saved' });
    stopTrack = vi.fn();
    getUserMedia = vi.fn().mockResolvedValue({ getTracks: () => [{ stop: stopTrack }] });
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia } });
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
    const context = { drawImage: vi.fn(), fillRect: vi.fn(), fillText: vi.fn() };
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/png;base64,cHJldmlldw==');
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(callback => callback(new Blob(['jpeg-fixture'], { type: 'image/jpeg' })));
    vi.stubGlobal('Image', class {
        width = 300;
        height = 300;
        onload: (() => void) | null = null;
        onerror: (() => void) | null = null;
        set src(_value: string) { Promise.resolve().then(() => this.onload?.()); }
    });
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, writable: true, value: vi.fn(() => 'blob:saved') });
    // Every accidental network attempt fails; no fixture can reach real services.
    vi.stubGlobal('fetch', vi.fn(() => { throw new Error('Network forbidden in camera tests'); }));
});

afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.resetAllMocks();
});

async function preparePhoto(onCapture = vi.fn(), maxPhotos?: number) {
    await act(async () => { render(<CameraHarness onCapture={onCapture} maxPhotos={maxPhotos} />); });
    let capture: Promise<void>;
    await act(async () => {
        capture = camera.takePhoto();
        await vi.advanceTimersByTimeAsync(8000);
        await capture;
    });
    expect(screen.getByRole('img', { name: 'Layout final das fotos' })).toBeInTheDocument();
    return onCapture;
}

describe('camera confirmation and recovery without services', () => {
    it('completes the real wrapper, camera and modal flow after one confirmation', async () => {
        const onCapture = vi.fn();
        const onClose = vi.fn();
        let view: ReturnType<typeof render>;
        await act(async () => {
            view = render(<CameraWithLayout eventId="isolated-event" onCapture={onCapture} onClose={onClose} />);
        });
        fireEvent.loadedMetadata(view!.container.querySelector('video')!);
        fireEvent.click(screen.getByRole('button', { name: 'Capturar sequência de fotos' }));
        await act(async () => { await vi.advanceTimersByTimeAsync(8000); });
        expect(screen.getByRole('dialog', { name: 'Confirmar Fotos' })).toBeInTheDocument();
        expect(mocks.upload).not.toHaveBeenCalled();
        await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Salvar na Galeria' })); });
        expect(mocks.upload).toHaveBeenCalledTimes(1);
        expect(onCapture).toHaveBeenCalledTimes(1);
        expect(onClose).not.toHaveBeenCalled();
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('saves one JPEG and calls the parent once for a composed photo', async () => {
        const onCapture = await preparePhoto();
        await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Salvar na Galeria' })); });
        expect(mocks.upload).toHaveBeenCalledTimes(1);
        expect(mocks.upload.mock.calls[0][0]).toBe('isolated-event');
        expect(mocks.upload.mock.calls[0][1].type).toBe('image/jpeg');
        expect(onCapture).toHaveBeenCalledExactlyOnceWith({ type: 'photo', data: 'blob:saved', timestamp: expect.any(Number) });
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
        await act(async () => { await camera.confirmSave(); });
        expect(mocks.upload).toHaveBeenCalledTimes(1);
    });

    it('preserves the preview after failure and retries without recapture', async () => {
        mocks.upload.mockRejectedValueOnce(new Error('storage offline'));
        const onCapture = await preparePhoto();
        const preview = camera.finalImageData;
        await act(async () => { await camera.confirmSave(); });
        expect(screen.getByRole('alert')).toHaveTextContent('storage offline');
        expect(camera.finalImageData).toBe(preview);
        expect(screen.getByRole('img', { name: 'Layout final das fotos' })).toBeInTheDocument();
        expect(onCapture).not.toHaveBeenCalled();
        expect(screen.getByRole('button', { name: 'Salvar na Galeria' })).toBeEnabled();
        await act(async () => { await camera.confirmSave(); });
        expect(mocks.upload).toHaveBeenCalledTimes(2);
        expect(onCapture).toHaveBeenCalledTimes(1);
        expect(camera.finalImageData).toBe('');
    });

    it('guards two synchronous saves and prevents cancelling a pending upload', async () => {
        let finish: (value: { mediaId: string }) => void = () => {};
        mocks.upload.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
        const onCapture = await preparePhoto();
        let first: Promise<void>;
        await act(async () => { first = camera.confirmSave(); void camera.confirmSave(); });
        expect(mocks.upload).toHaveBeenCalledTimes(1);
        expect(screen.getByRole('button', { name: 'Salvando...' })).toBeDisabled();
        expect(screen.getByRole('button', { name: 'Cancelar' })).toBeDisabled();
        act(() => camera.cancelSave());
        expect(camera.finalImageData).not.toBe('');
        await act(async () => { finish({ mediaId: 'saved' }); await first; });
        expect(onCapture).toHaveBeenCalledTimes(1);
    });

    it('cancels a preview without uploading', async () => {
        const onCapture = await preparePhoto();
        fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
        expect(camera.finalImageData).toBe('');
        expect(mocks.upload).not.toHaveBeenCalled();
        expect(onCapture).not.toHaveBeenCalled();
    });

    it('counts only photos and keeps a limit error recoverable', async () => {
        const query = { select: vi.fn().mockReturnThis(), eq: vi.fn() };
        query.eq.mockReturnValueOnce(query).mockResolvedValueOnce({ count: 30 });
        mocks.from.mockReturnValue(query);
        const onCapture = await preparePhoto(vi.fn(), 30);
        await act(async () => { await camera.confirmSave(); });
        expect(query.eq).toHaveBeenCalledWith('media_type', 'photo');
        expect(screen.getByRole('alert')).toHaveTextContent('Limite de 30 fotos');
        expect(camera.finalImageData).not.toBe('');
        expect(mocks.upload).not.toHaveBeenCalled();
        expect(onCapture).not.toHaveBeenCalled();
    });

    it('clears the old camera error after permission succeeds and releases tracks', async () => {
        getUserMedia.mockRejectedValueOnce(new Error('permission denied'));
        const view = render(<CameraHarness onCapture={vi.fn()} />);
        await act(async () => {});
        expect(screen.getByRole('alert')).toHaveTextContent('permission denied');
        await act(async () => { await camera.startCamera(); });
        expect(camera.error).toBe('');
        fireEvent.loadedMetadata(view.container.querySelector('video')!);
        expect(camera.status).toBe('Câmera pronta!');
        view.unmount();
        expect(stopTrack).toHaveBeenCalledTimes(1);
    });

    it('stops a permission stream that resolves after unmount without attaching it', async () => {
        let resolveStream!: (stream: MediaStream) => void;
        getUserMedia.mockReturnValueOnce(new Promise<MediaStream>(resolve => { resolveStream = resolve; }));
        const onCapture = vi.fn();
        const view = render(<CameraHarness onCapture={onCapture} />);
        const video = view.container.querySelector('video')!;
        view.unmount();
        await act(async () => {
            resolveStream({ getTracks: () => [{ stop: stopTrack }] } as unknown as MediaStream);
        });
        expect(stopTrack).toHaveBeenCalledTimes(1);
        expect(video.srcObject).toBeFalsy();
        expect(mocks.upload).not.toHaveBeenCalled();
        expect(onCapture).not.toHaveBeenCalled();
    });

    it('stops recording on unmount and discards even a previously queued stop handler', async () => {
        const recorders: CleanupRecorder[] = [];
        const stop = vi.fn();
        class CleanupRecorder {
            state = 'inactive';
            mimeType = 'video/webm';
            ondataavailable: ((event: { data: Blob }) => void) | null = null;
            onstop: (() => Promise<void>) | null = null;
            constructor() { recorders.push(this); }
            start() { this.state = 'recording'; }
            stop() {
                stop();
                this.state = 'inactive';
                void this.onstop?.();
            }
        }
        vi.stubGlobal('MediaRecorder', CleanupRecorder);
        const onCapture = vi.fn();
        let view!: ReturnType<typeof render>;
        await act(async () => { view = render(<CameraHarness onCapture={onCapture} />); });
        await act(async () => { await camera.startRecording(); });
        recorders[0].ondataavailable?.({ data: new Blob(['recording'], { type: 'video/webm' }) });
        const queuedStop = recorders[0].onstop!;
        view.unmount();
        expect(stop).toHaveBeenCalledTimes(1);
        expect(stopTrack).toHaveBeenCalledTimes(1);
        expect(recorders[0].onstop).toBeNull();
        expect(recorders[0].ondataavailable).toBeNull();
        await act(async () => { await queuedStop(); });
        expect(mocks.upload).not.toHaveBeenCalled();
        expect(onCapture).not.toHaveBeenCalled();
    });
    it.each(['resolve', 'reject'])('discards a pending video upload %s after unmount', async outcome => {
        const recorders: PendingRecorder[] = [];
        class PendingRecorder {
            state = 'inactive';
            mimeType = 'video/webm;codecs=vp9,opus';
            ondataavailable: ((event: { data: Blob }) => void) | null = null;
            onstop: (() => Promise<void>) | null = null;
            constructor() { recorders.push(this); }
            start() { this.state = 'recording'; }
            stop() { this.state = 'inactive'; }
        }
        let resolveUpload!: (value: { mediaId: string }) => void;
        let rejectUpload!: (reason: Error) => void;
        mocks.upload.mockReturnValueOnce(new Promise((resolve, reject) => {
            resolveUpload = resolve; rejectUpload = reject;
        }));
        vi.stubGlobal('MediaRecorder', PendingRecorder);
        const onCapture = vi.fn();
        let view!: ReturnType<typeof render>;
        await act(async () => { view = render(<CameraHarness onCapture={onCapture} />); });
        await act(async () => { await camera.startRecording(); });
        recorders[0].ondataavailable?.({ data: new Blob(['recording'], { type: 'video/webm' }) });
        let stopped!: Promise<void>;
        act(() => { stopped = recorders[0].onstop!(); });
        expect(mocks.upload).toHaveBeenCalledTimes(1);
        view.unmount();
        await act(async () => {
            if (outcome === 'resolve') resolveUpload({ mediaId: 'saved' });
            else rejectUpload(new Error('late upload failure'));
            await stopped;
        });
        expect(onCapture).not.toHaveBeenCalled();
        expect(camera.error).toBe('');
        expect(URL.createObjectURL).not.toHaveBeenCalled();
    });
    it.each([['video/webm;codecs=vp9,opus', 'video/webm'], ['video/mp4', 'video/mp4']])('preserves recorder MIME %s as %s and validates the server contract', async (recordedMime, expectedMime) => {
        const recorders: FakeRecorder[] = [];
        class FakeRecorder {
            mimeType = recordedMime;
            ondataavailable?: (event: { data: Blob }) => void;
            onstop?: () => Promise<void>;
            constructor(_stream: MediaStream, options?: MediaRecorderOptions) {
                if (options && recordedMime === 'video/mp4') throw new Error('WebM unsupported');
                recorders.push(this);
            }
            start() {}
            stop() {}
        }
        vi.stubGlobal('MediaRecorder', FakeRecorder);
        const onCapture = vi.fn();
        await act(async () => { render(<CameraHarness onCapture={onCapture} />); });
        await act(async () => { await camera.startRecording(); });
        recorders[0].ondataavailable?.({ data: new Blob(['mp4-fixture'], { type: 'video/mp4' }) });
        await act(async () => { await recorders[0].onstop?.(); });
        expect(mocks.upload).toHaveBeenCalledTimes(1);
        expect(mocks.upload.mock.calls[0][1].type).toBe(expectedMime);
        const signature = new Uint8Array([0x1a, 0x45, 0xdf, 0xa3]);
        if (expectedMime === 'video/webm') {
            expect(validateMedia(signature, recordedMime)).toBe('video');
        } else {
            expect(() => validateMedia(signature, expectedMime)).toThrow();
        }
        expect(onCapture).toHaveBeenCalledTimes(1);
    });
});
