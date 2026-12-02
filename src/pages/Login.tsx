import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PasswordInput } from '@/components/PasswordInput';
import { Label } from '@/components/ui/label';
import { AlertCircle } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { AuthShell } from '@/components/AuthShell';
import { purchaseEmail } from '@/lib/checkout';
import { supabase } from '@/lib/supabase';
import { pendingPurchase, accountReturnPath, loginDestination } from '@/lib/checkout';
import { trackProductEvent } from '@/lib/productAnalytics';

export default function Login() {
    const [email, setEmail] = useState(() => purchaseEmail());
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const [notice, setNotice] = useState('');
    const [resetMode, setResetMode] = useState(new URLSearchParams(window.location.search).get('mode') === 'reset');
    const [purchaseId, setPurchaseId] = useState(() => pendingPurchase() || '');
    const [purchaseEdited, setPurchaseEdited] = useState(false);
    const [intendedDestination] = useState(() => loginDestination());
    const [checkoutLogin] = useState(() => {
        const params = new URLSearchParams(window.location.search);
        return params.get('return_to') === 'payment' || params.get('show_login') === 'true';
    });
    const destination = () => purchaseEdited ? accountReturnPath('/dashboard', purchaseId.trim() || null) : intendedDestination;
    const { signIn, user } = useAuth();
    useEffect(() => {
        const { data: { subscription } } = supabase.auth.onAuthStateChange(event => {
            if (event === 'PASSWORD_RECOVERY') setResetMode(true);
        });
        return () => subscription.unsubscribe();
    }, []);
    const navigate = useNavigate();

    useEffect(() => {
        if (user && !resetMode && !checkoutLogin) navigate(purchaseEdited ? accountReturnPath('/dashboard', purchaseId.trim() || null) : intendedDestination, { replace: true });
    }, [user, resetMode, navigate, purchaseEdited, purchaseId, intendedDestination, checkoutLogin]);

    const rememberPurchase = () => {
        if (!purchaseId.trim()) return;
        if (!pendingPurchase('?session_id=' + encodeURIComponent(purchaseId.trim()))) throw new Error('Identificador de compra inválido. Copie o session_id do link de retorno do pagamento.');
    };
    const recover = async (kind: 'password' | 'confirmation') => {
        setLoading(true); setError(''); setNotice('');
        const linkKind = kind === 'password' ? 'password_reset' : 'signup_confirmation';
        try {
            if (!email.trim()) throw new Error('Informe seu email para receber o link.');
            rememberPurchase();
            trackProductEvent('account_link_requested', { kind: linkKind });
            const returnToPayment = new URLSearchParams(window.location.search).get('return_to') === 'payment';
            const redirect = window.location.origin + accountReturnPath() + (returnToPayment && pendingPurchase()?.startsWith('ck_') ? '&return_to=payment' : '');
            const { error } = kind === 'password'
                ? await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: redirect + (redirect.includes('?') ? '&' : '?') + 'mode=reset' })
                : await supabase.auth.resend({ type: 'signup', email: email.trim(), options: { emailRedirectTo: redirect } });
            if (error) throw new Error('Não foi possível enviar o link agora. Aguarde e tente novamente.');
            trackProductEvent('account_link_sent', { kind: linkKind });
            setNotice('Se houver uma conta elegível com esse email, você receberá um link. Confira também o spam.');
        } catch (error) { setError(error instanceof Error ? error.message : 'Tente novamente.'); trackProductEvent('account_link_failed', { kind: linkKind }); }
        finally { setLoading(false); }
    };
    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        // Auth state can navigate before signIn resolves. Keep the original
        // checkout destination instead of reading the new page's query later.
        const target = destination();
        setError('');
        setLoading(true);

        try {
            rememberPurchase();
            if (resetMode) {
                if (password.length < 6) throw new Error('A nova senha deve ter pelo menos 6 caracteres.');
                const { data: { session } } = await supabase.auth.getSession();
                if (!session) throw new Error('Link expirado ou inválido. Solicite outro link de recuperação.');
                const { error } = await supabase.auth.updateUser({ password });
                if (error) throw new Error('Não foi possível atualizar a senha. Solicite outro link e tente novamente.');
                trackProductEvent('password_reset_completed');
                setResetMode(false);
                setPassword('');
                navigate(target, { replace: true });
            } else {
                const { error } = await signIn(email.trim(), password);
                if (error) throw new Error('Não foi possível entrar. Confira email e senha, confirme seu email ou recupere sua senha.');
                navigate(target);
            }
        } catch (error) { setError(error instanceof Error ? error.message : 'Não foi possível entrar.'); }
        finally { setLoading(false); }
    };

    return (
        <AuthShell>
            <div>
                    <h2 className="font-display text-2xl font-extrabold text-[#1c1c1e] mb-3">
                        {resetMode ? 'Definir nova senha' : 'Entrar na sua conta'}
                    </h2>

                    <p className="mb-7 text-sm leading-6 text-gray-500">Entre para organizar seu evento e reviver suas melhores memórias.</p>
                    {notice && <p role="status" className="mb-4">{notice}</p>}
                    {error && (
                        <Alert variant="destructive" className="mb-5">
                            <AlertCircle className="h-4 w-4" />
                            <AlertDescription>{error}</AlertDescription>
                        </Alert>
                    )}

                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div>
                            <Label htmlFor="email" className="text-sm font-semibold text-[#1c1c1e]">Email</Label>
                            <Input
                                id="email" autoComplete="email"
                                type="email"
                                placeholder="seu@email.com"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                required={!resetMode}
                                className="mt-1.5 border-[#ede7e4] focus-visible:ring-[#E85A70]/30 focus-visible:border-[#E85A70]"
                                disabled={loading}
                            />
                        </div>

                        <div>
                            <Label htmlFor="password" className="text-sm font-semibold text-[#1c1c1e]">Senha</Label>
                            <PasswordInput
                                id="password" autoComplete={resetMode ? "new-password" : "current-password"}
                                type="password"
                                placeholder="••••••••"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                required
                                className="mt-1.5 border-[#ede7e4] focus-visible:ring-[#E85A70]/30 focus-visible:border-[#E85A70]"
                                disabled={loading}
                            />
                        </div>

                        <Button
                            type="submit"
                            className="w-full btn-rose h-11 text-sm font-bold mt-2"
                            disabled={loading}
                        >
                            {loading ? (
                                <>
                                    <div className="animate-spin rounded-full h-4 w-4 border-2 border-white/30 border-t-white mr-2" />
                                    Entrando...
                                </>
                            ) : (
                                resetMode ? 'Salvar nova senha' : 'Entrar'
                            )}
                        </Button>
                    </form>

                    <div className="mt-4 space-y-3 text-sm">
                        <Button type="button" variant="link" className="text-[#bd4b62]" disabled={loading} onClick={() => void recover('password')}>Esqueci minha senha</Button>
                        <Button type="button" variant="link" className="text-[#bd4b62]" disabled={loading} onClick={() => void recover('confirmation')}>Reenviar confirmação de email</Button>
                        <Link to="/recover-purchase" className="block rounded-xl border border-[#eedfdd] bg-[#fff8f6] p-4 text-center font-semibold text-[#bd4b62]">Já paguei: recuperar minha compra pelo email</Link>
                        <details>
                            <summary className="cursor-pointer text-xs text-gray-500">Tenho um código de compra</summary>
                            <p className="my-2">Entre com o email usado no pagamento. Se a compra não aparecer, cole o session_id do link de retorno do checkout. Não é necessário pagar novamente.</p>
                            <Label htmlFor="purchase">Identificador da compra (opcional)</Label>
                            <Input id="purchase" value={purchaseId} onChange={e => { setPurchaseId(e.target.value); setPurchaseEdited(true); }} placeholder="ck_... ou cs_..." disabled={loading} />
                        </details>
                    </div>
                    <div className="mt-6 text-center text-sm text-gray-500">
                        Ainda não tem uma conta?{' '}
                        <Link to={purchaseId ? accountReturnPath('/register', purchaseId) : '/#pricing'} className="text-[#E85A70] hover:text-[#d94f65] font-semibold">
                            {purchaseId ? 'Criar conta e recuperar compra' : 'Ver planos e criar conta'}
                        </Link>
                    </div>
            </div>
        </AuthShell>
    );
}
