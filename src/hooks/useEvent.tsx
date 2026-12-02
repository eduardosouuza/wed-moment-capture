import { useState, useEffect, useRef, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import type { Event, CreateEvent } from '@/types/database';
import { getGuestEvent } from '@/lib/eventAccess';
import { trackProductEvent } from '@/lib/productAnalytics';

export function useEvent(slug?: string) {
    const [event, setEvent] = useState<Event | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const requestRef = useRef(0);

    const fetchEvent = useCallback(async (eventSlug: string) => {
        const request = ++requestRef.current;
        try {
            setLoading(true);
            setEvent(null);
            setError(null);
            const { event: data, locked } = await getGuestEvent(eventSlug);
            if (request !== requestRef.current) return;
            setEvent({ ...data, password_hash: null, requires_password: locked });
            setError(null);
        } catch (err: unknown) {
            if (request !== requestRef.current) return;
            console.error('Erro ao buscar evento:', err);
            setError(err instanceof Error ? err.message : 'Erro ao buscar evento');
        } finally {
            if (request === requestRef.current) setLoading(false);
        }
    }, []);

    useEffect(() => {
        if (slug) void fetchEvent(slug);
        else {
            setEvent(null);
            setLoading(false);
        }
        return () => { requestRef.current++; };
    }, [slug, fetchEvent]);

    const createEvent = async (eventData: CreateEvent): Promise<{ data: Event | null; error: string | null }> => {
        try {
            const { data, error } = await supabase
                .from('events')
                .insert([eventData])
                .select()
                .single();

            if (error) throw error;

            trackProductEvent('event_created', { event_id: data?.id, event_type: eventData.event_type });
            return { data, error: null };
        } catch (err: unknown) {
            console.error('Erro ao criar evento:', err);
            return { data: null, error: err instanceof Error ? err.message : 'Não foi possível concluir a operação' };
        }
    };

    const updateEvent = async (eventId: string, updates: Partial<Event>): Promise<{ data: Event | null; error: string | null }> => {
        try {
            const { data, error } = await supabase
                .from('events')
                .update(updates)
                .eq('id', eventId)
                .select();

            if (error) throw error;
            trackProductEvent('event_updated', { event_id: eventId, updated_fields: Object.keys(updates) });
            return { data: data?.[0] || null, error: null };
        } catch (err: unknown) {
            console.error('Erro ao atualizar evento:', err);
            return { data: null, error: err instanceof Error ? err.message : 'Não foi possível concluir a operação' };
        }
    };

    const deleteEvent = async (eventId: string) => {
        try {
            const { error } = await supabase
                .from('events')
                .delete()
                .eq('id', eventId);

            if (error) throw error;
            trackProductEvent('event_deleted', { event_id: eventId });
            return { error: null };
        } catch (err: unknown) {
            console.error('Erro ao deletar evento:', err);
            return { error: err instanceof Error ? err.message : 'Não foi possível concluir a operação' };
        }
    };

    return {
        event,
        loading,
        error,
        fetchEvent,
        createEvent,
        updateEvent,
        deleteEvent,
    };
}
