# SuperMart Inventory: audit and deployment guide

## 1. Project overview

This repository contains a client-rendered SuperMart grocery storefront and inventory dashboard. The customer storefront reads the same product service as the admin dashboard and provides a stock-limited basket, local wishlist, coupon and delivery calculations, and a clearly labelled demo checkout with local order tracking. The admin frontend supports product search, filters, statistics, inventory changes, supplier management, and reports. The repository does not include a deployed backend, database, customer account service, or payment provider.

## 2. Technology stack and detected versions

- React `19.3.1` and React DOM `19.3.1`.
- Vite `8.4.2`, with `@vitejs/plugin-react` `6.3.1`.
- JavaScript with JSX, CSS, and HTML; ES modules.
- ESLint `10.16.0` with React Hooks and React Refresh rules.
- Other top-level packages from the lockfile: `@eslint/js` `10.0.1`, `eslint-plugin-react-hooks` `7.1.1`, `eslint-plugin-react-refresh` `0.5.8`, and `globals` `17.15.0`. React type packages are installed as development dependencies although the app is JavaScript.
- Node.js `>=22.12.0` is declared in `package.json`. Vite 8 and its React plugin support `^20.19.0 || >=22.12.0`; Node 22.12 or later is the recommended Vercel runtime.
- npm is the package manager. `package-lock.json` is committed to lock dependency resolution.
- There is no UI component framework or CSS utility framework. Styling is project CSS.

## 3. System requirements

- Node.js 22.12+ and npm 10+ (npm 11 was used for the current audit).
- PowerShell users can call `npm.cmd` if their machine blocks the `npm.ps1` wrapper. This avoids changing the machine-wide PowerShell execution policy.
- A modern browser. A backend is optional when seed mode is enabled.

## 4. Project folder structure

```text
supermarket-react/
├── public/                 # favicon and static public assets
├── src/
│   ├── components/         # shared error boundary
│   ├── config/             # environment settings and API endpoint paths
│   ├── data/               # separate sample product and supplier records
│   ├── services/           # auth, products, suppliers, and reusable HTTP client
│   ├── App.jsx             # SPA routes and UI composition
│   ├── App.css             # dashboard and landing/login/404 styling
│   ├── index.css            # global document styles
│   └── main.jsx             # React entry point and error boundary
├── .env.example
├── .gitignore
├── deployment.md
├── index.html
├── package.json
├── package-lock.json
├── vercel.json
└── vite.config.js
```

The Vite application is nested in the parent `Supermarket-Inventory` folder. Set Vercel's Root Directory to `supermarket-react` when importing the parent GitHub repository.

## 5. Installation instructions

From the repository parent in PowerShell:

```powershell
cd .\supermarket-react
Copy-Item .env.example .env.local
npm.cmd ci
```

Use `npm ci` (or `npm.cmd ci` in PowerShell) to install exactly the versions in the lockfile. Do not commit `.env.local`.

## 6. Local development setup

```powershell
npm.cmd start
```

This runs Vite on `http://localhost:5173`. `npm.cmd run dev` is an equivalent development command. Use the credentials displayed on the login page in seed mode. To stop Vite, press `Ctrl+C` in its terminal.

## 7. Environment variables

Copy `.env.example` to `.env.local` for local development:

| Variable | Purpose | Example |
| --- | --- | --- |
| `VITE_API_BASE_URL` | Public backend API origin and base path, without a trailing slash | `http://localhost:8000/api` locally; `https://<your-api-host>/api` on Vercel |
| `VITE_ENABLE_SEED_DATA` | Exact string `true` selects local sample data; `false` selects HTTP services | `false` |
| `VITE_API_TIMEOUT_MS` | Request timeout in milliseconds | `10000` |

Vite embeds `VITE_*` values in browser code. Put only public configuration here. Never put passwords, private keys, database credentials, or server secrets in these variables. After changing environment variables, restart Vite and rebuild. Set these values under Vercel Project Settings → Environment Variables for each environment.

## 8. Seed data enable/disable instructions

- **Seed/demo mode:** set `VITE_ENABLE_SEED_DATA=true` only when intentionally previewing local sample data. Product CRUD and demo storefront data are browser-local and are not persisted to MySQL.
- **Backend mode:** set `VITE_ENABLE_SEED_DATA=false` and configure `VITE_API_BASE_URL` to a publicly reachable Django API. A Vercel site cannot reach `localhost` on your development computer. Use the HTTPS URL of the deployed backend, ending in `/api`.
- Set both variables in Vercel Project Settings for Production and Preview, then redeploy. For a real storefront, never set the Vercel seed flag to `true`.
- The committed `.env.example` keeps local development in backend mode by default. Use `true` only to opt into the local demo.

## 9. API backend configuration

The base URL is in `src/config/appConfig.js`; endpoint paths are in `src/config/apiEndpoints.js`; request handling is in `src/services/apiClient.js`. UI components call `productService` or `authService`, not fetch URLs.

The existing Django backend provides the API contract used by this frontend:

- `POST /auth/register/`, `POST /auth/login/`, `POST /auth/google/`, `POST /auth/logout/`, `POST /auth/token/refresh/`, and `GET/PATCH /auth/profile/` use the Django JWT contract. The refresh token is held in `sessionStorage`; protected requests refresh access tokens and restore the profile after page reload.
- Product, category, supplier, inventory, customer, cart, wishlist, order, dashboard, and report services use the corresponding `/api/.../` endpoints in `src/config/apiEndpoints.js`.
- Product list responses are paginated as `{ count, next, previous, results }`; the product service unwraps `results`. Uploads use `FormData`. HTTP errors are rendered in the existing UI.
- Configure Django CORS to allow the exact Vercel production origin and any preview origins you use. `CORS_ALLOWED_ORIGINS` must contain the scheme and hostname, with no path. The browser cannot override a server CORS rejection.

The shared API client sets JSON headers, leaves `FormData` boundaries to the browser, applies request timeouts, handles JSON/text responses, refreshes JWT access tokens, and presents network/HTTP errors in the UI. Seed mode is explicitly opt-in; when backend mode is selected, the application does not fall back to fake products or orders.

## 10. Production build instructions

```powershell
npm.cmd run lint
npm.cmd run build
npm.cmd run preview
```

Vite writes the static production site to `dist/`. Preview the compiled output at the local URL it prints. Vercel uses `npm run build` and `dist` with the project root set to this folder.

## 11. Vercel account setup

1. Create or sign in to a Vercel account at vercel.com.
2. Have the project pushed to a GitHub account you can authorize.
3. In Vercel, choose **Add New → Project** and authorize access to that repository.

## 12. GitHub repository setup

The current project is in a subfolder of `Supermarket-Inventory`. Confirm the intended repository root before initializing Git. If the parent folder is already a Git repository, keep it and commit the `supermarket-react` folder as a subproject. Otherwise, initialize Git from the parent so it includes this folder and any other intended project files.

## 13. Pushing the project to GitHub

Create an empty GitHub repository in the browser, then, from the repository root:

```powershell
git init
git add .
git commit -m "Prepare SuperMart frontend for deployment"
git branch -M main
git remote add origin https://github.com/YOUR-ACCOUNT/YOUR-REPOSITORY.git
git push -u origin main
```

If Git is already initialized or a remote exists, inspect `git status` and `git remote -v` first; do not run `git init` or add a duplicate remote unnecessarily. Replace the example GitHub address with your repository URL.

## 14. Connecting GitHub with Vercel

In Vercel, import the GitHub repository and grant access to the selected repository. Select the intended production branch, usually `main`.

## 15. Configuring Vercel project settings

Set **Root Directory** to `supermarket-react` (if the repository root is the parent directory). Use these values:

- Framework preset: **Vite** (or Other if Vite is not detected).
- Install command: `npm ci`.
- Build command: `npm run build`.
- Output directory: `dist`.
- Node.js: 22.x (22.12 or later).

The `vercel.json` rewrite serves the SPA entry point on direct navigation to `/login`, `/dashboard`, and unknown paths. React then displays the intended screen or its custom 404.

## 16. Configuring production environment variables

In **Project → Settings → Environment Variables**, add `VITE_ENABLE_SEED_DATA=true` for a sample-data demonstration, or `false` for a real backend. Add `VITE_API_BASE_URL` for backend mode. Add `VITE_API_TIMEOUT_MS` only if the default 10 seconds needs adjustment. Apply values to the intended Production, Preview, and Development scopes. Trigger a new build after changing values because Vite substitutes them at build time.

## 17. Deploying the project

Click **Deploy** after importing and checking project settings. Vercel installs dependencies, runs the Vite production build, and publishes `dist/`. A successful deployment provides a `vercel.app` URL. No Vercel serverless functions are required for this frontend.

## 18. Testing the deployed application

On the deployment URL, verify the landing page, open and submit the login form, inspect dashboard data, add/edit/delete a demo product, use search and filters, sign out, and load `/login`, `/dashboard`, and an unknown URL directly. Try refresh and browser Back/Forward. Test phone and desktop widths. For backend mode, also test valid/invalid credentials, empty products, network failure, and expired sessions. Use browser developer tools to inspect console and network responses.

## 19. Custom domain configuration

In Vercel **Project → Settings → Domains**, add the domain and follow the displayed DNS instructions at the registrar. Wait for Vercel to verify DNS and issue TLS, then test both the apex domain and any `www` redirect you configure.

## 20. Troubleshooting common deployment errors

- **PowerShell says scripts are disabled:** run `npm.cmd ...` (for example, `npm.cmd start`) rather than changing system execution policy.
- **Build cannot find `package.json`:** set Vercel Root Directory to `supermarket-react`.
- **Output directory not found:** use build command `npm run build` and output `dist`.
- **Node engine mismatch:** select Node 22.x or later in Vercel.
- **Direct nested URL returns 404:** ensure the included `vercel.json` is in the Vercel project root and redeploy.
- **Dashboard reports a network error:** confirm seed mode is false only when a backend exists, verify its URL, TLS, endpoint paths, and CORS allowlist.
- **Backend returns unexpected data:** check the response contract in section 9 and server logs.
- **Environment changes have no effect:** Vite variables are build-time values; update Vercel settings and redeploy.

## 21. How to update the project after deployment

Make changes locally, run lint and build, then review the changed files and commit them. Keep secrets out of Git and never commit local `.env` files.

## 22. How to redeploy new changes

Push a commit to the connected production branch for an automatic production deployment. Push another branch or open a pull request to create a Preview deployment. Check the Vercel deployment status and test the generated URL before merging.

```powershell
git add .
git commit -m "Update frontend functionality"
git push origin main
```

## 23. Connect the Vercel frontend to Django

The Django project is in the sibling `backend/` folder in the development workspace. Vercel deploys only this static React app, so the Django API and MySQL database must also be hosted on a publicly reachable service. After deploying Django, set `DJANGO_ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS`, and `FRONTEND_URL` on the backend. Then set `VITE_ENABLE_SEED_DATA=false` and `VITE_API_BASE_URL=https://<public-api-host>/api` in Vercel and redeploy. Keep database credentials and Google client secrets on the backend; never add them to Vite `VITE_*` values. Until the public API URL is configured, the Vercel build cannot authenticate against the local Django server.

## 24. Rollback instructions

In Vercel **Project → Deployments**, select a previously successful Production deployment and choose **Promote to Production** or **Rollback**. For a source fix, revert the Git commit and push the revert; Vercel will build and deploy it automatically.

## 25. Production maintenance checklist

- Keep Node/npm and dependencies current through reviewed updates; retain the lockfile.
- Run `npm ci`, `npm run lint`, `npm run build`, and `npm audit` during changes.
- Review Vercel build output and browser errors after releases.
- Keep API origins, CORS rules, and environment scopes aligned.
- Keep database credentials and Django secrets on the backend; Vite environment values are public.
- Monitor backend availability and set appropriate backups and data retention on the backend.

## Audit findings and deployment status

- **Framework and routing:** React 19 + Vite 8 SPA. Client routes include `/` and `/shop` for the customer storefront, `/about` for the inventory introduction page, `/login`, and `/dashboard`; dashboard navigation includes Dashboard, Products, low-stock management, Suppliers, and Reports. A custom in-app 404 catches unknown paths. Vercel rewrite supports direct requests and refresh.
- **Languages and styling:** JavaScript/JSX, CSS, HTML. No UI or routing framework.
- **API and environment:** The current frontend has centralized API services for the sibling Django REST API. Production requires a public backend URL and seed mode disabled in Vercel.
- **Authentication:** Backend mode uses Django JWT authentication for customer and admin accounts. Seed mode is only a local browser demo.
- **Database and integrations:** The sibling backend is configured for MySQL. Vercel serves static frontend assets and does not host Django or MySQL.
- **Deployment:** Vite static output; no SSR or server routes. `vercel.json` provides the SPA rewrite.
- **Dependencies:** Versions in lockfile resolve successfully. `npm audit --offline --audit-level=moderate` reported 0 vulnerabilities. No package upgrades or additions were required for the implementation.
- **Quality checks run:** `npm run lint` and `npm run build` both pass. `npm audit --offline` passes. Browser automation is not configured in this repository; interactions are described in section 18 for manual verification.
- **Customer-commerce limits:** Payment remains cash-on-delivery/demo only. Real orders and stock updates require a reachable backend; seed mode keeps data only in the current browser.
- **Remaining deployment work:** Deploy the backend and MySQL on a public service, configure CORS for the Vercel origin, set the Vercel API URL and disable seed mode, then redeploy. A local MySQL server cannot serve Vercel visitors.

**Deployment status:** The frontend source supports backend mode, but Vercel needs the public Django API URL and a new deployment before the demo login is replaced by customer account sign-in.
