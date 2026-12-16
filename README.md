# SuperMart

SuperMart is a grocery storefront and inventory project with a React + Vite frontend and a Django backend.

## Project folders

- `supermarket-react/` — storefront and inventory interface.
- `backend/` — Django API and management commands.
- `AUTH.md`, `AUTHENTICATION_SETUP.md`, `DATABASE_SETUP.md`, and `API_DOCUMENTATION.md` — setup and API guides.

## Run locally

Start the frontend in one terminal:

```sh
cd supermarket-react
npm install
npm run dev
```

Start Django in another terminal:

```sh
cd backend
python manage.py runserver
```

Configure local environment variables using the `.env.example` files before connecting the backend to Google OAuth or MySQL. Never commit `.env` files or credentials.

## GitHub Pages

The workflow in `.github/workflows/deploy-pages.yml` builds the frontend from `supermarket-react/` and deploys it to GitHub Pages. The Vite base path is configured for this repository's `/supermarket/` project URL.
