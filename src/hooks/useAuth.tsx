import { useState, useEffect, useRef, useCallback, createContext, useContext, ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { User, Session, AuthError } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import type { Profile } from '@/types/database';
import { accountReturnPath } from '@/lib/checkout';
import { trackProductEvent } from '@/lib/productAnalytics';
import { PaidAccessGate } from '@/components/PaidAccessGate';

interface AuthContextType {
    user: User | null;
    profile: Profile | null;
    session: Session | null;
    loading: boolean;
    signUp: (email: string, password: string, fullName: string) => Promise<{ error: AuthError | null; user: User | null }>;
    signIn: (email: string, password: string) => Promise<{ error: AuthError | null }>;
    signOut: () => Promise<void>;
    refreshProfile: () => Promise<void>;
    isAdmin: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
    const [user, setUser] = useState<User | null>(null);
    const [profile, setProfile] = useState<Profile | null>(null);
    const [session, setSession] = useState<Session | null>(null);
    const [loading, setLoading] = useState(true);

    const currentUser = useRef<string | null>(null);
    const profileGeneration = useRef(0);
    const refreshProfile = useCallback(async () => {
        const id = currentUser.current;
        if (!id) return;
        const generation = ++profileGeneration.current;
        const { data, error } = await supabase.from('profiles').select('*').eq('id', id).single();
        if (currentUser.current === id && profileGeneration.current === generation) {
            if (error) throw error;
            setProfile(data);
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        let disposed = false;
        const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
            const current = ++profileGeneration.current;
            currentUser.current = nextSession?.user.id ?? null;
            setSession(nextSession);
            setUser(nextSession?.user ?? null);
            setProfile(null);
            setLoading(!!nextSession?.user);
            if (!nextSession?.user) return;
            // Leave the auth callback before querying; discard results from older accounts.
            window.setTimeout(async () => {
                const { data, error } = await supabase.from('profiles').select('*').eq('id', nextSession.user.id).single();
                if (!disposed && current === profileGeneration.current) {
                    setProfile(error ? null : data);
                    setLoading(false);
                }
            }, 0);
        });
        return () => { disposed = true; profileGeneration.current++; subscription.unsubscribe(); };
    }, []);

    // Registrar novo usuário
    const signUp = async (email: string, password: string, fullName: string) => {
        try {
            const { data, error } = await supabase.auth.signUp({
                email,
                password,
                options: {
                    emailRedirectTo: `${window.location.origin}${accountReturnPath()}`,
                    data: {
                        full_name: fullName,
                    },
                },
            });

            trackProductEvent(error ? 'signup_failed' : 'signup_completed', { confirmation_required: !data.session });
            return { error, user: data?.user ?? null };
        } catch (error) {
            return { error: error as AuthError, user: null };
        }
    };

    // Login
    const signIn = async (email: string, password: string) => {
        try {
            const { error } = await supabase.auth.signInWithPassword({
                email,
                password,
            });

            trackProductEvent(error ? 'login_failed' : 'login_completed');
            return { error };
        } catch (error) {
            return { error: error as AuthError };
        }
    };

    // Logout
    const signOut = async () => {
        await supabase.auth.signOut();
        trackProductEvent('logout_completed');
        setUser(null);
        setProfile(null);
        setSession(null);
    };

    const isAdmin = profile?.role === 'admin';

    const value = {
        user,
        profile,
        session,
        loading,
        signUp,
        signIn,
        signOut,
        isAdmin,
        refreshProfile,
    };

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// Hook para usar o contexto de auth
export function useAuth() {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error('useAuth deve ser usado dentro de AuthProvider');
    }
    return context;
}

// Componente para proteger rotas autenticadas
export function ProtectedRoute({ children, requirePayment = true }: { children: ReactNode; requirePayment?: boolean }) {
    const { user } = useAuth();

    if (!user) {
        return <Navigate to="/login" replace />;
    }

    return <PaidAccessGate requirePaid={requirePayment}>{children}</PaidAccessGate>;
}

// Componente para proteger rotas de admin
export function AdminRoute({ children }: { children: ReactNode }) {
    const { profile, loading } = useAuth();

    if (loading) {
        return (
            <div className="min-h-screen bg-gradient-to-br from-purple-50 via-white to-pink-50 flex items-center justify-center">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600"></div>
            </div>
        );
    }

    if (profile?.role !== 'admin') {
        return <Navigate to="/dashboard" replace />;
    }

    return <>{children}</>;
}
