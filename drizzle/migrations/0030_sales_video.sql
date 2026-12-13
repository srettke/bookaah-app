-- 0030: the video text in the Sales area (13 Dec 2026). Leads who haven't replied or registered
-- 24 hours after their first text get one text with their personal video link,
-- bookaah.com/v/<code> (video_sent_at); a tap on it is recorded (video_clicked_at).
ALTER TABLE public.sales_leads
  ADD COLUMN IF NOT EXISTS video_sent_at timestamptz,
  ADD COLUMN IF NOT EXISTS video_clicked_at timestamptz;
CREATE INDEX IF NOT EXISTS sales_leads_video_idx ON public.sales_leads (sent_at)
  WHERE status = 'sent' AND video_sent_at IS NULL;
