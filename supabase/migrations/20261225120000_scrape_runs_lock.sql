-- Lock the run-history table: public can read it, only the service role writes.
--
-- STATUS: NOT APPLIED (written 2026-12-25). Needs Dima's explicit yes.
-- HOW TO APPLY: paste this block into the Supabase SQL editor. NEVER through
-- `supabase db push` or `supabase migration up`: the database's migration
-- history does not match this folder, and a push would also run
-- 20260623120000_race_enrichment.sql and 20260623120500_schedule_enrich.sql,
-- which must stay unapplied (AGENTS.md, "Database changes").
--
-- WHY: `scrape_runs` is the only table in the public schema with row-level
-- security off, and the public (anon) role holds INSERT, UPDATE and DELETE on
-- it. The anon key ships in the site's JavaScript. So anyone can insert a fake
-- "success" row, which would silence the Monday alarm
-- (.github/workflows/scrape-freshness.yml) and change the site's "Last updated"
-- line.
--
-- WHO KEEPS WORKING: the readers only read (site footer in app/lib/races.js,
-- the mcp function, the alarm script). The scrape-trails function writes with
-- the service role, which bypasses row-level security.

ALTER TABLE public.scrape_runs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public read scrape_runs" ON public.scrape_runs;
CREATE POLICY "Public read scrape_runs" ON public.scrape_runs FOR SELECT USING (true);
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.scrape_runs FROM anon, authenticated;

-- VERIFY by reading, never by trying a fake write:
--   select relrowsecurity from pg_class where oid = 'public.scrape_runs'::regclass;   -- true
--   select privilege_type from information_schema.role_table_grants
--    where table_schema = 'public' and table_name = 'scrape_runs' and grantee = 'anon';
--                                          -- no INSERT, UPDATE, DELETE, TRUNCATE
-- then rerun the alarm locally (exit 0):
--   SUPABASE_URL=... SUPABASE_ANON_KEY=... node scripts/check-scrape-freshness.mjs publication
--
-- ROLLBACK:
--   ALTER TABLE public.scrape_runs DISABLE ROW LEVEL SECURITY;
--   GRANT INSERT, UPDATE, DELETE, TRUNCATE ON public.scrape_runs TO anon, authenticated;
