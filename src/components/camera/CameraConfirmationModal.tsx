import { useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';

interface CameraConfirmationModalProps {
    finalImageData: string;
    onConfirm: () => void;
    onCancel: () => void;
    pending?: boolean;
    error?: string;
}

export function CameraConfirmationModal({ finalImageData, onConfirm, onCancel, pending = false, error = '' }: CameraConfirmationModalProps) {
    const dialogRef = useRef<HTMLDivElement>(null);
    const pendingRef = useRef(pending);
    pendingRef.current = pending;
    const cancelRef = useRef(onCancel);
    cancelRef.current = onCancel;
    useEffect(() => {
        const previous = document.activeElement as HTMLElement | null;
        const dialog = dialogRef.current!;
        const controls = () => Array.from(dialog.querySelectorAll<HTMLElement>('button:not(:disabled), [href], input:not(:disabled), [tabindex="0"]'));
        const focusInside = () => (controls()[0] ?? dialog).focus();
        focusInside();
        const onFocus = (event: FocusEvent) => { if (!dialog.contains(event.target as Node)) focusInside(); };
        const onKey = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                event.preventDefault(); event.stopPropagation();
                if (!pendingRef.current) cancelRef.current();
            }
            if (event.key === 'Tab') {
                const buttons = controls();
                const index = buttons.indexOf(document.activeElement as HTMLElement);
                if (!buttons.length || index < 0 || (event.shiftKey ? index === 0 : index === buttons.length - 1)) {
                    event.preventDefault();
                    (buttons[event.shiftKey ? buttons.length - 1 : 0] ?? dialog).focus();
                }
            }
        };
        document.addEventListener('keydown', onKey, true);
        document.addEventListener('focusin', onFocus);
        return () => {
            document.removeEventListener('keydown', onKey, true);
            document.removeEventListener('focusin', onFocus);
            if (previous?.isConnected) previous.focus();
        };
    }, []);
    useEffect(() => {
        if (pending) dialogRef.current?.focus();
    }, [pending]);
    return (
        <div ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="camera-confirm-title" aria-busy={pending} className="absolute inset-0 bg-black/90 z-[60] flex items-center justify-center p-4">
            <div className="bg-white rounded-lg max-w-sm w-full max-h-[90vh] overflow-y-auto">
                <div className="p-4">
                    <h2 id="camera-confirm-title" className="text-lg font-bold text-center mb-4">Confirmar Fotos</h2>

                    {finalImageData && (
                        <div className="mb-6 w-full flex justify-center">
                            <img
                                src={finalImageData}
                                alt="Layout final das fotos"
                                className="max-w-full h-auto rounded-lg shadow-lg"
                                style={{ maxHeight: '300px' }}
                            />
                        </div>
                    )}

                    <div className="text-center mb-6">
                        <p className="text-sm text-gray-600 mb-2">
                            Deseja salvar essas fotos na galeria de memórias?
                        </p>
                        <p className="text-xs text-gray-500">
                            As fotos serão combinadas em um layout de filme fotográfico
                        </p>
                    </div>

                    {error && <p role="alert" className="mb-4 text-sm text-red-700">{error}</p>}
                    <div className="flex space-x-3">
                        <Button
                            onClick={onCancel}
                            disabled={pending}
                            variant="outline"
                            className="flex-1 border-purple-400 text-purple-700 hover:bg-gray-50"
                        >
                            Cancelar
                        </Button>
                        <Button
                            onClick={onConfirm}
                            disabled={pending}
                            className="flex-1 bg-purple-600 hover:bg-purple-700 text-white"
                        >
                            {pending ? 'Salvando...' : 'Salvar na Galeria'}
                        </Button>
                    </div>
                </div>
            </div>
        </div>
    );
}
