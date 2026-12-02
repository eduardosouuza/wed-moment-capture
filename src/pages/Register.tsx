import { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PasswordInput } from '@/components/PasswordInput';
import { Label } from '@/components/ui/label';
import { AlertCircle, CheckCircle, CreditCard } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { verifyPayment, claimPlan, pendingPurchase, accountReturnPath, purchaseEmail, paymentProblem, type PaymentSummary } from '@/lib/checkout';
import { AuthShell } from '@/components/AuthShell';
import { supabase } from '@/lib/supabase';
import { isPurchaseClaimEnabled, purchaseClaimUnavailableMessage } from '@/lib/purchaseAvailability';
import { displayPlanName, formatBRL } from '@/lib/planDetails';

export default function Register() {
    const [fullName, setFullName] = useState('');
    const [email, setEmail] = useState(() => purchaseEmail());
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [error, setError] = useState('');
    const [success, setSuccess] = useState(false);
    const [awaitingConfirmation, setAwaitingConfirmation] = useState(false);
    const [loading, setLoading] = useState(false);
    const [paymentData, setPaymentData] = useState<PaymentSummary | null>(null);
    const [verifyingPayment, setVerifyingPayment] = useState(true);
    const [searchParams] = useSearchParams();

    const { signUp, user: authenticatedUser, refreshProfile } = useAuth();
    useEffect(() => { if (authenticatedUser?.email && !purchaseEmail()) setEmail(authenticatedUser.email); }, [authenticatedUser?.email]);
    const navigate = useNavigate();

    useEffect(() => {
        const sessionId = pendingPurchase(searchParams.toString());
        if (!sessionId) {
            setError('Informe o identificador da compra na tela de entrada para recuperar seu acesso.');
            setVerifyingPayment(false);
            return;
        }
        verifyPurchasePayment(sessionId);
    }, [searchParams, navigate]);

    const verifyPurchasePayment = async (sessionId: string) => {
        setVerifyingPayment(true);
        const data = await verifyPayment(sessionId);

        if (!data || !data.success) {
            setError(paymentProblem(data));
            setVerifyingPayment(false);

            return;
        }

        setError('');
        setPaymentData(data);

        setVerifyingPayment(false);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');

        if (password !== confirmPassword) {
            setError('As senhas não coincidem');
            return;
        }
        if (password.length < 6) {
            setError('A senha deve ter pelo menos 6 caracteres');
            return;
        }
        if (!fullName.trim()) {
            setError('Por favor, informe seu nome completo');
            return;
        }

        if (paymentData?.success && !isPurchaseClaimEnabled()) { setError(purchaseClaimUnavailableMessage); return; }
        if (!paymentData?.success) { setError('Confirme o pagamento antes de cadastrar.'); return; }
        const purchase = pendingPurchase(searchParams.toString());
        if (!purchase) { setError('Identificador da compra ausente. Recupere sua compra pela tela de entrada.'); return; }
        localStorage.setItem('lume_pending_payment', purchase);
        setLoading(true);
        try {
        const existing = (await supabase.auth.getSession()).data.session;
        if (existing && existing.user.email?.toLowerCase() !== email.trim().toLowerCase()) throw new Error('Entre com o email usado no pagamento para ativar esta compra.');
        const result = existing
            ? await supabase.auth.updateUser({ password, data: { full_name: fullName.trim() } })
            : null;
        const { error: signUpError, user } = result
            ? { error: result.error, user: result.data.user }
            : await signUp(email.trim().toLowerCase(), password, fullName.trim());

        if (signUpError) {
            setError(signUpError.message);
            setLoading(false);
        } else {
            const { data: { session } } = await supabase.auth.getSession();
            if (!session) {
                setAwaitingConfirmation(true);
                setLoading(false);
                return;
            }
            if (paymentData?.planType && user) {
                try {
                    const sessionId = pendingPurchase(searchParams.toString())!;
                    const claim = await claimPlan(user.id, paymentData.planType, sessionId);
                    if (!claim || claim.success !== true) throw new Error('A ativação ainda não foi confirmada pelo servidor. Sua compra continua preservada; entre novamente para retomar.');
                    localStorage.removeItem('lume_pending_payment');
                    await refreshProfile?.();
                } catch (err) {
                    localStorage.setItem('lume_pending_payment', purchase);
                    setError(err instanceof Error ? err.message : 'A ativação não foi confirmada. Sua compra continua preservada; entre novamente para retomar.');
                    setLoading(false);
                    return;
                }
            }
            setSuccess(true);
            setLoading(false);
            setTimeout(() => navigate('/events/new'), 2000);
        }
        } catch {
            setError('Não foi possível concluir o cadastro. Sua compra continua preservada. Entre ou tente novamente.');
        } finally { setLoading(false); }
    };

    if (awaitingConfirmation) return (
            <AuthShell><div className="space-y-4">
                <h1 className="text-2xl font-bold">Confirme seu email</h1>
                <p>Abra o link enviado ao email informado e entre na conta para ativar sua compra. Use o mesmo email do pagamento. A compra continua preservada.</p>
                {error && <p role="status">{error}</p>}
                <Button disabled={loading} onClick={async () => {
                    setLoading(true);
                    try {
                        const { error } = await supabase.auth.resend({ type: 'signup', email,
                            options: { emailRedirectTo: window.location.origin + accountReturnPath() } });
                        setError(error ? 'Não foi possível reenviar agora. Aguarde e tente novamente.' : 'Se houver confirmação pendente, você receberá um novo link.');
                    } catch { setError('Não foi possível reenviar agora. Tente novamente.'); }
                    finally { setLoading(false); }
                }}>Reenviar confirmação</Button>
                <Link className="block underline" to={accountReturnPath()}>Já confirmei: entrar e ativar compra</Link>
            </div></AuthShell>
    );

    // Loading state
    if (verifyingPayment) {
        return (
            <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center p-4">
                <div className="bento-card p-10 w-full max-w-sm text-center">
                    <div className="w-12 h-12 border-2 border-[#ede7e4] border-t-[#E85A70] rounded-full animate-spin mx-auto mb-5" />
                    <h2 className="font-display text-xl font-extrabold text-[#1c1c1e] mb-2">
                        Verificando pagamento...
                    </h2>
                    <p className="text-sm text-gray-500">Confirmando seu pagamento.</p>
                </div>
            </div>
        );
    }

    // Success state
    if (success) {
        return (
            <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center p-4">
                <div className="bento-card p-10 w-full max-w-sm text-center">
                    <div className="w-16 h-16 bg-emerald-50 border border-emerald-100 rounded-2xl flex items-center justify-center mx-auto mb-5">
                        <CheckCircle className="w-8 h-8 text-emerald-500" />
                    </div>
                    <h2 className="font-display text-2xl font-extrabold text-[#1c1c1e] mb-2">
                        Conta criada!
                    </h2>
                    <p className="text-gray-500 text-sm mb-1">
                        Bem-vindo à Lume{paymentData ? `, plano ${displayPlanName(paymentData.planType)}` : ''}, {fullName.trim().split(/\s+/)[0]}!
                    </p>
                    <p className="text-xs text-gray-400">Redirecionando para o dashboard...</p>
                </div>
            </div>
        );
    }

    return (
        <AuthShell>
            <div>
                    <h2 className="font-display text-2xl font-extrabold text-[#1c1c1e] text-center mb-6">
                        {paymentData ? 'Criar sua conta' : 'Criar conta'}
                    </h2>

                    {paymentData && (
                        <div className="mb-5 p-3.5 bg-emerald-50 border border-emerald-100 rounded-2xl flex items-start gap-3">
                            <CreditCard className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                            <p className="text-sm text-emerald-700 leading-snug">
                                Pagamento de <strong>{formatBRL(paymentData.amount)}</strong> confirmado!
                                Plano <strong>{displayPlanName(paymentData.planType)}</strong> será ativado.
                            </p>
                        </div>
                    )}

                    {paymentData && !isPurchaseClaimEnabled() && <Alert role="status" className="mb-5 border-amber-200 bg-amber-50 text-amber-900"><AlertDescription>{purchaseClaimUnavailableMessage}</AlertDescription></Alert>}

                    {error && !paymentData && pendingPurchase(searchParams.toString()) && (
                        <Button type="button" variant="outline" className="mb-4 w-full" onClick={() => void verifyPurchasePayment(pendingPurchase(searchParams.toString())!)}>
                            Verificar pagamento novamente
                        </Button>
                    )}
                    {error && (
                        <Alert variant="destructive" className="mb-5">
                            <AlertCircle className="h-4 w-4" />
                            <AlertDescription>{error}</AlertDescription>
                        </Alert>
                    )}

                    <p className="mb-5 text-xs leading-5 text-gray-500">Use o mesmo email do pagamento. Sua compra será vinculada depois da confirmação do email.</p>
                    {!paymentData?.success && <Link to="/recover-purchase" className="mb-5 block text-sm font-semibold text-[#c34860] underline">Recuperar compra pelo email</Link>}
                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div>
                            <Label htmlFor="fullName" className="text-sm font-semibold text-[#1c1c1e]">Nome completo</Label>
                            <Input
                                id="fullName" autoComplete="name"
                                type="text"
                                placeholder="Seu nome completo"
                                value={fullName}
                                onChange={(e) => setFullName(e.target.value)}
                                required
                                className="mt-1.5 border-[#ede7e4] focus-visible:ring-[#E85A70]/30 focus-visible:border-[#E85A70]"
                                disabled={loading}
                            />
                        </div>

                        <div>
                            <Label htmlFor="email" className="text-sm font-semibold text-[#1c1c1e]">Email</Label>
                            <Input
                                id="email" autoComplete="email" readOnly={!!authenticatedUser?.email || !!purchaseEmail()}
                                type="email"
                                placeholder="Email usado no pagamento"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                required
                                className="mt-1.5 border-[#ede7e4] focus-visible:ring-[#E85A70]/30 focus-visible:border-[#E85A70]"
                                disabled={loading}
                            />
                        </div>

                        <div>
                            <Label htmlFor="password" className="text-sm font-semibold text-[#1c1c1e]">Senha</Label>
                            <PasswordInput
                                id="password"
                                type="password" autoComplete="new-password"
                                placeholder="Mínimo 6 caracteres"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                required
                                className="mt-1.5 border-[#ede7e4] focus-visible:ring-[#E85A70]/30 focus-visible:border-[#E85A70]"
                                disabled={loading}
                            />
                        </div>

                        <div>
                            <Label htmlFor="confirmPassword" className="text-sm font-semibold text-[#1c1c1e]">Confirmar senha</Label>
                            <PasswordInput
                                id="confirmPassword"
                                type="password" autoComplete="new-password"
                                placeholder="Digite a senha novamente"
                                value={confirmPassword}
                                onChange={(e) => setConfirmPassword(e.target.value)}
                                required
                                className="mt-1.5 border-[#ede7e4] focus-visible:ring-[#E85A70]/30 focus-visible:border-[#E85A70]"
                                disabled={loading}
                            />
                        </div>

                        <Button
                            type="submit"
                            className="w-full btn-rose h-11 text-sm font-bold mt-2"
                            disabled={loading || !paymentData?.success || (!!paymentData && !isPurchaseClaimEnabled())}
                        >
                            {loading ? (
                                <>
                                    <div className="animate-spin rounded-full h-4 w-4 border-2 border-white/30 border-t-white mr-2" />
                                    Criando conta...
                                </>
                            ) : (
                                paymentData ? 'Criar conta e ativar plano' : 'Criar conta'
                            )}
                        </Button>
                    </form>

                    <div className="mt-6 text-center text-sm text-gray-500">
                        Já tem uma conta?{' '}
                        <Link to={accountReturnPath()} className="text-[#E85A70] hover:text-[#d94f65] font-semibold">
                            Entrar
                        </Link>
                    </div>
            </div>
        </AuthShell>
    );
}
