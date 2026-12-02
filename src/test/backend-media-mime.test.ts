import { describe, expect, it } from 'vitest';
import { validateMedia } from '../../supabase/functions/_shared/media-security';

describe('canonical upload MIME', () => {
  const webm = new Uint8Array([0x1a, 0x45, 0xdf, 0xa3]);
  it('accepts WebM codecs and case/whitespace variations', () => {
    expect(validateMedia(webm, 'video/webm;codecs=vp9,opus')).toBe('video');
    expect(validateMedia(webm, ' VIDEO/WEBM ; codecs=vp8')).toBe('video');
    expect(validateMedia(new Uint8Array([255, 216, 255]), ' IMAGE/JPEG ')).toBe('photo');
  });
  it('rejects MP4 and unknown MIME without relabeling the container', () => {
    expect(() => validateMedia(webm, 'video/mp4')).toThrow();
    expect(() => validateMedia(webm, 'application/octet-stream')).toThrow();
    expect(() => validateMedia(new Uint8Array([0, 0, 0, 24, 102, 116, 121, 112]), 'video/webm;codecs=vp9')).toThrow();
  });
});
