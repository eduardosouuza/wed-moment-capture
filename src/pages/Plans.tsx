import { useEffect, useState } from 'react';
import { Check, Zap, Crown, Sparkles, ArrowLeft, ArrowRight, Shield, Camera } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { usePayment } from '@/hooks/usePayment';
import { supabase } from '@/lib/supabase';
import { useToast } from '@/hooks/use-toast';
import { isPurchaseCreationEnabled, purchaseUnavailableMessage } from '@/lib/purchaseAvailability';

interface Plan {
    id: 'basico' | 'standard' | 'premium';
    name: string;
    price: number;
    idealGuests: string;
    photoCount: string;
    features: string[];
    popular?: boolean;
    icon: typeof Zap;
    accent: string;
    accentBg: string;
    buttonStyle: string;
    photoBg: string;
    photoText: string;
}

const plans: Plan[] = [
    {
        id: 'basico',
        name: 'Básico',
        price: 29.90,
        idealGuests: 'Até 30 fotos por evento',
        photoCount: 'Até 30 fotos',
        icon: Zap,
        accent: 'text-blue-600',
        accentBg: 'bg-blue-50',
        photoBg: 'bg-blue-50',
        photoText: 'text-blue-700',
        buttonStyle: 'bg-gray-900 hover:bg-gray-800 text-white',
        features: [
            'Até 30 fotos por evento',
            'Apenas fotos (sem vídeo)',
            '1 evento ativo por vez',
        ],
    },
    {
        id: 'standard',
        name: 'Standard',
        price: 49.90,
        idealGuests: 'Até 300 fotos e 50 vídeos por evento',
        photoCount: 'Até 300 fotos e 50 vídeos',
        icon: Sparkles,
        accent: 'text-purple-600',
        accentBg: 'bg-purple-50',
        photoBg: 'bg-purple-50',
        photoText: 'text-purple-700',
        buttonStyle: 'bg-gradient-to-r from-purple-600 to-violet-600 hover:from-purple-700 hover:to-violet-700 text-white shadow-lg shadow-purple-500/25',
        popular: true,
        features: [
            'Até 300 fotos e 50 vídeos por evento',
            '1 evento ativo por vez',
        ],
    },
    {
        id: 'premium',
        name: 'Premium',
        price: 99.90,
        idealGuests: 'Até 9.999 fotos e 9.999 vídeos por evento',
        photoCount: 'Até 9.999 fotos e 9.999 vídeos',
        icon: Crown,
        accent: 'text-amber-600',
        accentBg: 'bg-amber-50',
        photoBg: 'bg-amber-50',
        photoText: 'text-amber-700',
        buttonStyle: 'bg-gray-900 hover:bg-gray-800 text-white',
        features: [
            'Até 9.999 fotos e 9.999 vídeos por evento',
            'Eventos ilimitados',
        ],
    },
];

export default function Plans() {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const { createPayment, loading } = usePayment();
    const { toast } = useToast();
    const [events, setEvents] = useState<{ id: string; name: string }[]>([]);
    const [selectedEventId, setSelectedEventId] = useState('');
    const [loadingEvent, setLoadingEvent] = useState(true);
    const [eventLoadError, setEventLoadError] = useState('');
    const isUuid = (value: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
    const selectedEvent = events.find(event => event.id === selectedEventId && isUuid(event.id));

    useEffect(() => {
        let disposed = false;
        setLoadingEvent(true);
        setEventLoadError('');
        const loadOwnedEvents = async () => {
            try {
                const { data: { user } } = await supabase.auth.getUser();
                if (!user) throw new Error('Authentication required');
                const { data, error } = await supabase
                    .from('events')
                    .select('id, name')
                    .eq('user_id', user.id)
                    .order('created_at', { ascending: false });
                if (error) throw error;
                const ownedEvents = (data || []).filter(event => isUuid(event.id));
                const requestedId = searchParams.get('eventId');
                const requestedEvent = ownedEvents.find(event => event.id === requestedId);
                if (!disposed) {
                    setEvents(ownedEvents);
                    setSelectedEventId(requestedEvent?.id || (ownedEvents.length === 1 ? ownedEvents[0].id : ''));
                }
            } catch (error) {
                console.error('Error fetching events:', error);
                if (!disposed) {
                    setEvents([]);
                    setSelectedEventId('');
                    setEventLoadError('Não foi possível carregar seus eventos. Tente novamente em instantes.');
                }
            } finally {
                if (!disposed) setLoadingEvent(false);
            }
        };
        void loadOwnedEvents();
        return () => { disposed = true; };
    }, [searchParams]);

    const handleSelectPlan = async (planId: string) => {
        if (!selectedEvent || !isUuid(selectedEvent.id)) return;
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) { navigate('/login'); return; }
        const result = await createPayment({
            eventId: selectedEvent.id,
            planType: planId as 'basico' | 'standard' | 'premium',
        });

        if (result.error) {
            toast({
                title: 'Erro no pagamento',
                description: result.error,
                variant: 'destructive',
            });
        }
    };

    return (
        <div className="min-h-screen bg-[#FAFAFA]">
            {/* Header */}
            <div className="bg-white border-b border-gray-100">
                <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
                    <button
                        onClick={() => navigate(-1)}
                        className="flex items-center text-gray-500 hover:text-gray-700 text-sm font-medium transition-colors"
                    >
                        <ArrowLeft className="w-4 h-4 mr-1.5" />
                        Voltar
                    </button>
                </div>
            </div>

            <div className="max-w-6xl mx-auto px-4 py-12 sm:py-16">
                {/* Title */}
                <div className="text-center mb-14">
                    <h1 className="text-4xl sm:text-5xl font-bold text-gray-900 mb-4">
                        Escolha Seu <span className="bg-gradient-to-r from-purple-600 to-violet-600 bg-clip-text text-transparent">Plano</span>
                    </h1>
                    <p className="text-gray-500 text-lg max-w-xl mx-auto">
                        Pagamento único, sem mensalidade. Confira os limites de cada plano.
                    </p>
                </div>

                {/* Event selection and no-event CTA */}
                {loadingEvent ? (
                    <div className="max-w-2xl mx-auto mb-12 bg-gray-100 rounded-2xl p-5 text-center animate-pulse">
                        <p className="text-gray-400">Buscando seus eventos...</p>
                    </div>
                ) : eventLoadError ? (
                    <div role="alert" className="max-w-2xl mx-auto mb-12 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-center text-amber-900">{eventLoadError}</div>
                ) : events.length === 0 ? (
                    <div className="max-w-2xl mx-auto mb-12 bg-amber-50 border border-amber-200 rounded-2xl p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
                        <div>
                            <h3 className="font-semibold text-amber-800">Nenhum evento encontrado</h3>
                            <p className="text-sm text-amber-700">Crie um evento antes de contratar um plano.</p>
                        </div>
                        <Link to="/events/new" className="inline-flex items-center justify-center rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700">Criar evento</Link>
                    </div>
                ) : events.length > 1 ? (
                    <div className="max-w-2xl mx-auto mb-8">
                        <label htmlFor="plan-event" className="mb-2 block text-sm font-semibold text-gray-700">Evento para o plano</label>
                        <select id="plan-event" value={selectedEventId} onChange={event => setSelectedEventId(event.target.value)} className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3">
                            <option value="">Selecione um evento</option>
                            {events.map(event => <option key={event.id} value={event.id}>{event.name}</option>)}
                        </select>
                        {!selectedEvent && <p role="status" className="mt-2 text-sm text-amber-800">Selecione um evento antes de contratar um plano.</p>}
                    </div>
                ) : null}
                {/* Pricing Cards */}
                {!isPurchaseCreationEnabled() && <div role="status" className="max-w-2xl mx-auto mb-8 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-center text-amber-900">{purchaseUnavailableMessage}</div>}
                <div id="plan-options" className="grid md:grid-cols-3 gap-6 lg:gap-8 items-start">
                    {plans.map((plan) => (
                        <div
                            key={plan.id}
                            className={`
                                relative bg-white rounded-3xl p-8 transition-all duration-300
                                ${plan.popular
                                    ? 'border-2 border-purple-200 shadow-2xl shadow-purple-500/10 scale-[1.03] z-10'
                                    : 'border border-gray-100 hover:shadow-xl hover:border-gray-200'
                                }
                            `}
                        >
                            {/* Popular badge */}
                            {plan.popular && (
                                <div className="absolute -top-4 left-1/2 -translate-x-1/2">
                                    <span className="inline-flex items-center gap-1.5 bg-gradient-to-r from-purple-600 to-violet-600 text-white px-5 py-2 rounded-full text-xs font-bold shadow-lg shadow-purple-500/30 uppercase tracking-wider">
                                        <Sparkles className="w-3.5 h-3.5" />
                                        Destaque
                                    </span>
                                </div>
                            )}

                            {/* Plan icon + name */}
                            <div className="flex items-center gap-3 mb-1 mt-1">
                                <div className={`w-10 h-10 ${plan.accentBg} rounded-xl flex items-center justify-center`}>
                                    <plan.icon className={`w-5 h-5 ${plan.accent}`} />
                                </div>
                                <h3 className="text-xl font-bold text-gray-900">{plan.name}</h3>
                            </div>

                            <p className="text-sm text-gray-500 mb-6 ml-[52px]">{plan.idealGuests}</p>

                            {/* Price */}
                            <div className="mb-5">
                                <div className="flex items-baseline">
                                    <span className="text-sm text-gray-500 mr-1">R$</span>
                                    <span className="text-5xl font-extrabold text-gray-900 tracking-tight">
                                        {plan.price.toFixed(2).replace('.', ',')}
                                    </span>
                                    <span className="ml-2 text-sm text-gray-400">pagamento único</span>
                                </div>
                            </div>

                            {/* Photo count highlight */}
                            <div className={`flex items-center gap-2 px-4 py-3 rounded-2xl ${plan.photoBg} mb-6`}>
                                <Camera className={`w-4 h-4 ${plan.photoText} shrink-0`} />
                                <span className={`text-sm font-bold ${plan.photoText}`}>
                                    {plan.photoCount}
                                </span>
                                <span className={`text-xs ${plan.photoText} opacity-70 ml-auto`}>
                                    por evento
                                </span>
                            </div>

                            {/* Divider */}
                            <div className={`h-px mb-8 ${plan.popular ? 'bg-gradient-to-r from-transparent via-purple-200 to-transparent' : 'bg-gray-100'}`} />

                            {/* Features */}
                            <ul className="space-y-3.5 mb-10">
                                {plan.features.map((feature, index) => (
                                    <li key={index} className="flex items-start">
                                        <div className={`w-5 h-5 rounded-full flex items-center justify-center mr-3 flex-shrink-0 mt-0.5 ${plan.popular ? 'bg-purple-100' : 'bg-gray-100'}`}>
                                            <Check className={`w-3 h-3 ${plan.popular ? 'text-purple-600' : 'text-gray-600'}`} />
                                        </div>
                                        <span className="text-sm text-gray-600">{feature}</span>
                                    </li>
                                ))}
                            </ul>

                            {/* CTA */}
                            <Button
                                onClick={() => handleSelectPlan(plan.id)}
                                disabled={loadingEvent || loading || !isPurchaseCreationEnabled() || !selectedEvent || !isUuid(selectedEvent.id)}
                                className={`w-full py-6 text-sm font-semibold rounded-xl transition-all ${plan.buttonStyle} disabled:opacity-50 disabled:cursor-not-allowed`}
                            >
                                {loading ? 'Processando...' : plan.popular ? 'Começar Agora' : 'Escolher Plano'}
                                <ArrowRight className="w-4 h-4 ml-2" />
                            </Button>

                            <p className="text-center text-xs mt-4 text-gray-400">
                                Pagamento único
                            </p>
                        </div>
                    ))}
                </div>

                {/* Guarantees */}
                <div className="mt-16 flex flex-wrap items-center justify-center gap-8 text-sm text-gray-500">
                    <div className="flex items-center gap-2">
                        <Shield className="w-4 h-4 text-emerald-500" />
                        <span>Pagamento seguro via Cakto</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <Zap className="w-4 h-4 text-amber-500" />
                        <span>Ativação imediata</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <Check className="w-4 h-4 text-purple-500" />
                        <span>Garantia de 7 dias</span>
                    </div>
                </div>
            </div>
        </div>
    );
}
