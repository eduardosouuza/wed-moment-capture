import { uploadEventMedia } from '@/lib/eventAccess';
import { trackProductEvent } from '@/lib/productAnalytics';
import { useRef, useEffect, useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase';

interface UseCameraProps {
    eventId?: string;
    coupleName1: string;
    coupleName2: string;
    eventDate: string;
    eventName?: string;
    maxPhotos?: number;
    moderationEnabled?: boolean;
    onCapture: (mediaData: { type: 'photo' | 'video'; data: string; timestamp: number }) => void;
    onClose: () => void;
}

export function useCamera({
    eventId,
    coupleName1,
    coupleName2,
    eventDate,
    eventName,
    maxPhotos,
    moderationEnabled = false,
    onCapture,
    onClose,
}: UseCameraProps) {
    const videoRef = useRef<HTMLVideoElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const streamRef = useRef<MediaStream | null>(null);
    const savingRef = useRef(false);
    const cameraGeneration = useRef(0);
    const activeRef = useRef(false);

    const [error, setError] = useState('');
    const [status, setStatus] = useState('Iniciando...');
    const [mode, setMode] = useState<'photo' | 'video'>('photo');
    const [isRecording, setIsRecording] = useState(false);
    const [recordingTime, setRecordingTime] = useState(0);
    const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
    const [isCapturing, setIsCapturing] = useState(false);
    const [captureCount, setCaptureCount] = useState(0);
    const [countdown, setCountdown] = useState(0);
    const [showConfirmation, setShowConfirmation] = useState(false);
    const [finalImageData, setFinalImageData] = useState('');
    const [isSaving, setIsSaving] = useState(false);
    const [saveError, setSaveError] = useState('');

    const stopRecording = useCallback(() => {
        if (mediaRecorderRef.current && isRecording) {
            mediaRecorderRef.current.stop();
            setIsRecording(false);
        }
    }, [isRecording]);

    const compressImage = useCallback(async (dataUrl: string, quality: number = 0.8): Promise<Blob> => {
        return new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => {
                const canvas = document.createElement('canvas');
                canvas.width = img.width;
                canvas.height = img.height;
                const ctx = canvas.getContext('2d');
                if (!ctx) return reject(new Error('Canvas context unavailable'));
                ctx.drawImage(img, 0, 0);
                canvas.toBlob(
                    (blob) => blob ? resolve(blob) : reject(new Error('Compression failed')),
                    'image/jpeg',
                    quality
                );
            };
            img.onerror = reject;
            img.src = dataUrl;
        });
    }, []);

    useEffect(() => {
        let interval: ReturnType<typeof setInterval>;
        if (isRecording) {
            interval = setInterval(() => {
                setRecordingTime(prev => {
                    if (prev >= 15) {
                        stopRecording();
                        return 15;
                    }
                    return prev + 1;
                });
            }, 1000);
        } else {
            setRecordingTime(0);
        }
        return () => clearInterval(interval);
    }, [isRecording, stopRecording]);

    const startCamera = useCallback(async () => {
        const generation = ++cameraGeneration.current;
        setError('');
        try {
            setStatus('Verificando se a câmera está disponível...');

            if (streamRef.current) {
                streamRef.current.getTracks().forEach(track => track.stop());
                streamRef.current = null;
            }

            if (!navigator.mediaDevices) {
                throw new Error('navigator.mediaDevices não disponível');
            }

            setStatus('Solicitando permissão da câmera...');

            let stream: MediaStream;
            try {
                stream = await navigator.mediaDevices.getUserMedia({
                    video: { facingMode },
                    audio: mode === 'video',
                });
            } catch (err: unknown) {
                if (err instanceof Error && err.name === 'NotReadableError') {
                    await new Promise(resolve => setTimeout(resolve, 1000));
                    if (!activeRef.current || generation !== cameraGeneration.current) return;
                    stream = await navigator.mediaDevices.getUserMedia({
                        video: { facingMode },
                        audio: mode === 'video',
                    });
                } else {
                    throw err;
                }
            }

            if (!activeRef.current || generation !== cameraGeneration.current) {
                stream.getTracks().forEach(track => track.stop());
                return;
            }
            streamRef.current = stream;
            trackProductEvent('camera_opened', { mode, facing_mode: facingMode });
            setStatus('Câmera obtida, inicializando vídeo...');

            if (videoRef.current) {
                videoRef.current.srcObject = stream;
                videoRef.current.onloadedmetadata = () => {
                    setStatus('Câmera pronta!');
                    videoRef.current?.play().catch(err => {
                        const msg = err instanceof Error ? err.message : 'Erro desconhecido';
                        setError('Erro ao reproduzir vídeo: ' + msg);
                    });
                };
            }
        } catch (err: unknown) {
            if (!activeRef.current || generation !== cameraGeneration.current) return;
            const msg = err instanceof Error ? err.message : 'Erro desconhecido';
            setError(`Erro: ${msg}`);
            setStatus('Erro ao acessar câmera');
        }
    }, [facingMode, mode]);

    useEffect(() => {
        activeRef.current = true;
        void startCamera();
        return () => {
            activeRef.current = false;
            cameraGeneration.current++;
            const recorder = mediaRecorderRef.current;
            if (recorder) {
                recorder.onstop = null;
                recorder.ondataavailable = null;
                if (recorder.state !== 'inactive') recorder.stop();
                mediaRecorderRef.current = null;
            }
            if (streamRef.current) {
                streamRef.current.getTracks().forEach(track => track.stop());
            }
        };
    }, [startCamera]);

    const takePhoto = async () => {
        if (!videoRef.current || !canvasRef.current) return;

        const video = videoRef.current;
        const ctx = canvasRef.current.getContext('2d');
        if (!ctx) return;

        setIsCapturing(true);

        for (let i = 5; i > 0; i--) {
            setCountdown(i);
            setStatus(`Prepare-se... ${i}`);
            await new Promise(resolve => setTimeout(resolve, 1000));
        }

        setCountdown(0);
        setStatus('Capturando 3 fotos...');

        const photos: string[] = [];

        for (let i = 0; i < 3; i++) {
            setCaptureCount(i + 1);
            setStatus(`Foto ${i + 1}/3...`);

            if (videoRef.current) {
                videoRef.current.style.filter = 'brightness(1.5)';
                setTimeout(() => {
                    if (videoRef.current) videoRef.current.style.filter = 'brightness(1)';
                }, 100);
            }

            const tempCanvas = document.createElement('canvas');
            const tempCtx = tempCanvas.getContext('2d');
            if (!tempCtx) continue;

            const photoSize = 300;
            tempCanvas.width = photoSize;
            tempCanvas.height = photoSize;

            const videoAspect = video.videoWidth / video.videoHeight;
            let sourceX = 0, sourceY = 0, sourceWidth = video.videoWidth, sourceHeight = video.videoHeight;

            if (videoAspect > 1) {
                sourceWidth = video.videoHeight;
                sourceX = (video.videoWidth - sourceWidth) / 2;
            } else {
                sourceHeight = video.videoWidth;
                sourceY = (video.videoHeight - sourceHeight) / 2;
            }

            tempCtx.drawImage(video, sourceX, sourceY, sourceWidth, sourceHeight, 0, 0, photoSize, photoSize);
            photos.push(tempCanvas.toDataURL('image/png'));

            if (i < 2) await new Promise(resolve => setTimeout(resolve, 1000));
        }

        const finalCanvas = canvasRef.current;
        const finalWidth = 400;
        const finalHeight = 1250;

        finalCanvas.width = finalWidth;
        finalCanvas.height = finalHeight;

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, finalWidth, finalHeight);
        ctx.fillStyle = '#f5f5f5';
        ctx.fillRect(10, 10, finalWidth - 20, finalHeight - 20);

        const loadImage = (src: string): Promise<HTMLImageElement> =>
            new Promise((resolve, reject) => {
                const img = new Image();
                img.onload = () => resolve(img);
                img.onerror = reject;
                img.src = src;
            });

        const photoWidth = 300;
        const photoHeight = 300;
        const photoX = (finalWidth - photoWidth) / 2;
        const photoSpacing = 20;
        const startY = 40;

        try {
            setStatus('Criando layout...');
            const images = await Promise.all(photos.map(loadImage));

            for (let i = 0; i < 3; i++) {
                const photoY = startY + i * (photoHeight + photoSpacing);
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(photoX - 10, photoY - 10, photoWidth + 20, photoHeight + 20);
                ctx.drawImage(images[i], photoX, photoY, photoWidth, photoHeight);
            }

            const textAreaStart = startY + (3 * photoHeight) + (2 * photoSpacing) + 20;
            const textAreaHeight = finalHeight - textAreaStart - 20;
            const textCenterY = textAreaStart + (textAreaHeight / 2);

            ctx.fillStyle = '#333333';
            ctx.font = 'bold 20px sans-serif';
            ctx.textAlign = 'center';
            
            // Lógica de exibição de nomes
            let displayText = '';
            if (coupleName1 && coupleName2) {
                displayText = `${coupleName1} & ${coupleName2}`;
            } else {
                displayText = coupleName1 || coupleName2 || eventName || '';
            }
            
            ctx.fillText(displayText, finalWidth / 2, textCenterY - 15);
            ctx.font = '16px sans-serif';
            ctx.fillText(eventDate, finalWidth / 2, textCenterY + 10);
            ctx.font = '24px serif';
            ctx.fillText('♥', finalWidth / 2, textCenterY + 40);

            setFinalImageData(finalCanvas.toDataURL('image/png'));
            setShowConfirmation(true);
            setStatus('Câmera pronta!');
        } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : 'Erro desconhecido';
            console.error('Erro ao criar layout:', msg);
            setStatus('Erro ao criar layout');
            setTimeout(() => setStatus('Câmera pronta!'), 2000);
        } finally {
            setIsCapturing(false);
            setCaptureCount(0);
            setCountdown(0);
        }
    };

    const startRecording = async () => {
        if (!streamRef.current) return;

        try {
            if (typeof MediaRecorder === 'undefined') {
                throw new Error('Gravação de vídeo indisponível neste navegador. Use o modo foto.');
            }
            const candidates = [
                'video/webm;codecs=vp9,opus',
                'video/webm;codecs=vp8,opus',
                'video/webm',
                'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
                'video/mp4',
            ];
            let mediaRecorder: MediaRecorder | undefined;
            for (const mimeType of candidates) {
                if (typeof MediaRecorder.isTypeSupported === 'function' && !MediaRecorder.isTypeSupported(mimeType)) continue;
                try {
                    mediaRecorder = new MediaRecorder(streamRef.current, { mimeType, videoBitsPerSecond: 2500000 });
                    break;
                } catch { /* Try the next supported container without relabeling it. */ }
            }
            if (!mediaRecorder) {
                mediaRecorder = new MediaRecorder(streamRef.current);
            }
            const baseType = mediaRecorder.mimeType?.split(';')[0].trim().toLowerCase();
            if (baseType && baseType !== 'video/webm' && baseType !== 'video/mp4') {
                throw new Error('Formato de vídeo não suportado. Use o modo foto.');
            }

            const chunks: Blob[] = [];
            mediaRecorder.ondataavailable = (event) => {
                if (event.data.size > 0) chunks.push(event.data);
            };

            const recordingGeneration = cameraGeneration.current;
            mediaRecorder.onstop = async () => {
                if (!activeRef.current || recordingGeneration !== cameraGeneration.current) return;
                const recordedType = mediaRecorder.mimeType || chunks[0]?.type;
                const blob = new Blob(chunks, { type: recordedType?.split(';')[0].trim().toLowerCase() || 'application/octet-stream' });
                try {
                    if (!eventId) throw new Error('Evento indisponivel');
                    await uploadEventMedia(eventId, blob);
                    if (!activeRef.current || recordingGeneration !== cameraGeneration.current) return;
                    const publicUrl = URL.createObjectURL(blob);

                    onCapture({ type: 'video', data: publicUrl, timestamp: Date.now() });
                } catch (err: unknown) {
                    if (!activeRef.current || recordingGeneration !== cameraGeneration.current) return;
                    const msg = err instanceof Error ? err.message : 'Erro desconhecido';
                    setError(`Erro ao processar vídeo: ${msg}`);
                }
            };

            mediaRecorderRef.current = mediaRecorder;
            mediaRecorder.start();
            setIsRecording(true);
        } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : 'Erro desconhecido';
            setError('Erro ao gravar vídeo: ' + msg);
        }
    };

    const confirmSave = async () => {
        if (savingRef.current || !finalImageData) return;
        savingRef.current = true;
        setIsSaving(true);
        setSaveError('');
        try {
            if (maxPhotos && maxPhotos > 0 && eventId) {
                const { count } = await supabase
                    .from('media')
                    .select('id', { count: 'exact', head: true })
                    .eq('event_id', eventId)
                    .eq('media_type', 'photo');
                if ((count || 0) >= maxPhotos) {
                    throw new Error(`Limite de ${maxPhotos} fotos atingido para este evento.`);
                }
            }

            const compressedBlob = await compressImage(finalImageData, 0.8);
            if (!eventId) throw new Error('Evento indisponivel');
            await uploadEventMedia(eventId, compressedBlob);
            const publicUrl = URL.createObjectURL(compressedBlob);

            setShowConfirmation(false);
            setFinalImageData('');
            onCapture({ type: 'photo', data: publicUrl, timestamp: Date.now() });
        } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : 'Erro desconhecido';
            setSaveError(`Não foi possível salvar a foto: ${msg}. Tente novamente.`);
        } finally {
            savingRef.current = false;
            setIsSaving(false);
        }
    };

    const cancelSave = () => {
        if (savingRef.current) return;
        setSaveError('');
        setShowConfirmation(false);
        setFinalImageData('');
    };

    const toggleCamera = () => {
        setFacingMode(prev => prev === 'user' ? 'environment' : 'user');
    };

    return {
        videoRef,
        canvasRef,
        error,
        status,
        mode,
        isRecording,
        recordingTime,
        facingMode,
        isCapturing,
        captureCount,
        countdown,
        showConfirmation,
        finalImageData,
        isSaving,
        saveError,
        setMode,
        toggleCamera,
        startCamera,
        takePhoto,
        startRecording,
        stopRecording,
        confirmSave,
        cancelSave,
    };
}
