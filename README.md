# KNK Awadh HRMS (v0.1)

Staff app: login, punch in/out (with branch geo-fence + late marks), attendance,
leave apply/approve, staff list. Next.js 14 + Supabase.

## Environment variables (set in Vercel)
- NEXT_PUBLIC_SUPABASE_URL      – Supabase > Project Settings > API > Project URL
- NEXT_PUBLIC_SUPABASE_ANON_KEY – Supabase > Project Settings > API > anon public key

Never put the service_role key in this app.

## Database
Run in Supabase SQL Editor, in order: schema -> demo data (optional) -> knk_hrms_app_functions.sql
