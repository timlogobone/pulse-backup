-- Create sync_queue table for managing long-running sync jobs
CREATE TABLE public.sync_queue (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL,
  provider TEXT NOT NULL DEFAULT 'wbuy',
  date_from DATE NOT NULL,
  date_to DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending', -- pending, processing, completed, failed
  error_message TEXT,
  attempts INTEGER DEFAULT 0,
  priority INTEGER DEFAULT 0, -- Higher priority processed first
  created_at TIMESTAMPTZ DEFAULT now(),
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  
  -- Constraint to prevent duplicate pending jobs
  CONSTRAINT sync_queue_unique_pending UNIQUE (account_id, provider, date_from, date_to, status)
);

-- Enable RLS
ALTER TABLE public.sync_queue ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Account members can read sync queue"
  ON public.sync_queue
  FOR SELECT
  USING (can_access_account(account_id));

CREATE POLICY "Account members can insert sync queue"
  ON public.sync_queue
  FOR INSERT
  WITH CHECK (can_access_account(account_id));

CREATE POLICY "Account members can update sync queue"
  ON public.sync_queue
  FOR UPDATE
  USING (can_access_account(account_id));

CREATE POLICY "Account members can delete sync queue"
  ON public.sync_queue
  FOR DELETE
  USING (can_access_account(account_id));

-- Index for efficient queue processing
CREATE INDEX idx_sync_queue_pending 
  ON public.sync_queue (status, priority DESC, created_at ASC) 
  WHERE status = 'pending';

CREATE INDEX idx_sync_queue_account 
  ON public.sync_queue (account_id, provider);

-- Function to get next pending job (for edge function to use with service role)
CREATE OR REPLACE FUNCTION public.get_next_sync_job()
RETURNS TABLE (
  id UUID,
  account_id UUID,
  provider TEXT,
  date_from DATE,
  date_to DATE
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  job_id UUID;
BEGIN
  -- Select and lock the next pending job
  SELECT sq.id INTO job_id
  FROM sync_queue sq
  WHERE sq.status = 'pending'
  ORDER BY sq.priority DESC, sq.created_at ASC
  LIMIT 1
  FOR UPDATE SKIP LOCKED;
  
  IF job_id IS NULL THEN
    RETURN;
  END IF;
  
  -- Mark as processing
  UPDATE sync_queue sq
  SET status = 'processing', 
      started_at = now(), 
      attempts = sq.attempts + 1
  WHERE sq.id = job_id;
  
  -- Return the job
  RETURN QUERY
  SELECT sq.id, sq.account_id, sq.provider, sq.date_from, sq.date_to
  FROM sync_queue sq
  WHERE sq.id = job_id;
END;
$$;

-- Function to mark job as completed
CREATE OR REPLACE FUNCTION public.complete_sync_job(_job_id UUID, _success BOOLEAN, _error TEXT DEFAULT NULL)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE sync_queue
  SET 
    status = CASE WHEN _success THEN 'completed' ELSE 'failed' END,
    completed_at = now(),
    error_message = _error
  WHERE id = _job_id;
END;
$$;