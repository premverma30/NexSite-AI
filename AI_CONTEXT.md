## 1. Project Overview & Stack
NexSite.ai: prompt-to-HTML generation, editing, preview, SEO, ZIP export, share links, paid credits.
React client -> Express API -> MongoDB; OpenRouter AI; Stripe payments.
Stack: React ^19.2.4, Vite ^8.0.4, React Router ^7.14.1, Tailwind ^4.2.2, Monaco ^4.7.0; RTK ^2.11.2, React-Redux ^9.2.0, TanStack Query ^5.100.9; Motion/Framer Motion ^12.38.0, Lucide ^1.8.0, JSZip ^3.10.1, FileSaver ^2.0.5; Express ^5.2.1, Axios client ^1.15.2/server ^1.16.0, Zod ^4.4.3; MongoDB image 6/Mongoose ^9.4.1; OpenRouter `deepseek/deepseek-chat`; Firebase ^12.12.1/JWT ^9.0.3; Stripe ^22.1.0; Node 20 Alpine, Compose 3.8, Actions Node 20.

## 2. Architecture & Folder Map
```text
client/src: app
  App.jsx: active routes/auth guard
  pages/: Home, Dashboard, Generate, Editor, LiveSite, Pricing
  components/: login, navigation, error boundary
  features/editor/components/: chat, code, preview, SEO
  api/client.js: credentialed Axios response wrapper
  redux/: user slice/store; firebase.js: Google popup config
  hooks/useGetCurrentUser.jsx: inactive duplicate auth bootstrap
server/src: ESM API
  server.js/app.js: env, DB, middleware, route mounts
  routes -> controllers -> services -> repositories -> models
  config, validators, middlewares, errors, utils
.github/workflows/ci.yml: dependency install/client build
server/Dockerfile + docker-compose.yml: API/Mongo containers
```

## 3. Database Schemas & Indexes
`User` (timestamps): `name:String` required; `email:String` required/lowercase/unique/indexed; `avatar:String?`; `credits:Number` default 200, min 0; `plan:String` enum `free|pro|enterprise`, default `free`.
`Website` (timestamps): `user:ObjectId->User` required/indexed; `title:String` default `"Untitled Website"`/trim; `latestCode:String` required; `conversation:[{role:"ai"|"user",content:String required,timestamps:true,_id:false}]`; `deployed:Boolean` default false; `deployUrl:String?`; `slug:String?` unique+sparse+indexed. Compound index `{user:1,updatedAt:-1}`.

## 4. API Endpoints Reference
Global `/api` limit applies. `Auth` means JWT cookie via `isAuth`.
| Method / path | Auth / limit | Request | Response |
|---|---|---|---|
| GET `/api/health` | public | — | `{status,message,environment,database,timestamp}` |
| POST `/api/auth/google` | public | `{name,email,avatar?}` | `{success,user}` + cookie |
| GET `/api/auth/logout` | public | — | `{success,message}`; clears cookie |
| GET `/api/auth/me` | `isAuth` | — | `{success,user}` |
| GET `/api/user/current` | `isAuth` | — | `{success,data:user}` |
| GET `/api/website/get-by-slug/:slug` | public | — | `{success,data:website}` |
| POST `/api/website/generate` | `isAuth`, AI limit, Zod | `{prompt}` | `{success,data:{websiteId,slug,remainingCredits}}` |
| GET `/api/website/get-all` | `isAuth` | — | `{success,data:website[]}` |
| GET `/api/website/deploy/:id` | `isAuth` | — | `{success,data:{url,slug}}` |
| POST `/api/website/update/:id` | `isAuth`, AI limit, Zod | `{prompt}` | `{success,data:{message,code,remainingCredits}}` |
| GET `/api/website/get-by-id/:id` | `isAuth` | — | `{success,data:website}` |
| GET `/api/website/audit-seo/:id` | `isAuth`, AI limit | — | `{success,data:{score,critical,warnings,passed,suggestions}}` |
| POST `/api/billing` | `isAuth` | `{planType}` | `{success,sessionUrl}` |
| POST `/api/stripe/webhook` | Stripe signature | raw Stripe event | `{received:true}` |

## 5. Core Business Logic & Hard Constraints
- Rate: global 200/IP/15 min; AI 20/IP/hour (generate/update/audit); parsed body cap 10 KB.
- Prompt: generate 10–2,000 chars; update 5–2,000. Credits: signup 200; generate 50; update 25; plans free 0/200, pro INR 499/500, enterprise INR 1,499/1,000. Webhook credits from metadata.
- JWT + secure HttpOnly SameSite=None cookie: 7 d. Mongo pool 10; server selection 10 s; socket 45 s; listener starts before DB connection resolves.
- Slug base max 50 chars + 6 random hex; title = first 60 prompt chars.
- AI: 2 attempts (network/408/5xx retry)/500 ms backoff/25 s timeout; SEO input ≤100,000 chars, output ≤1,200 tokens, score 0–100 + four string arrays. Generate/update recovery: ≤4 calls × 2 provider attempts.
- Client timers: auth timeout 15 s; Query cache 5 min/retry 1/no focus refetch; progress/chat 1.2 s; copied indicator 2 s.

## 6. End-to-End Data Flows
- Auth: Firebase popup -> POST profile -> find/create User -> 7-day JWT cookie -> `/auth/me`.
- Generate: prompt -> Zod/rate/50-credit check -> OpenRouter -> save Website/history -> deduct 50.
- Update/SEO: owner-scoped lookup -> OpenRouter -> save update/deduct 25 or return audit.
- Payment: plan -> Stripe Checkout metadata -> raw signed completion webhook -> credits/plan update.
- Share/export: public slug -> `latestCode` sandbox iframe; ZIP splits first style/script.

## 7. Environment Variables (Keys Only)
Server: `NODE_ENV`, `PORT`, `MONGODB_URL`, `JWT_SECRET`, `OPENROUTER_API_KEY`, `FRONTEND_URL`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` (optional).
Client: `VITE_API_URL`, `VITE_FIREBASE_API_KEY`.
Validation: `MONGODB_URL` must be URL; `JWT_SECRET` ≥10 chars; OpenRouter/Stripe keys nonempty.

## 8. Strict Coding Rules & Do-Not-Break Constraints
- Server ESM; preserve route -> controller -> service -> repository/model, `asyncHandler`, `AppError`, and Zod boundaries.
- Keep `isAuth`, owner-scoped queries, secure cookie flags, webhook raw-body signature check; webhook stays before JSON parsing.
- `App.jsx`: public home during auth check, private routes guarded; Redux `setUserData` updates user/status.
- API base is split: `App.jsx` hardcodes production URL; `api/client.js` uses `VITE_API_URL`; auth hook is inactive. Reconcile all callers when changing.
- Google popup posts profile fields; server does not verify Firebase ID tokens. Do not claim otherwise.
- Preserve prompt/credit limits, webhook metadata, SEO schema, and preview sandbox (`allow-scripts allow-forms`; never `allow-same-origin`).
- CI: `npm ci` both apps + client build; server test/lint steps commented; no deploy job. Compose persists `mongo_data`.
- Scripts: client `dev/build/lint/preview`; server `dev/start/test`.
