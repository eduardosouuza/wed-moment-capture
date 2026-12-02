export const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;
// Bounded ISO-BMFF box walk: reject truncated/overflowing boxes and require
// an MP4 brand, a video track, movie metadata and non-empty media payload.
function validMp4(bytes: Uint8Array): boolean {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const text = (start: number) => String.fromCharCode(...bytes.subarray(start, start + 4));
  let budget = 10000;
  type Box = { type: string; start: number; end: number };
  function boxes(start: number, end: number): Box[] {
    const result: Box[] = [];
    while (start < end) {
      if (--budget < 0 || end - start < 8) throw new Error('Invalid MP4 boxes');
      let size = view.getUint32(start); let header = 8;
      const type = text(start + 4);
      if (size === 1) {
        if (end - start < 16) throw new Error('Invalid MP4 size');
        const big = view.getBigUint64(start + 8);
        if (big > BigInt(end - start)) throw new Error('Invalid MP4 size');
        size = Number(big); header = 16;
      } else if (size === 0) size = end - start;
      if (size < header || size > end - start) throw new Error('Invalid MP4 size');
      result.push({ type, start: start + header, end: start + size }); start += size;
    }
    return result;
  }
  try {
    const top = boxes(0, bytes.length);
    const ftyp = top[0];
    if (!ftyp || ftyp.type !== 'ftyp' || ftyp.end - ftyp.start < 8 || (ftyp.end - ftyp.start) % 4) return false;
    const brands = [text(ftyp.start)];
    for (let p = ftyp.start + 8; p < ftyp.end; p += 4) brands.push(text(p));
    if (!brands.some(b => ['isom', 'iso2', 'iso5', 'iso6', 'mp41', 'mp42', 'avc1', 'M4V '].includes(b))) return false;
    const movie = top.find(b => b.type === 'moov');
    if (!movie || !top.some(b => b.type === 'mdat' && b.end > b.start)) return false;
    const children = boxes(movie.start, movie.end);
    if (!children.some(b => b.type === 'mvhd' && b.end - b.start >= 20)) return false;
    return children.filter(b => b.type === 'trak').some(track => {
      const mdia = boxes(track.start, track.end).find(b => b.type === 'mdia');
      if (!mdia) return false;
      const media = boxes(mdia.start, mdia.end);
      const handler = media.find(b => b.type === 'hdlr');
      const minf = media.find(b => b.type === 'minf');
      if (!handler || handler.end - handler.start < 12 || text(handler.start + 8) !== 'vide' || !minf) return false;
      const stbl = boxes(minf.start, minf.end).find(b => b.type === 'stbl');
      if (!stbl) return false;
      const stsd = boxes(stbl.start, stbl.end).find(b => b.type === 'stsd');
      if (!stsd || stsd.end - stsd.start < 8) return false;
      const entries = boxes(stsd.start + 8, stsd.end);
      if (entries.length !== view.getUint32(stsd.start + 4)) return false;
      return entries.some(entry => {
        if (!['avc1', 'avc3', 'hvc1', 'hev1'].includes(entry.type) || entry.end - entry.start < 78) return false;
        return boxes(entry.start + 78, entry.end).some(config =>
          config.type === (entry.type.startsWith('avc') ? 'avcC' : 'hvcC') &&
          config.end - config.start >= (entry.type.startsWith('avc') ? 7 : 23) && bytes[config.start] === 1);
      });
    });
  } catch { return false; }
}
export function mediaFormat(mime: string) {
  const base = mime.split(';')[0].trim().toLowerCase();
  if (base === 'image/jpeg') return { mime: base, extension: 'jpg' };
  if (base === 'video/webm') return { mime: base, extension: 'webm' };
  if (base === 'video/mp4') return { mime: base, extension: 'mp4' };
  throw new Error('Unsupported media format');
}
export function validateMedia(bytes: Uint8Array, mime: string): 'photo' | 'video' {
  mime = mime.split(';')[0].trim().toLowerCase();
  if (!bytes.length || bytes.length > MAX_UPLOAD_BYTES) throw new Error('Arquivo excede o limite de 20 MB.');
  if (mime === 'image/jpeg' && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'photo';
  if (mime === 'video/webm' && bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) return 'video';
  if (mime === 'video/mp4' && validMp4(bytes)) return 'video';
  throw new Error('Envie uma foto JPEG ou vídeo WebM ou MP4 válido.');
}
export async function sha256(value: string): Promise<string> {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join('');
}
