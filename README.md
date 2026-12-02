# SaiverseGPT

Next.js 15, strict TypeScript, Supabase Auth/PostgreSQL and OpenRouter-powered multi-model workspace.

## Local setup
1. Install Node.js 20+ and run `npm install`.
2. Copy `.env.example` to `.env.local`; set Supabase URL/anon key, service-role key, and OpenRouter API key. Configure optional Tavily and Upstash credentials.
3. Apply `supabase/schema.sql` and each migration in `supabase/migrations/` in filename order. Enable email/password and Google OAuth in Supabase Auth; set `/auth/callback` as the OAuth callback.
4. Configure payments only when ready: Stripe secret/webhook secrets and Price IDs; Razorpay key ID/secret and webhook secret. Point provider webhook endpoints to `/api/webhooks/stripe` and `/api/webhooks/razorpay`. Use HTTPS in production.
5. Set comma-separated administrator email addresses in `ADMIN_EMAILS`. Configure a public HTTPS MCP endpoint; MCP connections are restricted to Pro accounts.
6. Run `npm run dev`. Check with `npm run typecheck` and `npm run build`.

## Platform capabilities
- Chat interface, Fast/Pro model selection and auto-router, conversation persistence, search, sharing, guest trial, title generation, built-in/custom agents and Canvas artifacts.
- TXT/Markdown/CSV/PDF and image uploads, live web search and deep research, saved cross-chat memory, voice input and read-aloud, model catalog and comparison.
- Settings for theme, memory, billing and MCP endpoints. MCP servers use Streamable HTTP JSON-RPC; tools are listed per connection and external/mutating actions require an explicit approval step before execution.
- Daily quota and optional Upstash rate limiting. Stripe Checkout and Razorpay order creation are backed by signed webhooks with idempotent transaction insertion; profile plans/credits update on successful payment.
- Server-protected `/admin` metrics for users, Pro accounts, recent messages, paid transaction revenue, and token totals grouped by model.

## Payment notes
- Set `STRIPE_PRO_PRICE_ID` and `STRIPE_CREDITS_PRICE_ID` to active Stripe Price IDs. Pro checkout uses Stripe subscription mode; credits checkout uses one-time payment mode.
- Razorpay orders are created in INR (amounts in paise), configured by `RAZORPAY_PRO_AMOUNT_PAISE` and `RAZORPAY_CREDITS_AMOUNT_PAISE`. Complete provider-side checkout using returned session/order details.
- `CREDIT_PACK_CREDITS` sets credit top-up quantity. Configure webhook signing secrets; webhook handlers validate signatures before applying changes.
- Webhook fulfillment records a unique provider payment/session ID. Configure the Supabase migration for transactions and keep the service-role key server-only.

## MCP security notes
- MCP endpoints must be public HTTPS URLs; endpoints are user-owned and only Pro users may add them. Do not configure internal/private endpoints.
- Execution API re-reads connection ownership and active status for every request. Tools are classified using MCP annotations; tools without an explicit read-only annotation require approval. Store no bearer token unless an authenticated/secret-management workflow is configured.

## Environment variables
See `.env.example`. Never expose service-role, payment, AI provider, or Redis secrets to client-side code.
