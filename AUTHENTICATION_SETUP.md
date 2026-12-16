# Authentication setup

The React frontend uses Google Identity Services (GIS) to render the official Google sign-in button on `/login`. GIS returns a short-lived Google ID credential directly to the browser callback. The frontend posts that credential to `POST /api/auth/google/` over HTTPS in production. Django verifies its signature, issuer, audience, timestamps and verified email with `google-auth`, maps Google's stable `sub` to `GoogleAccount`, and returns application access and refresh JWTs. No OAuth redirect callback, Google client secret, Google access token or persistent Google credential is used.

## Google Cloud setup

1. Open [Google Cloud Console](https://console.cloud.google.com/) and sign in.
2. Create or select a project.
3. Open Google Auth Platform, configure branding and the audience, and add test users while the app is in testing mode.
4. Under Clients, create an OAuth client of type **Web application**.
5. Add the exact frontend origins under Authorized JavaScript origins, for example `http://localhost:5173` and `https://your-domain.com`.
6. Save and copy the client ID. This GIS ID-token flow does not use an authorized redirect URI. A client secret is not required or used.
7. Follow Google's [GIS web guide](https://developers.google.com/identity/gsi/web/guides/overview) and [OAuth setup guide](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid).

The JavaScript origin is the scheme, hostname and optional port hosting React. It is not the API URL. The API endpoint is configured separately using `VITE_API_BASE_URL`. For local development use frontend origin `http://localhost:5173` and API `http://localhost:8000/api`. For production use the exact HTTPS origins such as `https://your-domain.com` and API `https://api.your-domain.com/api`. Do not add a redirect URI unless the code is changed to a redirect-based flow.

`origin_mismatch` means the page's origin is missing or differs from the configured authorized origin. `redirect_uri_mismatch` indicates a redirect flow/client is being used that this application does not require; confirm a Web application client and GIS button flow.

## Environment

Backend variables belong in `backend/.env`; copy `backend/.env.example` and replace placeholders. Frontend variables belong in `supermarket-react/.env.local`; use `supermarket-react/.env.example`. Never put `GOOGLE_CLIENT_SECRET`, database credentials, or Django secrets in frontend variables. `.env` is ignored by Git. Keep separate values for local and production deployments and restart Django/Vite after changes.

For local Google testing, set `DJANGO_DEBUG=True`, a generated local Django secret, `GOOGLE_CLIENT_ID` and `VITE_GOOGLE_CLIENT_ID` to the same Web client ID. Turn off `VITE_ENABLE_SEED_DATA` so the real login is displayed. Production must use HTTPS, `DJANGO_DEBUG=False`, production hosts and origins, a strong unique secret and a production MySQL database.

## Database

Install MySQL 8 or use a managed MySQL provider. Create an empty database and a least-privilege application user. Set `DB_ENGINE=django.db.backends.mysql`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST` and `DB_PORT` in `backend/.env`. Install `backend/requirements.txt`. Run `python manage.py check` and `python manage.py migrate` from `backend/` against a new database. For an existing database, inspect its actual schema and migration history first; the repository did not include a supplied MySQL schema. Existing `Department` and `Student` models remain unchanged. The new Google mapping uses Django's auth user table and `myapp_googleaccount`.

## Troubleshooting

- **400 `redirect_uri_mismatch`:** this GIS credential flow has no callback URI; ensure the correct Web client is used.
- **403 `access_denied` / testing mode:** add the Google account under test users or publish/configure the audience appropriately.
- **Invalid client ID:** compare the exact same client ID in backend `GOOGLE_CLIENT_ID` and frontend `VITE_GOOGLE_CLIENT_ID`; restart both processes.
- **Consent/branding errors:** complete Google Auth Platform branding and audience configuration.
- **Invalid/expired Google token:** retry sign-in; check system clocks and the backend client ID.
- **CORS:** add the exact React origin to backend `CORS_ALLOWED_ORIGINS`.
- **Database connection errors:** check MySQL host/port, database, account grants and driver installation. `GET /api/health/database/` requires a staff/admin JWT and reports no credentials.
- **JWT failures:** send `Authorization: Bearer <access>`; refresh with the refresh endpoint before expiry. Logout blacklists the refresh token.
