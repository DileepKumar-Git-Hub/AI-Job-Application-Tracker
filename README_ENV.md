# Environment and deployment

![CI](https://github.com/DileepKumar-Git-Hub/AI-Job-Application-Tracker/actions/workflows/ci.yml/badge.svg)

The app is a Django API with a Vite/React frontend. Never commit `.env` files,
real credentials, database files, uploaded resumes, or build output.

## Local Docker setup

1. Copy `backend/job_tracker/.env.example` to `backend/job_tracker/.env`.
2. Replace `SECRET_KEY` and `POSTGRES_PASSWORD` with development-only values.
   Keep `ENVIRONMENT=development`, `DEBUG=True`, and `SECURE_SSL_REDIRECT=False`
   for local HTTP.
3. Build and start the services:

   ```powershell
   docker compose build
   docker compose up -d
   docker compose exec backend python manage.py migrate
   ```

4. Open `http://localhost:3000`. The API is bound to the local machine at port
   8000. PostgreSQL and Redis are available only on the private Compose network.

To enable the career chatbot and AI toolkit, set `GEMINI_API_KEY` in
`backend/job_tracker/.env` using a Google AI Studio API key, then restart the
backend. The app uses Gemini 4 Hydrogen, which has a free API tier with quotas.
Create the key on the free tier and monitor its limits; keys attached to a paid
tier can incur charges. Google may use free-tier prompts and responses to
improve its products, so only submit resume details you are comfortable sharing.
Without a key, AI requests return a configuration error rather than a canned
answer. Resume upload and text extraction work without an AI key.

Set `VITE_BACKEND_BASE_API` at frontend build time to the deployed API base URL.
Only non-secret values may use a `VITE_` variable; Vite embeds those values in
public browser assets. `frontend/my-react-app/vercel.json` and the Docker
Nginx configuration apply browser security headers to frontend responses.

## Production requirements

- Set `ENVIRONMENT=production`, `DEBUG=False`, a unique generated `SECRET_KEY`,
  exact `ALLOWED_HOSTS`, and exact `FRONTEND_ORIGINS` (scheme and hostname only).
- Configure `DATABASE_URL` for PostgreSQL and a TLS/authenticated `rediss://`
  `REDIS_URL` for a private cache service. URL-encode special characters in
  database credentials. Never expose database or cache ports publicly.
- Terminate TLS at a trusted reverse proxy, forward `X-Forwarded-Proto`, and
  retain `SECURE_SSL_REDIRECT=True` and the default HSTS policy only when HTTPS
  is enabled end-to-end. Enable HSTS subdomains/preload only after verifying
  that every affected subdomain supports HTTPS.
- `ADMIN_URL` is disabled by default in production. Set a private path only if
  Django admin is needed; path secrecy is not a substitute for staff-only
  accounts and strong authentication.
- Run `python manage.py migrate` and `python manage.py check --deploy` as part
  of deployment. Store uploaded resumes in private object storage or behind
  an authenticated download endpoint; do not serve `MEDIA_ROOT` as public
  static content.
- Use a secrets manager for production values. If a real credential was ever
  committed, revoke/rotate it; removing it from the current tree does not erase
  it from Git history.

The backend installs only the curated runtime dependencies listed in
`backend/job_tracker/requirements.txt`.

## Running tests

From the repository root, run the Django suite:

```powershell
Set-Location backend\job_tracker
.\.venv\Scripts\python.exe manage.py test
```

The Django tests cover registration and login, JWT-protected endpoints,
password changes, AI request handling, job privacy and URL validation, and
resume upload, parsing, and ownership. Gemini requests are mocked with
`unittest.mock`, so tests never call the live API. The most involved endpoint
is `POST /api/v1/resumes/upload-resume/`: its test sends an authenticated
multipart PDF through storage and parsing, checks the extracted fields, then
confirms the saved resume is available from the latest-resume endpoint.

The React Testing Library suite exercises the resume upload screen: loading a
saved profile, submitting a PDF and rendering extracted data, surfacing parser
errors, and rejecting unsupported or oversized files.

For backend coverage, install the development dependencies and run:

```powershell
Set-Location backend\job_tracker
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
.\.venv\Scripts\coverage.exe run manage.py test
.\.venv\Scripts\coverage.exe report --fail-under=70
```

The latest measured backend coverage is **71%** across the application packages
listed in `backend/job_tracker/.coveragerc`; migrations and test modules are
excluded. CI enforces a 70% minimum.

Run the React Testing Library suite, lint, and production build:

```powershell
Set-Location frontend\my-react-app
npm test
npm run lint
npm run build
```
