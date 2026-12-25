# Environment Variables Reference

Copy `.env.example` to `.env` for local runs. Never commit real credentials or client secrets to version control.

## Server & Storage

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `3000` | Express server HTTP port |
| `NODE_ENV` | `development` | Set to `production` to serve built `dist/` files instead of Vite dev middleware |
| `AUTH_DB_PATH` | `./data/nexus_auth.db` | Local SQLite database file path (`node:sqlite`) |
| `UPLOAD_STORAGE_DIR` | `./local_uploads` | Local directory for validated avatars (`avatars/`) and workspace documents (`documents/`) |

## AI Provider & Zero-Cost Billing Guard

| Variable | Default | Description |
| --- | --- | --- |
| `AI_PROVIDER` | `ollama` | Local AI engine mode (`ollama` tries local Ollama first, then deterministic local rules) |
| `OLLAMA_BASE_URL` | `http://127.0.0.1:11434` | Local Ollama server base URL |
| `OLLAMA_MODEL` | `llama3.2:3b` | Local Ollama model tag |
| `ALLOW_PAID_CLOUD_AI` | `false` | Hard safeguard flag keeping paid cloud AI calls disabled |

## Authentication, OAuth & CORS

| Variable | Default | Description |
| --- | --- | --- |
| `APP_URL` | Auto-detected | Public origin of the Express backend (used for `getGoogleRedirectUri` and email verification links) |
| `CORS_ORIGIN` | `""` | Comma-separated allowlisted frontend origins (only needed when frontend and backend are on different origins) |
| `GOOGLE_CLIENT_ID` | `""` | Google OAuth 2.0 Web Client ID (server-side only) |
| `GOOGLE_CLIENT_SECRET` | `""` | Google OAuth 2.0 Client Secret (server-side only) |
| `ADMIN_BOOTSTRAP_PASSCODE` | `""` | Optional passcode protecting first-run `/api/auth/bootstrap-admin` |
| `VITE_API_BASE_URL` | `""` | Frontend Vite env var pointing a separately hosted static frontend to a hosted `server.ts` URL |

## Optional SMTP & Local PostgreSQL

| Variable | Default | Description |
| --- | --- | --- |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | `""` | Optional SMTP credentials; when blank, verification/reset tokens return in local preview mode |
| `PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER`, `PGPASSWORD`, `DATABASE_URL` | `127.0.0.1:5432` | Optional PostgreSQL settings matching `docker-compose.yml` |
