# SaiverseGPT

SaiverseGPT is a full-stack AI chat workspace built with Next.js 15, React 19, strict TypeScript, Supabase, and OpenRouter. It combines multi-model conversations with web research, document and image analysis, voice features, persistent memory, custom agents, Canvas-style artifacts, MCP tool execution, sharing, usage limits, payments, and administrator analytics.

Repository: https://github.com/siddhi7921/Saiversegpt

## Project overview

The application supports the complete lifecycle of an AI workspace:

- Users authenticate and receive a persistent profile.
- A Fast or Pro model is selected manually or routed automatically.
- Prompts, history, attachments, citations, tool activity, and generated images are persisted with each conversation.
- Usage is controlled with quotas, credits, optional Upstash rate limiting, and Pro-only model access.
- External tools can be connected through public HTTPS MCP endpoints.
- Conversations can be shared through public links.
- Stripe and Razorpay fulfill subscriptions and credit purchases through signed webhooks.
- Administrators can monitor users, revenue, messages, token totals, and account activity.

## Core features

### Multi-model chat

- Gemini 2.5 Flash and GPT-4o mini are available in the Fast tier.
- Claude 3.7 Sonnet, GPT-4o, and DeepSeek R1 are available to Pro accounts or credit-enabled users.
- Automatic routing sends long or complex prompts to Claude 3.7 Sonnet and simpler prompts to Gemini 2.5 Flash.
- Responses are streamed to the browser through the Vercel AI SDK.
- Prompts, assistant responses, model identity, token counts, citations, tool calls, and generated images can be stored.

### Conversations and account data

- Create, rename, pin, delete, and search conversations.
- Persist chat history in Supabase PostgreSQL.
- Share selected conversations through public read-only links.
- Generate conversation titles automatically.
- Guest users receive a limited trial experience.
- Saved cross-chat memories are injected into later prompts.
- Profile settings support theme, memory, account, billing, and MCP preferences.

### Agents and Canvas

- Use built-in system agents or create custom agents with names, descriptions, icons, and system prompts.
- Custom agents belong to the owning user and cannot be modified by other users.
- Canvas components provide artifact-oriented document and code presentation within the chat experience.

### Documents, images, search, and voice

- Upload TXT, Markdown, CSV, PDF, and image inputs.
- PDF text is extracted for use as chat context.
- Analyze up to four images per request.
- Run live web search or deeper multi-step research through Tavily.
- Generate images through a dedicated API route.
- Accept voice input and read assistant responses aloud.
- Build model comparison and catalog experiences in the client.

### MCP tool execution

- Pro users can register public Streamable HTTP MCP endpoints.
- MCP endpoints use JSON-RPC 2025-03-26 and support `tools/list` and `tools/call`.
- HTTPS endpoints, public hosts, and non-local destinations are required.
- Connections are verified for ownership and active status on every execution request.
- Tools marked read-only can execute directly.
- Tools without a read-only annotation, or tools marked destructive or open-world, require explicit user approval.
- Bearer tokens are not stored by default unless a separate authenticated secret-management workflow is configured.

### Billing and quotas

- Free accounts start with 10 credits and a rolling daily limit of 20 messages.
- Pro accounts are exempt from the free daily message limit.
- Stripe supports monthly Pro checkout and one-time credit packs.
- Razorpay supports INR Pro and credit-pack orders.
- Signed Stripe and Razorpay webhooks validate provider events before changing account state.
- Fulfillment is idempotent through unique provider payment or session identifiers.
- Providers update profile plans and credits only after successful payment.

### Administration

The protected `/admin` route reports:

- Total users and Pro accounts.
- Recent messages.
- Paid transaction revenue.
- Token totals grouped by model.
- Recent transaction and account activity.

## Technology stack

| Area | Technology |
| --- | --- |
| Framework | Next.js 15 App Router |
| UI | React 19 and TypeScript |
| Styling | Tailwind CSS |
| AI provider | OpenRouter |
| AI streaming | Vercel AI SDK |
| Authentication | Supabase Auth |
| Database | Supabase PostgreSQL |
| File and attachment handling | Supabase-backed API and client uploads |
| Rate limiting | Upstash Redis or in-memory fallback |
| Web research | Tavily |
| Payments | Stripe and Razorpay |
| Tool protocol | Streamable HTTP MCP JSON-RPC |
| Icons | Lucide React |
| Markdown | React Markdown, GFM, KaTeX |

## Application structure

```text
src/
├── app/
│   ├── (auth)/                 Email/password and OAuth login
│   ├── (chat)/                 Main chat and conversation routes
│   ├── admin/                  Administrator analytics
│   ├── api/                    Server routes and provider integrations
│   ├── auth/                   OAuth callback handling
│   ├── share/                  Public shared conversation views
│   ├── globals.css             Global application styles
│   └── layout.tsx              Root application layout
├── components/
│   ├── canvas/                 Canvas and artifact components
│   ├── chat/                   Composer, messages, sharing, and tool cards
│   └── modals/                 Agents, MCP, settings, and upgrade dialogs
├── lib/
│   ├── ai/                     Models, routing, agents, and MCP client
│   ├── supabase/               Browser, server, and admin clients
│   ├── api-rate-limit.ts       API and chat request limiting
│   └── rate-limit.ts           General rate-limit helpers
└── types/
    └── database.ts             Shared database-facing types

supabase/
├── schema.sql                  Core schema, RLS policies, and account trigger
└── migrations/
    ├── 002_v2_upgrades.sql     Memory, MCP, transactions, and rich message fields
    └── 003_chat_sharing.sql    Public conversation read policies
```

## Main routes

| Route | Purpose |
| --- | --- |
| `/` | Main workspace and new-chat experience |
| `/c/[id]` | Persistent conversation workspace |
| `/login` | Email/password and Google authentication |
| `/auth/callback` | Supabase OAuth callback |
| `/share/[id]` | Public shared conversation view |
| `/admin` | Server-protected analytics dashboard |
| `/api/chat` | Streaming model responses and optional web tools |
| `/api/conversations` | Create and list conversations |
| `/api/conversations/[id]` | Read or update a conversation |
| `/api/upload` | Document and attachment processing |
| `/api/models` | Available model catalog |
| `/api/memory` | Saved cross-chat memories |
| `/api/mcp` | Register and list MCP connections |
| `/api/mcp/[id]` | List or execute tools on a connection |
| `/api/image` | Image generation |
| `/api/title` | Automatic conversation title generation |
| `/api/billing/checkout` | Stripe and Razorpay checkout sessions |
| `/api/webhooks/stripe` | Signed Stripe payment fulfillment |
| `/api/webhooks/razorpay` | Signed Razorpay payment fulfillment |
| `/api/settings/usage` | Usage and quota information |

## Database design

The Supabase schema uses Row Level Security for user-owned data.

### Core tables

- `profiles`: profile identity, plan tier, credits, daily usage, and quota reset time.
- `agents`: built-in and user-created agents with system prompts and icons.
- `conversations`: chat titles, selected model, agent, pin state, public state, and ownership.
- `messages`: roles, content, model, token counts, attachments, citations, tool calls, and generated images.

### V2 tables

- `user_memories`: cross-chat facts and preferences owned by a user.
- `mcp_connections`: MCP names, URLs, optional secret fields, activation state, and ownership.
- `transactions`: provider payment identifiers, plans, currency, amount, status, and ownership.

### V2 message fields

- `citations`: web or research sources associated with a response.
- `tool_calls`: MCP or built-in tool activity associated with a response.
- `generated_images`: generated image references associated with a response.

### Database behavior

- New authenticated users automatically receive a profile row.
- Users can manage only their own profile, agents, conversations, memories, and MCP connections.
- Free users receive at most 20 counted messages per local day.
- Pro users bypass the free message limit.
- Public sharing is implemented with public-read RLS policies on public conversations and their messages.
- Transaction payment identifiers are unique, preventing duplicate payment fulfillment.

## Environment configuration

Copy `.env.example` to `.env.local`, then configure the variables below.

### Supabase and AI

```text
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
OPENROUTER_API_KEY=
```

- `NEXT_PUBLIC_SUPABASE_URL`: public Supabase project URL.
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`: browser-safe Supabase anonymous key.
- `SUPABASE_SERVICE_ROLE_KEY`: server-only key used for privileged operations.
- `OPENROUTER_API_KEY`: server-only OpenRouter credential.

### Optional services

```text
TAVILY_API_KEY=
UPSTASH_REDIS_REST_URL=
UPSTASH_REDIS_REST_TOKEN=
```

Tavily enables live web search and deep research. Upstash Redis enables distributed API rate limiting; the application may use a fallback limiter when it is not configured.

### Stripe

```text
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=
STRIPE_PRO_PRICE_ID=
STRIPE_CREDITS_PRICE_ID=
```

The Pro price should use subscription mode. The credits price should use one-time payment mode.

### Razorpay

```text
RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=
RAZORPAY_WEBHOOK_SECRET=
RAZORPAY_PRO_AMOUNT_PAISE=99900
RAZORPAY_CREDITS_AMOUNT_PAISE=19900
CREDIT_PACK_CREDITS=100
```

Amounts are configured in paise. `CREDIT_PACK_CREDITS` controls the credits awarded after successful fulfillment.

### Administration

```text
ADMIN_EMAILS=
```

Provide a comma-separated list of administrator email addresses.

## Local setup

Requirements:

- Node.js 20 or newer
- npm
- A Supabase project
- OpenRouter API access
- Optional Tavily, Upstash, Stripe, and Razorpay accounts

Steps:

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy the environment template:

   ```bash
   cp .env.example .env.local
   ```

3. Add the Supabase, OpenRouter, optional service, payment, and administrator values.

4. Apply `supabase/schema.sql` and migrations in numeric filename order:

   ```text
   supabase/schema.sql
   supabase/migrations/002_v2_upgrades.sql
   supabase/migrations/003_chat_sharing.sql
   ```

5. In Supabase Auth, enable email/password authentication and Google OAuth.

6. Set the Google OAuth callback to:

   ```text
   /auth/callback
   ```

7. Start the development server:

   ```bash
   npm run dev
   ```

8. Open `http://localhost:3000`.

## Package scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Next.js development server |
| `npm run build` | Create a production build |
| `npm run start` | Start the production server |
| `npm run lint` | Run the configured Next.js lint command |
| `npm run typecheck` | Run TypeScript without emitting files |

Before deployment, run:

```bash
npm run typecheck
npm run build
```

## Payment webhook setup

Configure provider webhooks with these public HTTPS endpoints:

```text
Stripe:   /api/webhooks/stripe
Razorpay: /api/webhooks/razorpay
```

Use Stripe and Razorpay webhook signing secrets, never the provider secret key, in their respective environment variables. Production payment endpoints must use HTTPS.

A successful webhook should:

1. Validate the provider signature.
2. Extract the provider payment or session identifier.
3. Insert a unique transaction record.
4. Update the user profile tier or credits exactly once.

## Security and privacy

- Supabase RLS protects user-owned conversations, agents, memories, MCP connections, and profile data.
- Admin checks use configured administrator emails and server-side Supabase access.
- Service-role, provider, AI, Redis, webhook, and MCP credentials must remain server-only.
- Uploads and chat request payloads are validated with Zod and size limits.
- Uploaded document text is explicitly marked as untrusted context.
- MCP endpoints reject localhost, private hosts, local domains, and IP-based addresses.
- MCP mutation and open-world tools require approval before execution.
- Payment webhooks validate provider signatures before applying changes.
- Public sharing exposes only conversations and messages marked `is_public`.

## Deployment checklist

- Set all required environment variables in the production host.
- Apply the complete SQL schema and migrations to the production Supabase project.
- Enable the required Supabase Auth providers and callback URLs.
- Configure HTTPS domains for OAuth and payment webhooks.
- Point Stripe and Razorpay webhooks to the deployed endpoints.
- Configure OpenRouter, Tavily, and optional Upstash credentials.
- Set `ADMIN_EMAILS` to the intended administrators.
- Run type checking and a production build before release.
- Verify public sharing, quota behavior, MCP approval, and both payment flows in production or staging.

## Current status

The repository includes the main chat product, authentication, Supabase persistence, Fast/Pro routing, web search, document and image support, voice features, memory, custom agents, Canvas components, public sharing, MCP tool execution, Stripe and Razorpay checkout, signed webhook fulfillment, usage limits, and administrator analytics.

The latest repository work has addressed Next.js 15 route typing, model selector typing, Razorpay webhook build issues, MCP execution, Razorpay and Stripe webhooks, admin analytics, vision, voice, image generation, memory, sharing, and chat CRUD.
