# Sweety — Blood Glucose Tracker

Private assessment working project for the Kenpath Junior Full Stack Developer position. Built with React/Vite/TypeScript, Node.js/Express/TypeScript and PostgreSQL. Read [requirements and architecture](docs/REQUIREMENTS.md) first. The source is unpublished and intended for Kalyan's review, understanding, validation and revisions before any employer submission.

- `client/`: React frontend
- `server/`: Express API and PostgreSQL schema
- `docs/`: requirements, technical walkthrough and verification notes

The assessment is due 25 December 2026. No real patient data should be entered into this demonstration.

## Features

- Four-slot daily journal and the required daily, month-to-date and previous-month reports, plus a custom inclusive date-range report.
- Custom theme-aware date picker, plus a paginated reading-history view with a database-backed count and page-size controls.

## Local setup

See the individual client/server READMEs for exact commands and environment variables. Install Node.js/npm and PostgreSQL. Run the database migrations and seed before starting the backend, then the Vite client. Copy each `.env.example` to `.env` and replace demo credentials/secret placeholders with locally generated secrets. Never commit `.env` files. Backend defaults to port 3000 and Vite forwards `/api` to it.

## Notes

This is an AI-assisted implementation for the candidate's review. It is not a clinically validated or production-ready health product. Use fabricated demo readings only. The Liquid Glass visual reference is the open-source Liquid Rust showcase and Apple design guidance; details of actual browser implementation and fallback are documented separately. Future production work would include real HTTPS deployment, robust operational monitoring, security testing and applicable health-data privacy review. No source has been published or submitted.

### Quick start (Windows PowerShell)

From the extracted `sweety` folder, install Node.js 22+ and either local PostgreSQL 14+ or Docker Desktop. For optional Docker PostgreSQL setup:

```powershell
Copy-Item .env.example .env
# Edit root .env and choose unique passwords for these local roles.
docker compose up -d postgres
cd server
Copy-Item .env.example .env
# Set DATABASE_URL to sweety_app and MIGRATION_DATABASE_URL to sweety_owner,
# using the passwords and port you set in the root .env.
# Generate separate values for JWT_ACCESS_SECRET and JWT_REFRESH_SECRET:
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
npm ci
npm run migrate
npm run seed
npm run dev
```

In another PowerShell window from the project root:

```powershell
cd client
Copy-Item .env.example .env
npm ci
npm run dev
```

Open `http://localhost:5173`. Seeded example login: `demo@example.test` / `demo-only-12345` (fictional development demo only). Register your own fictional test user if you prefer. Both client/server use `Asia/Kolkata` calendar dates by default; set `VITE_APP_TIME_ZONE` and `APP_TIME_ZONE` consistently if you choose a different policy. For native PostgreSQL instead of Compose, follow `server/README.md` to create the roles/database, migrate and grant privileges. Docker setup is optional and must be tested in an installed Docker environment.

### Tests and builds

```powershell
cd server
npm test
npm run build
cd ../client
npm test
npm run build
```

With the disposable local backend running, the root `node scripts/live-smoke.mjs` script adds fictional test users and checks the live API with real DB concurrency and report ranges. Do not run it against any real or shared database. See [verification notes](docs/VERIFICATION.md) for the results from the current build.
