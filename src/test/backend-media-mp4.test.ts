import { describe, expect, it, vi } from 'vitest';
import { MAX_UPLOAD_BYTES, mediaFormat, validateMedia } from '../../supabase/functions/_shared/media-security';
vi.mock('@/lib/supabase', () => ({ supabase: { auth: { getSession: async () => ({ data: { session: null as null } }) } } }));
import { uploadEventMedia } from '../lib/eventAccess';
const enc = new TextEncoder();
function join(...parts: Uint8Array[]) { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let n = 0; for (const p of parts) { out.set(p, n); n += p.length; } return out; }
function box(type: string, ...parts: Uint8Array[]) { const data = join(...parts); const header = new Uint8Array(8); new DataView(header.buffer).setUint32(0, data.length + 8); header.set(enc.encode(type), 4); return join(header, data); }
function fixture(codec = 'avc1') {
 const config = new Uint8Array(codec === 'avc1' ? 7 : 23); config[0] = 1;
 const entry = box(codec, new Uint8Array(78), box(codec === 'avc1' ? 'avcC' : 'hvcC', config));
 const stsd = box('stsd', new Uint8Array([0,0,0,0,0,0,0,1]), entry);
 const handler = box('hdlr', new Uint8Array(8), enc.encode('vide'));
 return join(box('ftyp', enc.encode('isom'), new Uint8Array(4), enc.encode('mp42')), box('moov', box('mvhd', new Uint8Array(20)), box('trak', box('mdia', handler, box('minf', box('stbl', stsd))))), box('mdat', new Uint8Array([1,2,3])));
}
describe('MP4 container contract (synthetic boxes, not a decoder)', () => {
 it('accepts structurally bounded AVC/HEVC video with canonical metadata', () => {
  expect(validateMedia(fixture(), ' VIDEO/MP4;codecs=avc1.42E01E')).toBe('video');
  expect(validateMedia(fixture('hvc1'), 'video/mp4')).toBe('video');
  expect(mediaFormat(' VIDEO/MP4;codecs=avc1')).toEqual({ mime: 'video/mp4', extension: 'mp4' });
  expect(mediaFormat('video/webm;codecs=vp9')).toEqual({ mime: 'video/webm', extension: 'webm' });
 });
 it('rejects brand-only, truncated, oversized, wrong codec and mislabeled containers', () => {
  expect(() => validateMedia(box('ftyp', enc.encode('isom'), new Uint8Array(4)), 'video/mp4')).toThrow();
  const valid = fixture();
  expect(() => validateMedia(valid.slice(0, -1), 'video/mp4')).toThrow();
  expect(() => validateMedia(fixture('xxxx'), 'video/mp4')).toThrow();
  expect(() => validateMedia(valid, 'video/webm')).toThrow();
  expect(() => validateMedia(new Uint8Array([26,69,223,163]), 'video/mp4')).toThrow();
  expect(() => validateMedia(new Uint8Array(MAX_UPLOAD_BYTES + 1), 'video/mp4')).toThrow();
  const corrupt = valid.slice(); new DataView(corrupt.buffer).setUint32(0, 0xffffffff);
  expect(() => validateMedia(corrupt, 'video/mp4')).toThrow();
 });
 it('uploads MP4 as MP4 and rejects unknown MIME before any request', async () => {
  const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ mediaId: 'fixture' }) }); vi.stubGlobal('fetch', fetchMock);
  try {
   await uploadEventMedia('fixture', new Blob([fixture()], { type: 'video/mp4;codecs=avc1' }));
   const body = fetchMock.mock.calls[0][1].body as FormData; const file = body.get('file') as File;
   expect(file.name).toBe('upload.mp4'); expect(file.type).toBe('video/mp4');
   await expect(uploadEventMedia('fixture', new Blob(['bad'], { type: 'application/octet-stream' }))).rejects.toThrow();
   expect(fetchMock).toHaveBeenCalledTimes(1);
  } finally { vi.unstubAllGlobals(); }
 });
});
