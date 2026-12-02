-- Ticket chat: attachments and private image storage.
-- Run once in Supabase SQL Editor after 001_initial_schema.sql.

ALTER TABLE public.ticket_messages
  ADD COLUMN IF NOT EXISTS attachments jsonb NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE public.ticket_messages
  ALTER COLUMN body DROP NOT NULL;

ALTER TABLE public.ticket_messages
  DROP CONSTRAINT IF EXISTS ticket_messages_body_check;

ALTER TABLE public.ticket_messages
  ADD CONSTRAINT ticket_messages_body_or_attachments_check
  CHECK (
    (char_length(coalesce(body, '')) BETWEEN 1 AND 5000)
    OR
    (jsonb_typeof(attachments) = 'array' AND jsonb_array_length(attachments) BETWEEN 1 AND 5)
  );

-- Private bucket: files are served only through short-lived signed URLs.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('ticket-attachments', 'ticket-attachments', false, 5242880,
        ARRAY['image/jpeg','image/png','image/webp','image/gif','image/avif'])
ON CONFLICT (id) DO UPDATE
SET public = false,
    file_size_limit = 5242880,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Ticket participants can view attachments" ON storage.objects;
CREATE POLICY "Ticket participants can view attachments"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'ticket-attachments'
  AND EXISTS (
    SELECT 1 FROM public.tickets t
    WHERE t.id::text = (storage.foldername(name))[1]
      AND (t.user_id = auth.uid() OR public.has_staff_role())
  )
);

DROP POLICY IF EXISTS "Ticket participants can upload attachments" ON storage.objects;
CREATE POLICY "Ticket participants can upload attachments"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'ticket-attachments'
  AND EXISTS (
    SELECT 1 FROM public.tickets t
    WHERE t.id::text = (storage.foldername(name))[1]
      AND (t.user_id = auth.uid() OR public.has_staff_role())
  )
  AND lower(storage.extension(name)) IN ('jpg','jpeg','png','webp','gif','avif')
);


DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'ticket_messages'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.ticket_messages;
  END IF;
END $$;

GRANT SELECT, INSERT ON public.ticket_messages TO authenticated;
