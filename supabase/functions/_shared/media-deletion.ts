export interface DeletionJob { file_path: string; event_id: string; lease_id: string }
export interface DeletionStore {
  claim(): Promise<DeletionJob[]>;
  remove(path: string): Promise<void>;
  finish(job: DeletionJob, success: boolean): Promise<void>;
}
// Only paths captured by database triggers are accepted; never request-supplied paths.
export function validDeletionPath(job: DeletionJob): boolean {
  return /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(job.event_id)
    && job.file_path.startsWith(job.event_id + '/')
    && /^[^/\\]+$/.test(job.file_path.slice(job.event_id.length + 1))
    && [...job.file_path].every(character => character.charCodeAt(0) >= 32)
    && !['.', '..'].includes(job.file_path.slice(job.event_id.length + 1));
}
export async function cleanDeletedMedia(store: DeletionStore) {
  const jobs = await store.claim();
  let removed = 0;
  let failed = 0;
  for (const job of jobs) {
    let success = false;
    try {
      if (!validDeletionPath(job)) throw new Error('Invalid deletion path');
      await store.remove(job.file_path);
      success = true;
    } catch { failed++; }
    // A failed acknowledgement leaves the lease for retry; missing objects are safe to remove again.
    await store.finish(job, success);
    if (success) removed++;
  }
  return { removed, failed };
}
export function cleanupAuthorized(header: string | null, serviceKey: string | undefined) {
  return !!serviceKey && header === `Bearer ${serviceKey}`;
}
