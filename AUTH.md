# Google Login credentials setup

This project uses Google's official **Google Identity Services (GIS)** button in the existing React login page. GIS returns a Google ID token to the browser callback; React sends it to Django at `POST /api/auth/google/`. Django verifies the signature, audience, issuer and expiry using Google's `google-auth` library, requires `email_verified`, and links accounts by Google's stable `sub`. Django then issues its own short-lived access JWT and rotating refresh JWT. Subsequent requests use `Authorization: Bearer ACCESS_TOKEN`.

There is no OAuth redirect callback in this implementation. The Google client secret is not used or required for this ID-token flow. Never send Google profile fields as proof; the backend uses verified token claims.

## A. Google Cloud Console setup

1. Open [Google Cloud Console](https://console.cloud.google.com/) and sign in with your Google account.
2. Use the project selector at the top to select a project, or choose **New Project**, enter a name, and create it.
3. Open **Google Auth Platform**. Complete **Branding** with the application name, support email and required contact details.
4. Under **Audience**, choose the appropriate audience. During testing, keep the app in testing mode and add each testing Google account under **Test users**. Follow Google's current consent requirements for your account type.
5. Open **Clients**, choose **Create client**, and select **Web application**.
6. Give the client a recognizable name. Under **Authorized JavaScript origins**, add the exact origins where React runs. For local Vite, add `http://localhost:5173`.
7. Do not add an authorized redirect URI: this application uses the GIS button credential callback, not a redirect/callback flow.
8. Create the client and copy its **Client ID**. The Web client may show a secret, but this application does not use it; do not put it into frontend code or share it.
9. Read Google's [GIS overview](https://developers.google.com/identity/gsi/web/guides/overview) and [client ID setup](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid).

Authorized JavaScript origins identify the website origin (scheme, host and port), for example `http://localhost:5173`. They are not the API server. The frontend origin is `http://localhost:5173` in development; Django is reachable separately at `http://localhost:8000`. In production, examples are frontend `https://your-domain.com` and backend `https://api.your-domain.com`. Replace these examples with the actual URLs. Add the frontend URL as a JavaScript origin in Google and the frontend origin in Django CORS settings. The API URL goes in `VITE_API_BASE_URL`.

If you see `origin_mismatch`, make the Google origin exactly match the browser address, including scheme and port. `redirect_uri_mismatch` normally means a redirect-based client/flow was chosen; use the GIS button flow described here and do not configure a callback URL for this code.

## B. Credentials and configuration

| Variable | Purpose | Where to get it | Required? |
|---|---|---|---|
| `GOOGLE_CLIENT_ID` | Lets backend verify the token audience | Web application OAuth client in Google Cloud | Required for Google login |
| `VITE_GOOGLE_CLIENT_ID` | Renders GIS button for that same client | Same Google Web client | Required for Google login |
| `GOOGLE_CLIENT_SECRET` | Server-side OAuth code exchange secret | Google OAuth client | Not used/required by current ID-token flow |
| `DJANGO_SECRET_KEY` | Signs Django security data | Generate a unique random secret | Required for deployment; use a unique local value too |
| `DB_NAME` | MySQL database name | Your database provider | Required when using MySQL |
| `DB_USER` | MySQL username | Your database provider | Required when using MySQL |
| `DB_PASSWORD` | MySQL password | Your database provider | Required when using MySQL |
| `DB_HOST` | MySQL server hostname | Your database provider | Required when using MySQL |
| `DB_PORT` | MySQL server port | Your database provider (often 3306) | Required when using MySQL |

## C. Fill the environment files

1. Backend: copy `backend/.env.example` to `backend/.env` in the backend directory.
2. Frontend: copy `supermarket-react/.env.example` to `supermarket-react/.env.local`.
3. Replace placeholder values. Keep one `NAME=value` per line; do not add spaces around `=`. Avoid quotes unless a value genuinely contains spaces. Use the same Google client ID in backend and frontend.
4. For local GIS login, configure the origin `http://localhost:5173`, set backend `GOOGLE_CLIENT_ID`, frontend `VITE_GOOGLE_CLIENT_ID`, and set `VITE_ENABLE_SEED_DATA=false`.
5. Configure MySQL in the backend file only when using MySQL: set `DB_ENGINE=django.db.backends.mysql` and the `DB_*` values. Do not put DB credentials in frontend variables.
6. `.env` and `.env.local` are ignored by Git. Keep them out of GitHub and use separate OAuth clients/secrets per environment where practical. In production use HTTPS, `DJANGO_DEBUG=False`, exact allowed hosts/origins, production database credentials and a strong unique Django secret.
7. Restart Django and Vite after changing environment values; Vite variables are embedded at build time.

Backend example (placeholders only):

```dotenv
DJANGO_SECRET_KEY=replace-with-a-long-random-secret
DJANGO_DEBUG=True
DJANGO_ALLOWED_HOSTS=localhost,127.0.0.1
DB_ENGINE=django.db.backends.mysql
DB_NAME=your_database_name
DB_USER=your_database_user
DB_PASSWORD=replace-with-your-database-password
DB_HOST=localhost
DB_PORT=3306
DB_CONN_MAX_AGE=60
GOOGLE_CLIENT_ID=your-web-client-id.apps.googleusercontent.com
JWT_ACCESS_TOKEN_LIFETIME_MINUTES=15
JWT_REFRESH_TOKEN_LIFETIME_DAYS=7
CORS_ALLOWED_ORIGINS=http://localhost:5173
FRONTEND_URL=http://localhost:5173
```

Frontend example:

```dotenv
VITE_API_BASE_URL=http://localhost:8000/api
VITE_ENABLE_SEED_DATA=false
VITE_API_TIMEOUT_MS=10000
VITE_GOOGLE_CLIENT_ID=your-web-client-id.apps.googleusercontent.com
```

For production, change all local origins to the actual HTTPS origins and use production-only secrets. Never copy the example placeholders as working credentials.

## D. Activation checklist

- [ ] Google Cloud project created or selected.
- [ ] Google Auth Platform branding configured.
- [ ] Audience and test users configured if the app is in testing mode.
- [ ] Web application OAuth Client ID generated.
- [ ] Authorized JavaScript origins configured for local and production frontend URLs.
- [ ] No redirect URI configured for this GIS button flow.
- [ ] `GOOGLE_CLIENT_ID` and `VITE_GOOGLE_CLIENT_ID` set to the same value.
- [ ] `GOOGLE_CLIENT_SECRET` left unused for this flow.
- [ ] MySQL credentials configured if MySQL is selected.
- [ ] Django database connectivity verified.
- [ ] Seed mode disabled for real Google login.
- [ ] Google Login tested on localhost and production HTTPS domain.
- [ ] JWT access, refresh and logout behavior verified.

## E. Troubleshooting

- **400 `redirect_uri_mismatch`:** this implementation has no redirect URI. Confirm use of a Web application client and the GIS button API, not a redirect flow.
- **403 `access_denied` or testing mode:** add the account to Audience > Test users, or complete the publication/verification requirements for your audience.
- **Invalid Google Client ID:** ensure both client ID variables exactly match the Web client ID, not a secret or another platform's client ID. Restart/rebuild the apps.
- **OAuth consent/branding not configured:** finish Google Auth Platform branding, audience and contact fields.
- **Expired/invalid Google ID token:** retry with the live GIS button; check backend clock and matching audience. Never reuse a saved token.
- **CORS error:** set `CORS_ALLOWED_ORIGINS` to the exact frontend origin and restart Django.
- **Django database connection error:** verify MySQL is running/reachable, database/user/password/host/port and grants; install requirements. Check `GET /api/health/database/` using a staff JWT.
- **JWT authorization failure:** send `Authorization: Bearer <access>`. Refresh via `POST /api/auth/token/refresh/` before refresh expiry. Sign in again if refresh is expired or blacklisted.

## Credentials I Need to Configure Manually

- `GOOGLE_CLIENT_ID` in `backend/.env` — Google Cloud Console Web application client; mandatory for Google login.
- `VITE_GOOGLE_CLIENT_ID` in `supermarket-react/.env.local` — same Web client ID; mandatory for Google login.
- `DJANGO_SECRET_KEY` in `backend/.env` — generate a unique secure value; mandatory for deployment.
- `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT` in `backend/.env` — database provider; mandatory when MySQL is selected.
- `GOOGLE_CLIENT_SECRET` — not required by this implementation; do not configure it for GIS ID-token verification.
