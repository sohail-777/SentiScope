# SentiScope – Sentiment Analysis for Product Reviews

Your original Flask + scikit-learn project (backend now rebuilt on FastAPI), rebuilt as a full-stack app:

| Layer | Tech |
|-------|------|
| Frontend | **React 19 + Vite**, React Router, **Framer Motion** (page transitions, springs, staggered reveals, animated SVG charts) |
| Backend | **Python / FastAPI** REST API (routers, dependency injection, Pydantic schemas, auto-generated OpenAPI docs at `/docs`), JWT authentication, role-based access, validation, rate limiting |
| Database | **MySQL** (PyMySQL), tables for users / products / reviews with foreign keys and indexes |
| ML | Your existing `model.pkl` + `vectorizer.pkl` (TF-IDF + Complement Naïve Bayes, NLTK preprocessing) |

## Features

- **Auth**: register, login (username or email), profile edit, change password, delete account. Passwords hashed (scrypt), JWT bearer tokens, brute-force rate limit on login.
- **Analyze**: single review with class probabilities and the words that influenced the prediction.
- **Batch & CSV**: paste many reviews or upload a CSV/TXT (text column auto-detected, up to 500 rows).
- **Products**: create/edit/delete products, attach reviews, per-product sentiment score and detail page.
- **History**: search, filter by sentiment/product, sort, paginate, move reviews between products, bulk delete, export CSV.
- **Insights**: 7/30/90-day trend chart, distribution, most-mentioned words per sentiment, product comparison.
- **Admin console** (role `admin`): platform stats, search users, promote/demote, disable, delete.
- **Public pages**: landing page with a live "try it" box (no login, nothing stored), About page, 404.

## Pages

`/` Landing · `/about` · `/login` · `/register` · `/dashboard` · `/analyze` · `/batch` · `/products` · `/products/:id` · `/history` · `/insights` · `/profile` · `/admin`

## Run it

### 1. MySQL

```bash
docker compose up -d          # or use your own MySQL 8 server
```

### 2. Backend (Python 3.10+)

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env          # edit MYSQL_PASSWORD (docker compose uses rootpass) and SECRET_KEY
python app.py                 # http://127.0.0.1:5000  ·  interactive API docs: http://127.0.0.1:5000/docs
```

In Windows PowerShell, activate the virtual environment with:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
```

On first start the app creates the `sentiment_db` database, the tables, and an admin account
(`admin` / `Admin@12345` by default, set `ADMIN_*` in `.env`). **Change that password.**

No MySQL handy? `DB_BACKEND=sqlite python app.py` runs the same code on a local SQLite file for a quick demo.

### 3. Frontend (Node 20.19+ / 22)

```bash
cd frontend
npm install
npm run dev                   # http://localhost:5173  (proxies /api to FastAPI on :5000)
```

For a single-server deployment run `npm run build`; FastAPI then serves `frontend/dist` itself at `/`
(run `uvicorn app:create_app --factory --host 0.0.0.0 --port 5000` with `APP_ENV=production` and a strong `SECRET_KEY`).

## API overview

| Method & path | Auth | Purpose |
|---|---|---|
| `POST /api/auth/register` · `/login` | – | create account / get JWT |
| `GET/PUT /api/auth/me` · `POST /api/auth/change-password` · `DELETE /api/auth/me` | user | profile |
| `POST /api/public/analyze` | – | demo analysis, not stored (30 req/min/IP) |
| `POST /api/analyze` · `/analyze/batch` · `/analyze/upload` | user | analyze & store |
| `GET/POST /api/products`, `GET/PUT/DELETE /api/products/<id>` | user | products |
| `GET /api/reviews` (`q, sentiment, product_id, sort, page, per_page`) · `/reviews/export` | user | history |
| `GET/PATCH/DELETE /api/reviews/<id>` · `POST /api/reviews/bulk-delete` | user | manage reviews |
| `GET /api/analytics/overview?days=&product_id=` | user | charts data |
| `GET /api/admin/stats` · `GET /api/admin/users` · `PATCH/DELETE /api/admin/users/<id>` | admin | administration |
| `GET /api/health` | – | DB + service health |
| `GET /docs` · `/openapi.json` | – | Swagger UI / OpenAPI schema (use the Authorize button with your JWT) |

## Tests

```bash
cd backend && pytest -q       # runs against SQLite, no MySQL needed
```

`tests/test_services.py` covers the business logic; `tests/test_api.py` covers the HTTP layer with FastAPI's `TestClient`.

## Backend layout

```
backend/
  app.py            app factory, CORS, error handlers, SPA hosting
  config.py         Settings (env vars)
  db.py             MySQL (PyMySQL) / SQLite connection layer + schema
  deps.py           FastAPI dependencies: DB session, JWT current_user, admin_user
  schemas.py        Pydantic request models
  security.py       password hashing (scrypt), JWT, validation, rate limiter
  model_service.py  loads model.pkl / vectorizer.pkl, predictions + keywords
  routers/          thin HTTP layer: auth, analyze, products, reviews, analytics, admin
  services/         business logic and SQL (framework-free, unit-tested)
```

## Notes

- `backend/sentiment_analysis_model.py` is your original training script (needs the Kaggle `Reviews.csv`). If you retrain, replace `model.pkl` / `vectorizer.pkl` in `backend/`.
- The bundled pickles were created with scikit-learn 1.8.0; `requirements.txt` pins 1.9.1 as in your original project and loads them with a harmless version warning. Retrain to silence it.
- NLTK `stopwords`/`wordnet` are downloaded automatically on first start. Without network access the app falls back to a built-in stop-word list, which may change predictions slightly.
