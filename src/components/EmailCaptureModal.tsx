import { useRef, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Mail, Loader2, Lock, ArrowRight, Camera, ShieldCheck } from 'lucide-react';
import { formatBRL } from '@/lib/planDetails';
import { isPurchaseCreationEnabled, purchaseUnavailableMessage } from '@/lib/purchaseAvailability';

interface EmailCaptureModalProps {
    open: boolean;
    onClose: () => void;
    onSubmit: (email: string) => Promise<void>;
    planName: string;
    price: number;
}

export function EmailCaptureModal({ open, onClose, onSubmit, planName, price }: EmailCaptureModalProps) {
    const submitting = useRef(false);
    const [email, setEmail] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const validateEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (submitting.current) return;
        setError('');

        if (!email) { setError('Por favor, digite seu email'); return; }
        if (!validateEmail(email)) { setError('Por favor, digite um email válido'); return; }

        submitting.current = true;
        setLoading(true);
        try {
            await onSubmit(email);
        } catch {
            setError('Erro ao processar. Tente novamente.');
        } finally {
            submitting.current = false;
            setLoading(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={next => { if (!next && !submitting.current) onClose(); }}>
            <DialogContent className="max-w-[calc(100%-2rem)] sm:max-w-[440px] bg-white border border-[#ede7e4] rounded-[24px] p-0 overflow-hidden shadow-2xl">
                {/* Header */}
                <div className="bg-[#fcf5f4] px-7 pt-7 pb-6 border-b border-[#f1e5e5]">
                    <span className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#d84d66] shadow-sm"><Camera className="h-5 w-5" /></span>
                    <DialogHeader>
                        <DialogTitle className="font-display text-2xl font-bold tracking-tight text-[#242326]">
                            Seu evento começa aqui.
                        </DialogTitle>
                        <DialogDescription className="text-sm text-gray-500 mt-1">
                            Só precisamos do seu email para guardar sua compra.
                        </DialogDescription>
                    </DialogHeader>

                    {/* Price badge */}
                    <div className="mt-5 flex items-center justify-between gap-4 rounded-xl border border-[#f0e1e1] bg-white px-4 py-3">
                        <div><p className="text-[10px] uppercase tracking-widest text-gray-400">Plano escolhido</p><p className="mt-1 text-sm font-semibold text-[#242326]">{planName}</p></div>
                        <div className="text-right"><p className="font-display text-xl font-bold text-[#242326]">{formatBRL(price)}</p><p className="mt-0.5 text-[10px] text-gray-400">pagamento único</p></div>
                    </div>
                </div>

                <form aria-busy={loading} onSubmit={handleSubmit} className="px-7 py-5 space-y-4">
                    <div>
                        <label htmlFor="modal-email" className="block text-sm font-semibold text-[#1c1c1e] mb-1.5">
                            Seu email
                        </label>
                        <div className="relative">
                            <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                            <Input
                                id="modal-email"
                                aria-invalid={!!error}
                                aria-describedby={error ? "modal-email-error" : undefined}
                                type="email"
                                placeholder="seu@email.com"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                className="pl-10 border-[#ede7e4] focus-visible:ring-[#E85A70]/30 focus-visible:border-[#E85A70]"
                                disabled={loading}
                                autoFocus
                            />
                        </div>
                        {error && <p id="modal-email-error" role="alert" className="text-xs text-red-500 mt-1.5 font-medium">{error}</p>}
                    </div>

                    {!isPurchaseCreationEnabled() && <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">{purchaseUnavailableMessage}</p>}

                    <div className="flex items-start gap-2.5 rounded-xl bg-[#f8f7f5] p-3.5 text-xs leading-relaxed text-gray-500">
                        <ShieldCheck className="w-4 h-4 text-[#a58b79] flex-shrink-0 mt-0.5" />
                        <span>
                            Pagamento protegido pela Cakto, com Pix ou cartão. Use este mesmo email no checkout e na sua conta Lume.
                        </span>
                    </div>

                    <div className="flex gap-3 pt-1">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={onClose}
                            className="flex-1 border-[#ede7e4] text-gray-600 hover:bg-[#F8F9FA] rounded-xl font-semibold"
                            disabled={loading}
                        >
                            Cancelar
                        </Button>
                        <Button
                            type="submit"
                            className="flex-1 btn-rose rounded-xl font-bold"
                            disabled={loading || !isPurchaseCreationEnabled()}
                        >
                            {loading ? (
                                <>
                                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                    Processando...
                                </>
                            ) : (
                                <>
                                    Ir para Pagamento
                                    <ArrowRight className="w-3.5 h-3.5 ml-2" />
                                </>
                            )}
                        </Button>
                    </div>

                    <p className="text-center text-xs text-gray-500">Já tem conta? <a href="/login?show_login=true" className="font-semibold text-[#c34860] hover:underline">Entrar no Lume</a></p>
                    <p className="flex items-center justify-center gap-1 text-[10px] text-gray-400 text-center pb-1"><Lock className="h-3 w-3" />Ao continuar, você concorda com nossos Termos de Uso</p>
                </form>
            </DialogContent>
        </Dialog>
    );
}
