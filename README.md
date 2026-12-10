# My New Portfolio — Full-Stack Authentication

A server-rendered application built with Express 5, EJS, PostgreSQL, and secure cookie-based sessions. The repository includes a working authentication foundation and a portfolio landing page.

## Features

- Account registration with normalized, unique email addresses.
- Password hashing with Argon2id.
- Email verification before sign-in.
- Server-side sessions stored in PostgreSQL.
- Session ID regeneration after authentication and password changes.
- Sign out and protected dashboard routes.
- Forgot-password and single-use reset links.
- Password changes from the account security page.
- Password reset invalidates all active sessions for that account.
- CSRF synchronizer tokens on state-changing form requests.
- Zod validation, generic account-recovery responses, and authentication rate limits.
- Optional Redis-backed rate limits shared by multiple app instances.
- Helmet security headers, Content Security Policy, request IDs, and structured server-side errors.
- PostgreSQL migration script, Dockerfile, local Docker Compose stack, health endpoint, and basic automated tests.

## Technology

- Node.js 22+
- Express 5
- EJS and express-ejs-layouts
- PostgreSQL with node-postgres
- express-session and connect-pg-simple
- Argon2id
- Nodemailer (SMTP)
- Redis and rate-limit-redis (optional but recommended for multiple instances)
- Zod

## Local development

### 1. Requirements

Install Node.js 22 or newer and PostgreSQL 13 or newer. Redis is optional for a single local process.

### 2. Install dependencies

    git clone https://github.com/snhi2002-beep/my-new-portfolie.git
    cd my-new-portfolie
    npm install

### 3. Configure environment variables

Copy .env.example to .env, then configure DATABASE_URL and SESSION_SECRET.

Generate a strong session secret with:

    openssl rand -base64 48

The PostgreSQL database must exist before running migrations. Example:

    createdb portfolio_auth

Update DATABASE_URL to match your local database credentials.

### 4. Apply database migrations

    npm run db:migrate

The migration runner uses a PostgreSQL advisory lock and records applied migration versions in schema_migrations. The PostgreSQL session table is created by connect-pg-simple when the application starts.

### 5. Start the application

    npm run dev

Open http://localhost:3000.

In development, if MAIL_HOST is empty, verification and password-reset messages are printed to the terminal. This is only a development convenience. Configure a real SMTP provider before deploying.

## Run with Docker Compose

The Compose stack starts the app, PostgreSQL, Redis, and Mailpit:

    docker compose up --build

Open:
- Application: http://localhost:3000
- Mailpit inbox: http://localhost:8025

The Compose app command applies the database migration before starting Express. PostgreSQL and Redis data are stored in named Docker volumes.

The credentials in docker-compose.yml are for local development only. Replace them before using any shared or internet-accessible environment.

## Authentication routes

| Method | Path | Purpose |
| --- | --- | --- |
| GET | /auth/register | Registration form |
| POST | /auth/register | Create account and send verification |
| GET | /auth/login | Sign-in form |
| POST | /auth/login | Authenticate and create session |
| POST | /auth/logout | Destroy current session |
| GET | /auth/verify-email | Display verification confirmation |
| POST | /auth/verify-email | Consume verification token |
| POST | /auth/resend-verification | Request a new verification email |
| GET | /auth/forgot-password | Password recovery form |
| POST | /auth/forgot-password | Request a reset email |
| GET | /auth/reset-password | Display password reset form |
| POST | /auth/reset-password | Consume reset token and update password |
| GET | /account/password | Change password form |
| POST | /account/password | Change password and revoke other sessions |
| GET | /dashboard | Protected dashboard |
| GET | /healthz | Liveness and database check |

## Important environment variables

| Variable | Purpose |
| --- | --- |
| NODE_ENV | development, test, or production |
| PORT | HTTP listening port |
| BASE_URL | Public application origin used to build email links |
| DATABASE_URL | PostgreSQL connection string |
| DB_POOL_MAX | Maximum PostgreSQL pool size |
| SESSION_SECRET | Strong secret of at least 32 characters |
| SESSION_COOKIE_NAME | Session cookie name |
| SESSION_MAX_AGE_MS | Sliding session idle timeout in milliseconds |\n| SESSION_ABSOLUTE_MAX_AGE_MS | Maximum age of an authenticated session in milliseconds |
| TRUST_PROXY | Number of trusted reverse-proxy hops |
| REDIS_URL | Optional shared rate-limit store |
| MAIL_HOST | SMTP hostname |
| MAIL_PORT | SMTP port |
| MAIL_SECURE | true for implicit TLS, typically port 465 |
| MAIL_USER / MAIL_PASS | SMTP credentials |
| MAIL_FROM | Verified sender address |

For a production deployment, BASE_URL must be the public HTTPS origin. When the app is behind one trusted reverse proxy, set TRUST_PROXY=1 so Express can correctly recognize HTTPS requests and issue secure cookies. Only trust proxy hops that you control.

## Production deployment checklist

1. Use managed PostgreSQL with automated backups and TLS according to your provider's connection requirements.
2. Use a strong, unique SESSION_SECRET and store it in the hosting platform's secret manager. Never commit .env.
3. Configure a real SMTP provider and verify the sender domain. Deliverability and DNS records (SPF, DKIM, and DMARC) should be configured with that provider.
4. Set NODE_ENV=production, BASE_URL to HTTPS, and TRUST_PROXY to the correct trusted proxy count.
5. Configure REDIS_URL when more than one application instance is used so rate limits are shared. Without Redis, the fallback rate limiter is process-local.
6. Run npm run db:migrate as a release/deployment step before routing traffic to the new version.
7. Terminate TLS at a trusted platform ingress or reverse proxy. Do not expose PostgreSQL or Redis publicly.
8. Configure log aggregation, alerting, database monitoring, backup restoration tests, and dependency scanning.
9. Review CSP and any future third-party assets before adding them.
10. Test email delivery, session expiry, recovery flows, and restore procedures in a staging environment before production.

## Tests

    npm test

The included tests cover input schemas and token utility behavior. They do not replace end-to-end testing against a real PostgreSQL, Redis, and SMTP environment.

## Security notes and next steps

This is a production-oriented baseline, not a claim of a fully audited identity platform. Before handling sensitive or high-volume production accounts, add integration/end-to-end tests, account security notifications, MFA, audit events, operational monitoring, and a reviewed account lockout / abuse strategy. Keep dependencies updated and perform a security review before launch.
