# SaiverseGPT

Next.js 15, TypeScript, Supabase and OpenRouter multi-model AI workspace.

## Run locally
1. Install Node.js 20+ and run `npm install`.
2. Copy `.env.example` to `.env.local`; configure Supabase and OpenRouter values.
3. Apply `supabase/schema.sql`, then migrations in order (`002_v2_upgrades.sql`, `003_chat_sharing.sql`).
4. Configure Google OAuth and email/password providers in Supabase Auth; set callback URL to `/auth/callback`.
5. Run `npm run dev`; `npm run typecheck` and `npm run build` are available for validation.

## Implemented
- Chat interface, model selection/auto-routing, starter prompts, and guest local history with a three-message trial.
- Email/password and Google OAuth entry points.
- OpenRouter streaming, web search, document extraction, dynamic model catalog, and memory CRUD API.
- Supabase schema with RLS, daily quota RPC, V2 memory/MCP/transaction schema, and optional Upstash API rate limits.
- **Batch 1 complete:** signed-in conversation creation, history load, title search, rename, pin/unpin, delete, public read-only sharing and clone-to-account flow; guest history migration after login; first-response title generation; built-in/custom agent selection and creation; code/HTML/Markdown Canvas with sandbox preview, resize, copy and download; every-third-user-turn durable fact extraction and memory prompt injection; unified theme/memory/billing settings and Free/Pro/Credit Pack upgrade UI.

## Configuration and deployment notes
- Keep service role, OpenRouter, search, payment, and Redis secrets server-only.
- Configure Upstash in production. Rate limiting is optional when no credentials are configured and returns an error if configured Redis is unreachable.
- Configure Supabase auth providers and apply migrations in order. Public sharing policies allow anonymous reads only for conversations explicitly marked public.
- The Upgrade UI calls `/api/billing/checkout`; payment provider checkout/webhooks remain dependent on the billing implementation and provider credentials.

## Remaining roadmap
Side-by-side model streaming, voice/TTS, image generation and vision storage, MCP execution/confirmation, automated payment checkout/webhooks, and admin analytics remain to be implemented.
