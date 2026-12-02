# SaiverseGPT

A Next.js 15, TypeScript, Supabase and OpenRouter starter for a multi-model AI workspace. The repository was empty, so this commit establishes the application foundation and core chat flows.

## Run locally

1. Install Node.js 20+ and run `npm install`.
2. Copy `.env.example` to `.env.local`; configure Supabase and OpenRouter values.
3. Run `supabase/schema.sql`, then `supabase/migrations/002_v2_upgrades.sql` in the Supabase SQL editor.
4. Configure Google OAuth and email/password providers in Supabase Auth; set the callback URL to `/auth/callback`.
5. Run `npm run dev`. `npm run typecheck` and `npm run build` are available for validation.

## Implemented foundation

- Dark chat workspace with starter prompts, model selector/auto-routing, local guest history and a three-message guest limit.
- Email/password and Google OAuth sign-in entry points.
- OpenRouter streaming chat endpoint, basic web-search tool, server-side document extraction (TXT/MD/CSV/PDF), and dynamic model catalog.
- Base V1 database schema with RLS and a server-checked daily quota RPC; V2 memory/MCP/transactions tables and message metadata migration.
- Memory CRUD API and optional Upstash rate limiting for API routes.

## Configuration and deployment notes

- Do not expose service-role, OpenRouter, search, payment, or Redis secrets to browser code.
- For production, configure Upstash; the rate limiter fails open only when credentials are absent, and returns 503 when configured Redis is unreachable.
- Configure Supabase Storage buckets and policies before adding image uploads. Payment provider webhooks require provider-specific signature verification and idempotent fulfillment before enabling billing.
- Supabase migrations must be applied in order. The API persists assistant token totals only when a valid signed-in user is present; conversation creation, attachment of persisted messages, and guest-history migration are additional work before multi-device persistence.

## Scope

This establishes the V1/V2 foundation, not every item in the supplied roadmap. Side-by-side streaming, voice/TTS, image generation/vision uploads, MCP execution/confirmation, automated payment checkout/webhooks, admin analytics, automated memory extraction, full chat CRUD/sharing, and a production upgrade/settings UI are not yet implemented. In particular, do not treat billing or MCP tables as enabled billing/tool execution; their trusted server workflows still need implementation and review.
