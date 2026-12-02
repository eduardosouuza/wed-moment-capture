import { describe, expect, it, vi } from 'vitest';
import { cleanDeletedMedia, cleanupAuthorized, validDeletionPath } from '../../supabase/functions/_shared/media-deletion';
const event = '20000000-0000-0000-0000-000000000001';
const job = { event_id: event, file_path: `${event}/photo.jpg`, lease_id: 'lease' };
describe('deletion worker with mocked Storage, no network', () => {
  it('requires exact server credential and rejects absent credentials', () => {
    expect(cleanupAuthorized(null, undefined)).toBe(false);
    expect(cleanupAuthorized('Bearer user', 'server')).toBe(false);
    expect(cleanupAuthorized('Bearer server', 'server')).toBe(true);
  });
  it('removes only the captured path and acknowledges success', async () => {
    const remove = vi.fn().mockResolvedValue(undefined), finish = vi.fn().mockResolvedValue(undefined);
    expect(await cleanDeletedMedia({ claim: async () => [job], remove, finish })).toEqual({ removed: 1, failed: 0 });
    expect(remove).toHaveBeenCalledWith(job.file_path);
    expect(finish).toHaveBeenCalledWith(job, true);
  });
  it('retains failed work for retry; missing objects are idempotent success', async () => {
    const remove = vi.fn().mockRejectedValueOnce(new Error('Storage unavailable')).mockResolvedValue(undefined);
    const finish = vi.fn().mockResolvedValue(undefined);
    const store = { claim: async () => [job], remove, finish };
    expect(await cleanDeletedMedia(store)).toEqual({ removed: 0, failed: 1 });
    expect(finish).toHaveBeenLastCalledWith(job, false);
    expect(await cleanDeletedMedia(store)).toEqual({ removed: 1, failed: 0 });
  });
  it.each(['../escape', `${event}/../escape`, `${event}/..`, `${event}/a\\b`, 'other/file.jpg'])('rejects unsafe path %s before Storage', async path => {
    const invalid = { ...job, file_path: path }, remove = vi.fn(), finish = vi.fn();
    expect(validDeletionPath(invalid)).toBe(false);
    await cleanDeletedMedia({ claim: async () => [invalid], remove, finish });
    expect(remove).not.toHaveBeenCalled();
    expect(finish).toHaveBeenCalledWith(invalid, false);
  });
  it('does not hide acknowledgement failures; lease allows replay', async () => {
    await expect(cleanDeletedMedia({ claim: async () => [job], remove: async () => {}, finish: async () => { throw new Error('db'); } })).rejects.toThrow('db');
  });
});
