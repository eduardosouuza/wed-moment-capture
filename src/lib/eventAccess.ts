import { supabase } from './supabase';
import type { Event } from '@/types/database';
import { trackProductEvent } from './productAnalytics';

export interface SecureMedia { id: string; media_type: 'photo' | 'video'; uploaded_at: string; url: string }
async function request<T>(body: Record<string, unknown> | FormData, eventId?: string): Promise<T> {
  const token = eventId ? sessionStorage.getItem(`lume-guest-${eventId}`) : null;
  if (body instanceof FormData) { if (token) body.set('guestToken', token); }
  else if (token) body.guestToken = token;
  const { data: { session } } = await supabase.auth.getSession();
  const headers: Record<string, string> = { apikey: import.meta.env.VITE_SUPABASE_ANON_KEY };
  if (session) headers.Authorization = `Bearer ${session.access_token}`;
  if (!(body instanceof FormData)) headers['Content-Type'] = 'application/json';
  const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/event-access`, {
    method: 'POST', headers, body: body instanceof FormData ? body : JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Falha ao acessar o evento');
  if (data.guestToken && data.event?.id) sessionStorage.setItem(`lume-guest-${data.event.id}`, data.guestToken);
  return data;
}
export async function getGuestEvent(slug: string) {
  const knownId = sessionStorage.getItem(`lume-event-${slug}`) || undefined;
  const result = await request<{ event: Event; locked: boolean }>({ action: 'info', slug }, knownId);
  sessionStorage.setItem(`lume-event-${slug}`, result.event.id);
  return result;
}
export async function unlockEvent(eventId: string, password: string) {
  return request<{ event: Event }>({ action: 'unlock', eventId, password }, eventId);
}
export async function listEventMedia(eventId: string, offset = 0, limit = 20, pending = false) {
  return (await request<{ items: SecureMedia[] }>({ action: 'list', eventId, offset, limit, pending }, eventId)).items;
}
export async function uploadEventMedia(eventId: string, file: Blob) {
  const body = new FormData();
  body.set('eventId', eventId);
  const mime = file.type.split(';')[0].trim().toLowerCase();
  const extension = { 'image/jpeg': 'jpg', 'video/webm': 'webm', 'video/mp4': 'mp4' }[mime];
  if (!extension) throw new Error('Formato de midia nao suportado.');
  body.set('file', file.slice(0, file.size, mime), `upload.${extension}`);
  try {
    const result = await request<{ mediaId: string }>(body, eventId);
    trackProductEvent('media_uploaded', { event_id: eventId, media_type: mime.startsWith('video/') ? 'video' : 'photo', size_bytes: file.size });
    return result;
  } catch (error) {
    trackProductEvent('media_upload_failed', { event_id: eventId, media_type: mime.startsWith('video/') ? 'video' : 'photo' });
    throw error;
  }
}
