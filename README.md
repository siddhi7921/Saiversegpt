# SaiverseGPT

Next.js 15, TypeScript, Supabase and OpenRouter multi-model AI workspace.

## Run locally
1. Install Node.js 20+ and run `npm install`.
2. Copy `.env.example` to `.env.local`; configure Supabase and OpenRouter values.
3. Apply `supabase/schema.sql`, then migrations in order.
4. Configure Supabase Auth providers; run `npm run dev`. Validate with `npm run typecheck` and `npm run build`.

## Implemented foundation
- Dark chat workspace, model selector/auto-routing, starter prompts, guest local history and three-message trial.
- Email/password and Google OAuth entry points.
- OpenRouter streaming, web search, document extraction, dynamic model catalog, memory CRUD API, RLS SQL and optional Upstash API rate limits.
- **Batch 2:** image and document uploads support PDF/TXT/MD/CSV plus PNG/JPG/JPEG/WEBP (5 MB cap), with Supabase Storage when configured and data URL fallback; chat passes vision image parts to OpenRouter. Image generation API and prompt toggle return inline images with download/regenerate actions. Browser speech recognition inserts dictated text; assistant messages support speak/stop. Compare mode streams two model responses concurrently and lets the user continue with the selected reply.

## Configuration notes
- Keep service role, OpenRouter, search, payment, and Redis secrets server-only. Configure Upstash for production rate limits.
- Optional `SUPABASE_STORAGE_BUCKET` enables persistent image uploads. Without it, images are sent as data URLs; set Storage policies before enabling untrusted uploads.
- Set `OPENROUTER_IMAGE_MODEL` to an image-capable model available for your OpenRouter account. The default is `google/gemini-2.5-flash-image`; provider availability and image response format can vary.
- Configure Supabase auth providers and apply migrations in order.

## Remaining roadmap
Full chat CRUD/public sharing, custom agent management, Canvas, production settings/checkout, MCP execution and confirmation, verified payment webhooks, and admin analytics remain to be implemented.
