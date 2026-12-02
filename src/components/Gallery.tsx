import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Download, Heart, Tv, Share2, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import Slideshow from './Slideshow';
import { listEventMedia } from '@/lib/eventAccess';

const ITEMS_PER_PAGE = 20;
const REACTIONS = ['❤️', '🔥', '😍', '😂'] as const;

interface MediaItem {
  id: string;
  type: 'photo' | 'video';
  data: string;
  timestamp: number;
}

interface GalleryProps {
  eventId?: string;
  eventName?: string;
  moderationEnabled?: boolean;
}

const Gallery: React.FC<GalleryProps> = ({ eventId, eventName, moderationEnabled = false }) => {
  const [fetchedMedia, setFetchedMedia] = useState<MediaItem[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [selectedMedia, setSelectedMedia] = useState<MediaItem | null>(null);
  const [showSlideshow, setShowSlideshow] = useState(false);
  const [pickerOpen, setPickerOpen] = useState<string | null>(null);

  // Reactions persisted in localStorage per event
  const [reactions, setReactions] = useState<Record<string, string>>(() => {
    if (!eventId) return {};
    try { return JSON.parse(localStorage.getItem(`lume-rx-${eventId}`) ?? '{}'); }
    catch { return {}; }
  });

  const sentinelRef = useRef<HTMLDivElement>(null);
  const loadingRef = useRef(false); // prevents concurrent loads

  const media = fetchedMedia;
  const generationRef = useRef(0);
  const mediaRef = useRef<MediaItem[]>([]);
  const offsetRef = useRef(0);
  const activeEventRef = useRef(eventId);
  activeEventRef.current = eventId;
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  // Close reaction picker on outside click
  useEffect(() => {
    if (!pickerOpen) return;
    const close = () => setPickerOpen(null);
    document.addEventListener('click', close);
    return () => document.removeEventListener('click', close);
  }, [pickerOpen]);

  const handleReaction = (mediaId: string, emoji: string) => {
    setReactions(prev => {
      const next = { ...prev };
      if (next[mediaId] === emoji) { delete next[mediaId]; } else { next[mediaId] = emoji; }
      if (eventId) {
        try { localStorage.setItem(`lume-rx-${eventId}`, JSON.stringify(next)); } catch { /* quota */ }
      }
      return next;
    });
    setPickerOpen(null);
  };

  const fetchMedia = useCallback(async (append: boolean) => {
    if (!eventId || loadingRef.current) return;
    const generation = generationRef.current;
    const isCurrent = () => generation === generationRef.current && eventId === activeEventRef.current;
    loadingRef.current = true;
    setLoadingMore(true);
    try {
      const offset = append ? offsetRef.current : 0;
      const count = append ? ITEMS_PER_PAGE : Math.max(ITEMS_PER_PAGE, offsetRef.current);
      const items: MediaItem[] = [];
      let received = 0;
      let lastPageSize = 0;
      const remaining = new Set(append ? [] : mediaRef.current.map(item => item.id));
      for (let page = 0; page < count || remaining.size > 0; page += ITEMS_PER_PAGE) {
        const data = await listEventMedia(eventId, offset + page, ITEMS_PER_PAGE);
        if (!isCurrent()) return;
        for (const item of data) remaining.delete(item.id);
        received += data.length;
        lastPageSize = data.length;
        items.push(...data.map(item => ({ id: item.id, type: item.media_type, data: item.url, timestamp: Date.parse(item.uploaded_at) })));
        if (data.length < ITEMS_PER_PAGE) break;
      }
      if (!isCurrent()) return;
      const fresh = new Map(items.map(item => [item.id, item]));
      // Keep existing cards in place while renewing URLs; add new IDs once.
      const next = append ? [...mediaRef.current] : mediaRef.current.filter(item => fresh.has(item.id)).map(item => fresh.get(item.id)!);
      const seen = new Set(next.map(item => item.id));
      for (const item of items) if (!seen.has(item.id)) { next.push(item); seen.add(item.id); }
      mediaRef.current = next;
      offsetRef.current = offset + received;
      setFetchedMedia(next);
      setSelectedMedia(previous => previous ? next.find(item => item.id === previous.id) ?? null : null);
      setHasMore(lastPageSize === ITEMS_PER_PAGE);
      setLoadError(null);
    } catch (error) {
      if (isCurrent()) {
        setLoadError(error instanceof Error ? error.message : 'Falha ao carregar galeria');
      }
    } finally {
      if (isCurrent()) { loadingRef.current = false; setLoadingMore(false); }
    }
  }, [eventId]);

  useEffect(() => {
    generationRef.current++;
    loadingRef.current = false;
    mediaRef.current = [];
    offsetRef.current = 0;
    setFetchedMedia([]);
    setSelectedMedia(null);
    setShowSlideshow(false);
    setPickerOpen(null);
    setLoadError(null);
    setHasMore(true);
    try { setReactions(JSON.parse(localStorage.getItem(`lume-rx-${eventId}`) ?? '{}')); }
    catch { setReactions({}); }
    void fetchMedia(false);
    const timer = window.setInterval(() => { void fetchMedia(false); }, 60000);
    return () => { generationRef.current++; window.clearInterval(timer); };
  }, [fetchMedia, eventId]);

  const loadMore = useCallback(() => {
    if (hasMore) void fetchMedia(true);
  }, [hasMore, fetchMedia]);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !hasMore || loadError) return;

    const loadMoreRef = { current: loadMore };
    loadMoreRef.current = loadMore;

    const observer = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) loadMoreRef.current(); },
      { rootMargin: '300px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMore, loadMore, loadError, fetchedMedia.length]);

  const downloadMedia = async (item: MediaItem) => {
    try {
      const response = await fetch(item.data);
      if (!response.ok) throw new Error('Falha ao buscar mídia');
      const blob = await response.blob();
      const mime = blob.type.split(';')[0].toLowerCase();
      const ext = ({ 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif', 'video/webm': '.webm', 'video/mp4': '.mp4', 'video/quicktime': '.mov' } as Record<string, string>)[mime] ?? '.bin';
      const fileName = `photobooth-${item.type}-${new Date(item.timestamp).toISOString()}${ext}`;
      const file = new File([blob], fileName, { type: blob.type });

      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        try { await navigator.share({ files: [file], title: 'Momento Capturado' }); return; } catch { /* fallback */ }
      }
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url; link.download = fileName;
      document.body.appendChild(link); link.click();
      document.body.removeChild(link); URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Erro ao baixar mídia:', err instanceof Error ? err.message : err);
    }
  };

  const shareMedia = async (item: MediaItem) => {
    if (!navigator.share) {
      // Fallback: copy URL to clipboard
      try { await navigator.clipboard.writeText(item.data); toast('Link copiado!'); } catch { /* noop */ }
      return;
    }
    try {
      await navigator.share({ title: 'Momento capturado ✨', url: item.data });
    } catch { /* user cancelled */ }
  };

  const formatDate = (timestamp: number) =>
    new Date(timestamp).toLocaleString('pt-BR', { hour: '2-digit', minute: '2-digit' });

  const retryNotice = loadError && <div role="alert" className="p-4 text-center"><p>{loadError}</p><Button onClick={() => void fetchMedia(false)} disabled={loadingMore}>Tentar novamente</Button></div>;

  if (media.length === 0) {
    return (
      <div className="text-center py-16 px-4">
        {retryNotice}
        {loadingMore && <p role="status">Carregando galeria...</p>}
        <div className="w-32 h-32 mx-auto mb-6 rounded-full flex items-center justify-center"
          style={{ background: `linear-gradient(to bottom right, var(--theme-light, #F5F3FF), var(--theme-accent, #DDD6FE))` }}>
          <Heart className="w-16 h-16" style={{ color: 'var(--theme-secondary, #C084FC)' }} />
        </div>
        <h3 className="text-xl font-display font-semibold mb-2" style={{ color: 'var(--theme-primary, #8B5CF6)' }}>
          Galeria de Memórias
        </h3>
        <p className="max-w-sm mx-auto" style={{ color: 'var(--theme-primary, #8B5CF6)' }}>
          As fotos e vídeos capturados aparecerão aqui para todos os convidados verem
        </p>
      </div>
    );
  }

  return (
    <div className="py-8">
      {retryNotice}
      <div className="text-center mb-8 relative">
        <h2 className="text-3xl font-display font-semibold mb-2" style={{ color: 'var(--theme-primary, #8B5CF6)' }}>
          Galeria de Memórias
        </h2>
        <p style={{ color: 'var(--theme-primary, #8B5CF6)' }}>
          {media.length} {media.length === 1 ? 'momento capturado' : 'momentos capturados'}
        </p>

        <button
          onClick={() => setShowSlideshow(true)}
          title="Apresentar no Telão"
          className="absolute right-0 top-1/2 -translate-y-1/2 flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg opacity-30 hover:opacity-80 transition-opacity duration-200"
          style={{ color: 'var(--theme-primary, #8B5CF6)', border: '1px solid var(--theme-accent, #DDD6FE)' }}
        >
          <Tv className="w-3.5 h-3.5" />
          <span className="text-xs font-medium">Telão</span>
        </button>
      </div>

      {/* Photo grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-4">
        {media.map((item) => (
          <div
            key={item.id}
            className="relative aspect-square group cursor-pointer rounded-lg overflow-hidden bg-gray-100 hover:scale-105 transition-all duration-300 romantic-glow"
          >
            <button type="button" className="absolute inset-0 z-10 rounded-lg focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-purple-500" aria-label={`Abrir ${item.type === 'photo' ? 'foto' : 'vídeo'} de ${formatDate(item.timestamp)}`} onClick={event => { triggerRef.current = event.currentTarget; setSelectedMedia(item); }} />
            {item.type === 'photo' ? (
              <img loading="lazy" decoding="async" src={item.data} alt="Momento capturado" className="w-full h-full object-cover" />
            ) : (
              <video preload="none" src={item.data} className="w-full h-full object-cover" muted />
            )}

            <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center">
              <div className="text-white text-center">
                <p className="text-xs font-medium">{item.type === 'photo' ? '📸' : '🎥'}</p>
                <p className="text-xs">{formatDate(item.timestamp)}</p>
              </div>
            </div>

            {/* Reaction button */}
            <div className="absolute top-2 right-2 z-20" onClick={e => e.stopPropagation()}>
              {pickerOpen === item.id ? (
                <div className="flex gap-0.5 bg-white/95 backdrop-blur-sm rounded-full shadow-lg px-1.5 py-1">
                  {REACTIONS.map(emoji => (
                    <button
                      key={emoji}
                      onClick={() => handleReaction(item.id, emoji)}
                      className={`w-7 h-7 text-sm flex items-center justify-center rounded-full transition-all hover:bg-gray-100 ${reactions[item.id] === emoji ? 'bg-gray-100 scale-110' : ''}`}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              ) : (
                <button
                  aria-label="Escolher reação"
                  onClick={() => setPickerOpen(item.id)}
                  className="w-8 h-8 bg-white/90 backdrop-blur-sm rounded-full flex items-center justify-center hover:bg-white transition-all shadow-sm text-sm"
                >
                  {reactions[item.id] ?? '🤍'}
                </button>
              )}
            </div>

            {item.type === 'video' && (
              <div className="absolute bottom-2 left-2 bg-black/70 rounded px-2 py-1">
                <span className="text-white text-xs">▶️</span>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Infinite scroll: spinner + sentinel */}
      {loadingMore && (
        <div className="flex items-center justify-center gap-2 py-6">
          <Loader2 className="w-4 h-4 animate-spin" style={{ color: 'var(--theme-secondary, #C084FC)' }} />
          <span className="text-sm font-medium" style={{ color: 'var(--theme-secondary, #C084FC)' }}>
            Carregando mais...
          </span>
        </div>
      )}
      {/* Invisible sentinel triggers next load */}
      {hasMore && <div ref={sentinelRef} className="h-4" />}

      {showSlideshow && (
        <Slideshow media={media} eventName={eventName} onClose={() => setShowSlideshow(false)} />
      )}

      {/* Lightbox */}
      <Dialog open={!!selectedMedia} onOpenChange={open => { if (!open) setSelectedMedia(null); }}>
        {selectedMedia && <DialogContent aria-describedby={undefined} onCloseAutoFocus={event => { event.preventDefault(); triggerRef.current?.focus(); }} className="max-w-4xl max-h-[90dvh] overflow-y-auto p-0 rounded-2xl">
          <DialogTitle className="sr-only">Momento capturado</DialogTitle>
              {selectedMedia.type === 'photo' ? (
                <img
                  src={selectedMedia.data} alt="Momento capturado"
                  className="w-full h-auto max-h-[70vh] object-contain cursor-pointer"
                  onClick={() => setSelectedMedia(null)}
                />
              ) : (
                <video src={selectedMedia.data} controls autoPlay className="w-full h-auto max-h-[70vh] object-contain" />
              )}

              <div className="px-5 py-4 flex flex-wrap gap-2 items-center justify-between">
                <p className="text-sm text-gray-500 font-medium">
                  {formatDate(selectedMedia.timestamp)}
                </p>

                <div className="flex items-center gap-1">
                  {/* Reactions */}
                  <div className="flex items-center gap-0.5 mr-2">
                    {REACTIONS.map(emoji => (
                      <button
                        key={emoji}
                        onClick={() => handleReaction(selectedMedia.id, emoji)}
                        className={`w-9 h-9 text-lg flex items-center justify-center rounded-xl transition-all ${reactions[selectedMedia.id] === emoji ? 'bg-gray-100 scale-110' : 'hover:bg-gray-50'}`}
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>

                  {/* Share */}
                  {(navigator.share || navigator.clipboard) && (
                    <Button
                      aria-label="Compartilhar mídia"
                      onClick={() => shareMedia(selectedMedia)}
                      variant="ghost" size="sm"
                      className="flex items-center gap-1.5 text-gray-600"
                    >
                      <Share2 className="w-4 h-4" />
                      <span className="text-sm font-medium hidden sm:inline">Compartilhar</span>
                    </Button>
                  )}

                  {/* Download */}
                  <Button
                    aria-label="Baixar mídia"
                    onClick={() => downloadMedia(selectedMedia)}
                    variant="ghost" size="sm"
                    className="flex items-center gap-1.5 text-gray-600"
                  >
                    <Download className="w-4 h-4" />
                    <span className="text-sm font-medium hidden sm:inline">Baixar</span>
                  </Button>
                </div>
              </div>
        </DialogContent>}
      </Dialog>
    </div>
  );
};

export default Gallery;
