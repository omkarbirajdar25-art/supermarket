# SuperMart Inventory Management

SuperMart is a full stack grocery storefront and inventory system. It uses the existing React + Vite application in `supermarket-react/` and Django REST Framework in `backend/`. Backend mode is the default; browser seed data is opt-in with `VITE_ENABLE_SEED_DATA=true`.

## Requirements

- Python 3.12 or 3.13 and the existing `backend/venv` (or another virtual environment).
- Node.js 22.12+ and npm.
- SQLite for local development, or MySQL 8+ for a shared/production database.

## Windows Git Bash setup

From the repository root, configure backend settings:

```bash
cp backend/.env.example backend/.env
```

Edit `backend/.env`. Keep SQLite with `DB_ENGINE=django.db.backends.sqlite3`, or create a MySQL database with UTF-8 support and set:

```dotenv
DB_ENGINE=django.db.backends.mysql
DB_NAME=supermart
DB_USER=your_mysql_user
DB_PASSWORD=your_mysql_password
DB_HOST=127.0.0.1
DB_PORT=3306
```

The project includes `mysqlclient`; if its Windows installation is unavailable, install a compatible MySQL client wheel before switching to MySQL. Existing database files and rows are not removed by migrations.

Install backend requirements and prepare the database:

```bash
source backend/venv/Scripts/activate
python -m pip install -r backend/requirements.txt
cd backend
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver
```

In a second Git Bash terminal, configure and start React:

```bash
cd supermarket-react
cp .env.example .env.local
npm install
npm run dev
```

The frontend API URL defaults to `http://127.0.0.1:8000`. To use the requested `/api` form, set `VITE_API_BASE_URL=http://localhost:8000/api`; both URL forms are supported. Keep `VITE_ENABLE_SEED_DATA=false` for database-backed mode. Restart Vite after changing environment files.

## Accounts and roles

- Create store administrators with `python manage.py createsuperuser`. Staff/superuser accounts have administrator access. Public registration always creates a `CUSTOMER`; a request cannot grant itself the admin role.
- Customers register in the storefront and receive JWT access and refresh tokens.
- Django Admin is at `http://127.0.0.1:8000/admin/`.
- Password reset uses Django's configured email backend. The default console backend prints reset links in the Django terminal; configure SMTP variables in `backend/.env` for real delivery.
- Payments are cash on delivery/demo only. The API does not charge or claim to process a payment.

## Google Sign-In

Create an OAuth 2.0 **Web application** client in Google Cloud Console. Add `http://localhost:5173` as an authorized JavaScript origin. Put the same client ID in `GOOGLE_CLIENT_ID` in `backend/.env` and `VITE_GOOGLE_CLIENT_ID` in `supermarket-react/.env.local`. Never commit client secrets; the backend accepts Google ID tokens and verifies them against the configured client ID. OAuth credentials are intentionally blank placeholders in the example files.

## API overview

All routes are under `/api/`. JWT protected routes use `Authorization: Bearer <access-token>`.

| Area | Routes |
| --- | --- |
| Auth | `POST auth/register/`, `POST auth/login/`, `POST auth/google/`, `POST auth/logout/`, `POST auth/token/refresh/`, `GET/PATCH auth/profile/`, `POST auth/forgot-password/`, `POST auth/reset-password/<uid>/<token>/` |
| Catalog | `GET/POST products/`, `GET/PATCH/PUT/DELETE products/<id>/`, `GET categories/`, category management at `categories/manage/` |
| Suppliers | CRUD at `suppliers/` (administrator only) |
| Storefront | `GET/POST orders/`, `GET/PATCH orders/<id>/`, `GET/POST/PATCH/DELETE cart/`, `GET/POST wishlist/`, customer addresses at `addresses/` |
| Inventory | `GET inventory/`, `POST inventory/` with `direction` `IN`, `OUT`, or `ADJUSTMENT`; history at `inventory/transactions/`; alerts at `inventory/low-stock/` |
| Reports | `GET dashboard/stats/`, `GET reports/sales/`, `GET reports/inventory/` (administrator only) |

Products keep the frontend shape `{id, name, category, price, quantity}` and include additional stock, image, supplier, and catalog fields. Supplier responses include the frontend `contact` field. Paginated product responses use `{count, next, previous, results}`. Checkout validates current stock and prices on the server, writes order lines and stock transactions, and decrements stock inside a database transaction. Customer cancellation is allowed only before processing and restores stock once. `ADJUSTMENT` treats `quantity` as the counted replacement stock level.

Full endpoint notes are in [API_DOCUMENTATION.md](API_DOCUMENTATION.md); authentication, database, and deployment notes are in `AUTH.md`, `DATABASE_SETUP.md`, and `DEPLOYMENT.md`.

## Verification

```bash
cd backend
python manage.py check
python manage.py makemigrations --check --dry-run
python manage.py test myapp
cd ../supermarket-react
npm run build
```

SQLite remains available when MySQL is not configured. Uploaded product images are stored under `backend/media/` in local development; configure persistent media storage when deploying.
