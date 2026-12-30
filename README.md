# NexSite AI

### Turn a prompt into an editable, shareable website.

NexSite AI is a web app for generating single-file websites with AI, previewing and editing the resulting HTML, and sharing a live route from the application.

[![Live application](https://img.shields.io/badge/Live%20app-Render-46E3B7?logo=render&logoColor=white)](https://nexsite-ai-1.onrender.com)
[![CI workflow](https://img.shields.io/badge/CI-GitHub%20Actions-2088FF?logo=githubactions&logoColor=white)](https://github.com/premverma30/NexSite-AI/actions)

## Table of Contents

- [Project Overview](#-project-overview)
- [Key Features](#-key-features)
- [Tech Stack](#-tech-stack)
- [Architecture](#-architecture)
- [Project Structure](#-project-structure)
- [Screenshots](#-screenshots)
- [Live Demo](#-live-demo)
- [Installation and Setup](#-installation-and-setup)
- [Environment Variables](#-environment-variables)
- [API Reference](#-api-reference)
- [Database Models](#-database-models)
- [Application Workflow](#-application-workflow)
- [Available Scripts](#-available-scripts)
- [Deployment](#-deployment)
- [Error Handling and Security](#-error-handling-and-security)
- [Future Improvements](#-future-improvements)
- [Contributing](#-contributing)
- [License](#-license)
- [Author](#-author)

## 🚀 Project Overview

Creating a responsive website usually involves writing and iterating on HTML, CSS, and JavaScript. NexSite AI lets a user describe a site in natural language and uses an AI service to generate a single HTML document. Users can then preview it in a sandboxed iframe, request conversational changes, inspect or edit the HTML, download a ZIP, run an AI SEO audit, and create a shareable `/site/:slug` URL.

Generated sites and their conversation history are stored in MongoDB. User accounts have credit balances; website generation and updates consume credits, while paid credit packages are processed through Stripe Checkout and a webhook.

## ✨ Key Features

- Google sign-in through Firebase Authentication in the browser.
- AI-generated responsive HTML using OpenRouter.
- User dashboard with saved websites and preview cards.
- Prompt-based website updates with persisted conversation history.
- HTML editing with Monaco Editor and live preview.
- Sandboxed website previews and public share routes.
- AI SEO audit results with score, critical issues, warnings, passed checks, and suggestions.
- ZIP export of generated HTML; the export utility extracts the first inline style and script blocks into separate files.
- Credit balances and one-time Pro and Enterprise credit purchases using Stripe Checkout.
- Express API with request validation, CORS, security headers, rate limiting, and centralized error handling.
- Docker Compose configuration for the API and MongoDB.
- GitHub Actions workflow for dependency installation and client production build.

> The deploy action creates a share URL on the configured frontend (`/site/:slug`). It does not create an independent hosting service or static deployment for each generated site.

## 🧰 Tech Stack

| Area | Technologies |
|---|---|
| Client | [React 19](https://react.dev/), [Vite 8](https://vite.dev/), [Tailwind CSS 4](https://tailwindcss.com/) |
| Routing and state | [React Router](https://reactrouter.com/), [Redux Toolkit](https://redux-toolkit.js.org/), [TanStack Query](https://tanstack.com/query/latest) |
| UI and editing | [Motion](https://motion.dev/), [Framer Motion](https://www.framer.com/motion/), [Lucide](https://lucide.dev/), [Monaco Editor](https://microsoft.github.io/monaco-editor/) |
| Client utilities | [Axios](https://axios-http.com/), [JSZip](https://stuk.github.io/jszip/), [FileSaver.js](https://github.com/eligrey/FileSaver.js), [Zod](https://zod.dev/) |
| API | [Node.js](https://nodejs.org/), [Express 5](https://expressjs.com/) |
| Database | [MongoDB](https://www.mongodb.com/) with [Mongoose](https://mongoosejs.com/) |
| AI | [OpenRouter Chat Completions API](https://openrouter.ai/docs/api-reference/chat/create) using `deepseek/deepseek-chat` |
| Authentication | [Firebase Authentication](https://firebase.google.com/docs/auth) in the client; JWT session cookie in the API |
| Payments | [Stripe Checkout](https://docs.stripe.com/checkout) and Stripe webhooks |
| Operations | [Docker](https://www.docker.com/), Docker Compose, [GitHub Actions](https://docs.github.com/actions), [ESLint](https://eslint.org/) |

## 🏗️ Architecture

```text
Browser
  ├─ React/Vite client
  │    ├─ Firebase Google sign-in popup
  │    ├─ Sends website and account requests with credentials
  │    ├─ Displays editor, Monaco HTML editor, and sandboxed previews
  │    └─ Requests generated HTML, updates, SEO audits, and billing sessions
  │
  └─ Express API
       ├─ Authenticates requests from an HTTP-only JWT cookie
       ├─ Validates selected request bodies with Zod
       ├─ Reads/writes User and Website documents through repositories
       ├─ Calls OpenRouter for website generation, updates, and SEO audits
       ├─ Creates Stripe Checkout sessions and handles Stripe webhooks
       └─ Connects to MongoDB
```

The client uses credentialed HTTP requests to the API. Website source and conversation data are stored in MongoDB. Stripe's `checkout.session.completed` webhook adds purchased credits to the corresponding user.

## 🗂️ Project Structure

```text
.
├── .github/
│   └── workflows/
│       └── ci.yml
├── client/
│   ├── public/
│   │   ├── icons.svg
│   │   └── nexsiteai.svg
│   ├── src/
│   │   ├── api/
│   │   │   └── client.js
│   │   ├── assets/
│   │   │   └── hero.png
│   │   ├── components/
│   │   │   ├── layout/
│   │   │   │   └── Navbar.jsx
│   │   │   ├── ErrorBoundary.jsx
│   │   │   └── LoginModal.jsx
│   │   ├── features/
│   │   │   ├── editor/components/
│   │   │   │   ├── ChatPanel.jsx
│   │   │   │   ├── CodeEditor.jsx
│   │   │   │   ├── EditorToolbar.jsx
│   │   │   │   ├── Preview.jsx
│   │   │   │   ├── PreviewFrame.jsx
│   │   │   │   └── SeoAuditSidebar.jsx
│   │   │   ├── home/
│   │   │   │   ├── Home.jsx
│   │   │   │   └── components/Hero.jsx
│   │   │   └── website/api/useWebsites.js
│   │   ├── hooks/
│   │   │   └── useGetCurrentUser.jsx
│   │   ├── pages/
│   │   │   ├── Dashboard.jsx
│   │   │   ├── Editor.jsx
│   │   │   ├── Generate.jsx
│   │   │   ├── Home.jsx
│   │   │   ├── LiveSite.jsx
│   │   │   └── Pricing.jsx
│   │   ├── redux/
│   │   │   ├── store.js
│   │   │   └── userSlice.js
│   │   ├── utils/
│   │   │   └── exportUtils.js
│   │   ├── App.jsx
│   │   ├── firebase.js
│   │   ├── index.css
│   │   └── main.jsx
│   ├── eslint.config.js
│   ├── index.html
│   ├── README.md
│   ├── package-lock.json
│   ├── package.json
│   ├── .gitignore
│   └── vite.config.js
├── server/
│   ├── src/
│   │   ├── config/
│   │   │   ├── env.js
│   │   │   ├── loadEnv.js
│   │   │   ├── plan.js
│   │   │   └── stripe.js
│   │   ├── controllers/
│   │   │   ├── auth.controller.js
│   │   │   ├── billing.controllers.js
│   │   │   ├── stripeWebhook.controller.js
│   │   │   ├── user.controller.js
│   │   │   └── website.controllers.js
│   │   ├── errors/
│   │   │   └── AppError.js
│   │   ├── middlewares/
│   │   │   ├── error.middleware.js
│   │   │   ├── isAuth.js
│   │   │   ├── rateLimiter.js
│   │   │   └── validate.middleware.js
│   │   ├── models/
│   │   │   ├── user.model.js
│   │   │   └── website.model.js
│   │   ├── repositories/
│   │   │   ├── user.repository.js
│   │   │   └── website.repository.js
│   │   ├── routes/
│   │   │   ├── auth.routes.js
│   │   │   ├── billing.route.js
│   │   │   ├── health.routes.js
│   │   │   ├── user.routes.js
│   │   │   └── website.routes.js
│   │   ├── services/
│   │   │   ├── ai.service.js
│   │   │   ├── auth.service.js
│   │   │   └── website.service.js
│   │   ├── utils/
│   │   │   ├── asyncHandler.js
│   │   │   ├── logger.js
│   │   │   └── slugify.js
│   │   ├── validators/
│   │   │   ├── auth.validator.js
│   │   │   └── website.validator.js
│   │   ├── app.js
│   │   └── server.js
│   ├── Dockerfile
│   ├── package-lock.json
│   └── package.json
├── docker-compose.yml
├── .gitignore
└── README.md
```

Lockfiles are present in both `client/` and `server/`. Local environment files are omitted from this tree; do not put their contents in documentation.

## 📸 Screenshots

Add screenshots to the repository and replace these placeholders:

| Screen | Screenshot placeholder |
|---|---|
| Landing page | `docs/screenshots/home.png` |
| Website editor and preview | `docs/screenshots/editor.png` |
| Dashboard | `docs/screenshots/dashboard.png` |
| Pricing | `docs/screenshots/pricing.png` |

## 🌐 Live Demo

- **Application:** [nexsite-ai-1.onrender.com](https://nexsite-ai-1.onrender.com)
- **API health:** [nexsite-ai.onrender.com/api/health](https://nexsite-ai.onrender.com/api/health)

The API health endpoint reports the service and database connection status. The live application may require Google sign-in for protected features.

## ⚙️ Installation and Setup

### Prerequisites

- Node.js 20.x (the GitHub Actions workflow uses Node 20.x)
- npm
- MongoDB, either local or via Docker Compose
- Firebase project configuration for Google sign-in
- OpenRouter and Stripe credentials for AI and payment features

### 1. Clone the repository

```powershell
git clone https://github.com/premverma30/NexSite-AI.git
cd NexSite-AI
```

### 2. Configure and run the API

Create `server/.env` using the placeholders in [Environment Variables](#-environment-variables). For a locally running MongoDB, use a connection string such as `mongodb://127.0.0.1:27017/nexsite-ai`.

```powershell
cd server
npm ci
npm run dev
```

The API listens on port `5000` by default. Check `http://localhost:5000/api/health` to verify it started and connected to MongoDB.

### 3. Configure and run the client

Create `client/.env` with:

```env
VITE_FIREBASE_API_KEY=your-firebase-web-api-key
VITE_API_URL=http://localhost:5000
```

In Firebase Authentication settings, enable Google sign-in and authorize the client host (for local development, `localhost`).

```powershell
cd client
npm ci
npm run dev
```

Open the Vite URL shown in the terminal (normally `http://localhost:5173`).

> **Local API configuration:** The shared Axios client reads `VITE_API_URL`, but the main app and its pages currently use the hard-coded `serverUrl` in `client/src/App.jsx`. To make those pages call a local API, change that constant to `http://localhost:5000` before running locally. The current deployed value is `https://nexsite-ai.onrender.com`.

### Alternative: Run API and MongoDB with Docker Compose

Create a repository-root `.env` file with the Compose substitutions below, then start the services:

```env
MONGODB_URL=mongodb://mongo:27017/nexsite-ai
JWT_SECRET=replace-with-a-random-secret-at-least-10-characters
OPENROUTER_API_KEY=your-openrouter-api-key
FRONTEND_URL=http://localhost:5173
STRIPE_SECRET_KEY=your-stripe-secret-key
STRIPE_WEBHOOK_SECRET=your-stripe-webhook-secret
```

```powershell
docker compose up --build
```

Compose starts the API and MongoDB; the Vite client still runs separately. The API is exposed on port `5000`, MongoDB on `27017`. Stop with `Ctrl+C`; `docker compose down` removes the containers but retains the named MongoDB data volume.

## 🔐 Environment Variables

Never paste real credentials into this README or commit them to source control. The API loads `server/.env` in local Node development and validates server variables at startup. Docker Compose reads substitution values from the repository-root `.env` file or the shell environment.

### Server

| Variable | Required | Default | Purpose |
|---|---:|---|---|
| `NODE_ENV` | No | `development` | Environment mode; accepted values are `development`, `production`, and `test`. |
| `PORT` | No | `5000` | HTTP port. |
| `MONGODB_URL` | Yes | — | MongoDB connection URI. Use host `mongo` from the Compose API container. |
| `JWT_SECRET` | Yes | — | Signs API session JWTs; must be at least 10 characters. Use a strong random value. |
| `OPENROUTER_API_KEY` | Yes | — | Authorizes AI generation, update, and SEO audit requests. |
| `FRONTEND_URL` | No | `http://localhost:5173` | Allowed client origin and base URL for share links and Stripe redirects. |
| `STRIPE_SECRET_KEY` | Yes | — | Initializes Stripe API access. Required by startup validation. |
| `STRIPE_WEBHOOK_SECRET` | No | — | Verifies Stripe webhook signatures. Required to process signed webhook events. |

### Client

| Variable | Required | Purpose |
|---|---:|---|
| `VITE_FIREBASE_API_KEY` | For Google sign-in | Firebase web application API key. Configure it through the local/deployment environment; never put a real credential value in the README. |
| `VITE_API_URL` | Optional | Base URL used by the shared Axios `apiClient`. The main routes currently use the `serverUrl` constant in `client/src/App.jsx` instead. |

### Docker Compose

Compose sets `NODE_ENV=production` and `PORT=5000` for the API container and interpolates the other server values from the shell or root `.env`.

## 📡 API Reference

Base URL: `http://localhost:5000` locally, or the deployed API URL above. JSON routes use the `/api` prefix. Protected routes require the API's `token` cookie, sent by the client with credentials enabled. Website IDs are MongoDB ObjectIds.

| Method | Endpoint | Access | Purpose / body |
|---|---|---|---|
| `GET` | `/api/health` | Public | API and MongoDB status. |
| `POST` | `/api/auth/google` | Public | Body: `{ "name": "...", "email": "...", "avatar": "https://..." }`. Creates or finds a user and sets the JWT cookie. |
| `GET` | `/api/auth/me` | Protected | Returns the authenticated user. |
| `GET` | `/api/auth/logout` | Public | Clears the session cookie. |
| `GET` | `/api/user/current` | Protected | Returns the current user as `data`. |
| `POST` | `/api/website/generate` | Protected, AI-limited | Body: `{ "prompt": "At least 10 characters" }`. Generates and saves a site; costs 50 credits. |
| `GET` | `/api/website/get-all` | Protected | Lists the authenticated user's websites. |
| `GET` | `/api/website/get-by-id/:id` | Protected | Gets one of the authenticated user's websites. |
| `POST` | `/api/website/update/:id` | Protected, AI-limited | Body: `{ "prompt": "At least 5 characters" }`. Updates the site and conversation; costs 25 credits. |
| `GET` | `/api/website/deploy/:id` | Protected | Marks the site deployed and returns its frontend `/site/:slug` URL. |
| `GET` | `/api/website/audit-seo/:id` | Protected, AI-limited | Audits the saved HTML using the AI provider. |
| `GET` | `/api/website/get-by-slug/:slug` | Public | Returns a website document used by the public live-site route. |
| `POST` | `/api/billing` | Protected | Body: `{ "planType": "pro" }` or `{ "planType": "enterprise" }`. Returns a Stripe Checkout URL. |
| `POST` | `/api/stripe/webhook` | Stripe signature | Raw-body Stripe webhook endpoint; handles `checkout.session.completed`. |

### Example successful responses

Generate website (`201`):

```json
{
  "success": true,
  "data": {
    "websiteId": "MongoDB ObjectId",
    "slug": "example-site-abc123",
    "remainingCredits": 150
  }
}
```

Create billing session (`200`):

```json
{
  "success": true,
  "sessionUrl": "Stripe Checkout URL"
}
```

SEO audit data includes `score`, `critical`, `warnings`, `passed`, and `suggestions`. Successful response envelopes are not fully uniform across endpoints: authentication returns `user`, while many website endpoints return `data`.

Request validation enforces a 10–2,000 character generation prompt and a 5–2,000 character update prompt. API errors use HTTP status codes and JSON messages; response detail varies between controller-level errors and the centralized error middleware.

## 🗄️ Database Models

The API uses two Mongoose collections:

### `User`

| Field | Type / behavior |
|---|---|
| `name` | Required string. |
| `email` | Required, unique, lowercase string; indexed. |
| `avatar` | Optional string. |
| `credits` | Number, defaults to `200`, minimum `0`. |
| `plan` | `free`, `pro`, or `enterprise`; defaults to `free`. |
| Timestamps | Mongoose `createdAt` and `updatedAt`. |

### `Website`

| Field | Type / behavior |
|---|---|
| `user` | Required reference to a `User`; indexed. |
| `title` | Trimmed string, defaults to `Untitled Website`. |
| `latestCode` | Required string containing generated HTML. |
| `conversation` | Array of `{ role, content }`; role is `ai` or `user`; message timestamps are enabled. |
| `deployed` | Boolean, defaults to `false`. |
| `deployUrl` | Optional share URL. |
| `slug` | Unique, sparse indexed string. |
| Timestamps | Mongoose `createdAt` and `updatedAt`; user websites are listed newest-updated first. |

Each website belongs to one user. Deleting users or websites has no additional cascade behavior defined in the current repository.

### Credit plans

Prices are one-time amounts in Indian rupees; the payment controller converts them to paise for Stripe.

| Plan | Price | Credits granted |
|---|---:|---:|
| Free | ₹0 | 200 initial credits |
| Pro | ₹499 | 500 |
| Enterprise | ₹1,499 | 1,000 |

The API checks credits before generation and updates; it subtracts 50 credits for generation and 25 for updates.

## 🔄 Application Workflow

1. A user opens the client and signs in with the Firebase Google popup.
2. The client sends the profile name, email, and avatar to `/api/auth/google`; the API creates or finds a user and sets a seven-day JWT cookie.
3. The user submits a website prompt. The API checks credits, calls OpenRouter, stores the returned HTML and conversation in MongoDB, and deducts 50 credits.
4. The editor loads the saved HTML and conversation. The user can preview the HTML in a sandboxed iframe, edit source, or send an update prompt; updates cost 25 credits.
5. The user can download a ZIP, request an SEO audit, or create a public `/site/:slug` link.
6. A paid plan opens Stripe Checkout. After a successful checkout, the Stripe webhook adds the plan credits and updates the user's plan.

## 📜 Available Scripts

Run each command from its package directory.

### Client (`client/package.json`)

| Command | Action |
|---|---|
| `npm run dev` | Start the Vite development server. |
| `npm run build` | Create the production client bundle in `client/dist`. |
| `npm run preview` | Preview the production build locally. |
| `npm run lint` | Run ESLint on the client. |

### Server (`server/package.json`)

| Command | Action |
|---|---|
| `npm run dev` | Start the API with Nodemon. |
| `npm start` | Start the API with Node.js. |

The server package currently defines no test or lint script.

## 🚢 Deployment

The repository includes a server Dockerfile and a Compose stack for the API and MongoDB. It does not include a Dockerfile for the client or a workflow deployment job.

The app and API are currently configured with Render URLs (see [Live Demo](#-live-demo)). For a Render-style deployment:

1. Deploy `client/` as a static site and publish the generated `client/dist` directory from `npm run build`.
2. Deploy `server/` as a Node web service (`npm start`) or build it with `server/Dockerfile`.
3. Provision MongoDB separately and set the API's environment variables in the hosting provider.
4. Set `FRONTEND_URL` to the exact deployed client origin. Configure the client Firebase key and authorize the deployed host in Firebase Authentication.
5. Configure the Stripe webhook at `<API_ORIGIN>/api/stripe/webhook` and provide its signing secret.
6. Verify `<API_ORIGIN>/api/health` reports a connected database.

The main client code currently hard-codes the API origin in `client/src/App.jsx`; update it for a different API host before building the client. The GitHub Actions workflow runs checks on `main` but does not deploy. Any Render auto-deploy behavior is configured in Render, not in this repository.

## 🛡️ Error Handling and Security

- [Helmet](https://helmetjs.github.io/) applies HTTP security headers.
- CORS allows the configured `FRONTEND_URL` and local Vite origins, with credentials enabled; outside production, the current middleware also accepts other origins.
- JSON request bodies are limited to 10 KB.
- Express rate limits API traffic to 200 requests per IP per 15 minutes; AI routes are limited to 20 requests per IP per hour.
- Zod request schemas validate Google profile fields and website generation/update inputs.
- Seven-day JWTs are stored in an HTTP-only cookie; production cookies use `Secure` and `SameSite=None`.
- Stripe webhook requests are parsed as raw JSON and verified using the Stripe signature and webhook secret.
- The centralized error middleware returns operational errors and avoids exposing unknown error details in production.
- The API validates critical environment variables at startup. Keep AI, database, JWT, and Stripe secrets in deployment secrets or ignored local environment files.

**Authentication implementation note:** The browser sends the Firebase user's name, email, and avatar to the API. The current API code does not verify a Firebase ID token before creating its own JWT. Add server-side Firebase token verification before relying on the submitted profile as proof of identity.

**Repository configuration note:** `client/.env` is currently present in the tracked file list. Do not publish secret values from it; remove environment files from version control and rotate any credential that has been exposed. Firebase client API keys are intended for browser configuration but should still be restricted using Firebase/API key settings.

## 🧭 Future Improvements

- Verify Firebase ID tokens on the server before creating API sessions.
- Replace hard-coded client API origins with one consistently used environment setting.
- Add API unit/integration tests and server linting, then run them in CI.
- Add a deployment workflow or document the Render auto-deploy configuration.
- Validate the shape of AI responses and generated HTML before storing or rendering it.
- Add transactional or atomic credit updates to avoid concurrent balance inconsistencies.
- Add request logging and monitoring for AI provider failures and Stripe events.
- Add user-visible error handling for billing and SEO audit failures.
- Add dedicated screenshots and an explicit repository license.

## 🤝 Contributing

Contributions are welcome.

1. Fork the repository and create a focused branch.
2. Install client and server dependencies with `npm ci` in each package directory.
3. Keep credentials in local environment files; never include them in commits or pull requests.
4. Run `npm run lint` and `npm run build` in `client/`. The server currently has no test or lint scripts.
5. Open a pull request against `main` and describe the behavior changed and checks run.

## 📄 License

There is no repository-level `LICENSE` file. The server package metadata declares `ISC`, but the intended license for the whole project should be confirmed and an explicit license file added before redistribution.

## 👤 Author

- GitHub: [@premverma30](https://github.com/premverma30)
- Repository: [premverma30/NexSite-AI](https://github.com/premverma30/NexSite-AI)
