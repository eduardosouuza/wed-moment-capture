import { describe, it, expect } from 'vitest';
import { MAX_UPLOAD_BYTES, validateMedia } from '../../supabase/functions/_shared/media-security';

describe('media validation', () => {
  it('accepts only supported signatures with matching MIME types', () => {
    expect(validateMedia(new Uint8Array([255,216,255,0]), 'image/jpeg')).toBe('photo');
    expect(validateMedia(new Uint8Array([26,69,223,163]), 'video/webm')).toBe('video');
  });
  it('rejects empty, oversized, HTML and mismatched files', () => {
    expect(() => validateMedia(new Uint8Array(), 'image/jpeg')).toThrow();
    expect(() => validateMedia(new Uint8Array(MAX_UPLOAD_BYTES + 1), 'image/jpeg')).toThrow();
    expect(() => validateMedia(new TextEncoder().encode('<script>alert(1)</script>'), 'image/jpeg')).toThrow();
    expect(() => validateMedia(new Uint8Array([255,216,255,0]), 'video/webm')).toThrow();
  });
});
