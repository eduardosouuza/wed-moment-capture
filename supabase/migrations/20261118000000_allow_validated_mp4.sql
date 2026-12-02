-- Forward-only storage allowlist; event-access validates container before upload.
UPDATE storage.buckets SET allowed_mime_types = ARRAY['image/jpeg','video/webm','video/mp4'] WHERE id = 'media-bucket';
