# TalentHub — Online Recruitment Platform

**DSC5003 Storing and Retrieving Data — Track 1 Database Application Development**

TalentHub is a full-stack online recruitment platform built around PostgreSQL. Job seekers can maintain an online resume, search companies and jobs, apply with an immutable resume snapshot, and track screening results. Companies can publish jobs, review applications, and record screening decisions. Administrators manage users, companies, jobs, and dictionaries.

The project is intentionally scoped as a course MVP. It does **not** include chat, interviews, offers, onboarding, file uploads, email/SMS, or AI recommendations.

---

## 1. Features

### Job seeker

- Register and log in with email or phone
- Maintain profile, expected salary range, education, work/internship experience, and skills
- Search public companies by name, industry, and city
- Search jobs by keyword, city, salary range, job type, and sort order
- View job and company details
- Apply with a server-generated resume snapshot
- Track application status and read in-app notifications
- Receive explainable job recommendations based on city, skills, expected salary, education, and experience

### Company

- Register and log in
- Create and update one company profile
- Publish, edit, and close jobs (a saved job is published immediately; there is no draft state)
- View all applications received by the company, filter by job/status/pending review
- Open the immutable resume snapshot submitted with an application
- Mark an application as `PASSED` or `REJECTED`, with a candidate-visible note
- Receive notifications for new applications

### Administrator

- Search and inspect users; disable/enable accounts; reset passwords
- Inspect, edit, enable, and disable companies
- Inspect, edit, and remove jobs
- Maintain industry, city, and skill dictionaries
- View platform counts and job-status distribution
- Does **not** have access to applications or full resumes

### General

- JWT authentication, role-based authorization, and self-service password changes
- Object-level ownership checks
- In-app notification center with global unread counts and mark-all-as-read
- Responsive Ant Design UI
- Chinese / English language switch
- Explainable rule-based recommendations (no machine learning)

---

## 2. Technology stack

| Layer | Technology |
|---|---|
| Frontend | React 18, TypeScript 5, Vite 6, Ant Design 5, React Router 6, Axios, dayjs |
| Backend | FastAPI, SQLAlchemy 2.0, Pydantic 2, PyJWT, bcrypt, pg8000 |
| Database | PostgreSQL 16 |
| Tests | pytest against a real PostgreSQL test database |
| Package managers | pnpm (frontend), pip/venv (backend) |

### Backend dependencies

From `backend/requirements.txt`:

```text
fastapi==0.165.0
uvicorn==0.40.0
SQLAlchemy==2.0.51
pg8000==1.31.6
pydantic==2.13.4
PyJWT==2.13.0
bcrypt==5.0.0
python-multipart==0.0.32
httpx==0.28.1
pytest==9.0.3
```

### Frontend dependencies

Main packages from `frontend/package.json`:

```text
react, react-dom, react-router-dom
antd, @ant-design/icons
axios, dayjs
typescript, vite, @vitejs/plugin-react
```

The exact dependency tree is locked by `frontend/pnpm-lock.yaml`.

---

## 3. Repository structure

```text
.
├── backend/
│   ├── app/
│   │   ├── core/          # config, JWT/bcrypt, errors, responses, enums, time
│   │   ├── db/            # SQLAlchemy engine/session/base
│   │   ├── deps/          # auth and role dependencies
│   │   ├── models/        # SQLAlchemy ORM models and PostgreSQL enum mappings
│   │   ├── schemas/       # Pydantic request/response schemas
│   │   ├── services/      # snapshot, notifications, presenters, matching
│   │   └── routers/       # auth, public, seeker, company, admin, notifications
│   ├── scripts/seed_demo.py
│   ├── tests/             # 74 pytest tests
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── api/           # API client, endpoint wrappers, TypeScript types
│   │   ├── auth/          # AuthProvider, dictionaries, route guards
│   │   ├── components/    # shared UI components
│   │   ├── hooks/         # async data hooks
│   │   ├── i18n/          # language provider and Chinese/English dictionaries
│   │   ├── layouts/       # public site and dashboard layouts
│   │   ├── pages/         # public, auth, seeker, company, admin pages
│   │   ├── styles/        # theme and responsive CSS
│   │   └── utils/         # constants, formatting, storage
│   ├── package.json
│   ├── pnpm-lock.yaml
│   └── .env.example
├── db/
│   ├── schema.sql         # PostgreSQL DDL: enums, tables, constraints, indexes, triggers
│   ├── seed.sql           # dictionaries and default administrator
│   └── migrations/        # incremental migrations 001–003
├── .gitignore
└── README.md
```

The root README is the single setup and project guide. Course documentation (`docs/`) and the original project brief (`project_request.docx`) are intentionally not included in this source repository.

---

## 4. Prerequisites

- **PostgreSQL 16** (server and `psql`)
- **Python 3.12+**
- **Node.js 20+**
- **pnpm 10+**
- macOS, Linux, or Windows

Start PostgreSQL before running the application. Use an existing PostgreSQL account or create a local development account with ownership of the application database. The default database URL is a development example; configure your own account in `backend/.env`.

---

## 5. Quick start

Run all commands from the repository root unless noted otherwise.

### 5.1 Create the database

Ensure the PostgreSQL 16 server is running and the PostgreSQL command-line tools are on your PATH. Create an empty database named `recruitment` under your own development database account.

Replace `YOUR_DB_USER` with your PostgreSQL username. If the account does not have database creation privileges, ask the database administrator to create the database and assign ownership to that account.

```bash
createdb -h localhost -U YOUR_DB_USER recruitment
psql -h localhost -U YOUR_DB_USER -d recruitment -v ON_ERROR_STOP=1 -f db/schema.sql
psql -h localhost -U YOUR_DB_USER -d recruitment -v ON_ERROR_STOP=1 -f db/seed.sql
```

For a passwordless local connection using your operating-system username, the `-h` and `-U` options may be omitted when your PostgreSQL configuration supports it.

If `psql`/`createdb` are not on PATH, use the PostgreSQL installation's `bin` directory. For example, on macOS with Homebrew:

```bash
export PATH="/opt/homebrew/opt/postgresql@16/bin:$PATH"
```

`schema.sql` is intended for an **empty database** and should be run once. It contains the current schema, including all migration changes. `seed.sql` is idempotent for dictionaries and the default administrator. Do not reinitialize an existing database containing data you want to keep.

### 5.2 Backend environment

From the repository root, on macOS/Linux:

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
cp .env.example .env
```

On Windows PowerShell:

```powershell
Set-Location backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
Copy-Item .env.example .env
```

Edit `backend/.env` (do not commit it) and set the database connection to your own account:

```text
DATABASE_URL=postgresql+pg8000://YOUR_DB_USER:YOUR_DB_PASSWORD@localhost:5432/recruitment
```

Use the appropriate URL for a passwordless local connection if configured, and URL-encode reserved characters in a database password. Replace the development `JWT_SECRET` with a long random value when running outside local development.

### 5.3 Seed demo data and start the backend

In the activated backend virtual environment, with the database configuration set:

```bash
python scripts/seed_demo.py
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000
```

The optional demo seeding script is idempotent and creates 3 companies, 8 jobs (7 published, 1 closed), 2 job seekers with resume data, and 4 applications with status history and notifications. The default administrator and dictionaries come from `db/seed.sql`.

Keep the backend terminal running. Useful URLs:

- API base: <http://127.0.0.1:8000/api>
- Swagger UI: <http://127.0.0.1:8000/docs>
- Health check: <http://127.0.0.1:8000/api/health>

The health check should report that the database is connected.

### 5.4 Frontend

Open a separate terminal at the repository root:

```bash
cd frontend
pnpm install --frozen-lockfile
pnpm dev
```

Open <http://127.0.0.1:5173>.

If the backend uses a different address, copy `frontend/.env.example` to `frontend/.env` and set `VITE_API_BASE_URL` to the backend API base URL. Configure `CORS_ORIGINS` in the backend environment accordingly when the origins differ.

Production build:

```bash
pnpm build
```

This runs TypeScript type checking and the Vite production build. Output is written to `frontend/dist/`.

#### Running in GitHub Codespaces

Codespaces is an optional development environment; the project does not require a Codespaces-specific configuration in the repository. Install/start PostgreSQL 16 in the container, then follow the database and backend steps above. For browser access through a forwarded port, use a same-origin Vite proxy so the browser does not try to reach its own local port 8000.

In the frontend directory, create a local, ignored configuration:

```bash
mkdir -p .vite
cat > .vite/codespaces.config.ts <<'CONFIG'
import { mergeConfig } from 'vite'
import config from '../vite.config'

export default mergeConfig(config, {
  server: {
    host: '0.0.0.0',
    allowedHosts: [
      `${process.env.CODESPACE_NAME}-5173.${process.env.GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN}`
    ],
    proxy: { '/api': 'http://127.0.0.1:8000' }
  }
})
CONFIG
VITE_API_BASE_URL=/api pnpm exec vite --config .vite/codespaces.config.ts
```

Open forwarded port 5173 from the Codespaces Ports panel. Keep the forwarded port private for personal testing. The normal local configuration is unchanged.

### 5.5 Migrating an existing database

A fresh database only needs the current `db/schema.sql` and `db/seed.sql`, not the migrations. For an older database, first back it up and identify which migrations it still needs. Apply only the missing migrations in order, using the correct connection options and target database:

```bash
psql -d recruitment -f db/migrations/001_review_fixes.sql
psql -d recruitment -f db/migrations/002_remove_draft.sql
psql -d recruitment -f db/migrations/003_expected_salary.sql
```

- `001` contains earlier review fixes.
- `002` converts old `DRAFT` jobs to `PUBLISHED` and removes `DRAFT` from the `job_status` enum.
- `003` adds expected salary fields used by job recommendations.

---

## 6. Demo accounts

| Role | Account | Password |
|---|---|---|
| Job seeker | `alice@example.com` | `Demo@12345` |
| Job seeker | `bob@example.com` | `Demo@12345` |
| Company | `hr@acme.example.com` | `Demo@12345` |
| Company | `jobs@fintech.example.com` | `Demo@12345` |
| Company | `talent@greenedu.example.com` | `Demo@12345` |
| Administrator | `admin@example.com` | `Admin@12345` |

The default administrator is created by `db/seed.sql`; the other accounts are created by `scripts/seed_demo.py`. These credentials are for the course demo only. To change an account's password, open its workspace avatar menu and select Change password; sign in again afterward. Do not use demo credentials in a real deployment.

---

## 7. Testing

Backend tests use a **real PostgreSQL database**, not SQLite. From the backend directory with the virtual environment activated, configure a dedicated test database (never the application/demo database):

```bash
export TEST_DATABASE_URL=postgresql+pg8000://YOUR_DB_USER:YOUR_DB_PASSWORD@localhost:5432/recruitment_test
python -m pytest tests -q
```

Windows PowerShell:

```powershell
$env:TEST_DATABASE_URL = 'postgresql+pg8000://YOUR_DB_USER:YOUR_DB_PASSWORD@localhost:5432/recruitment_test'
python -m pytest tests -q
```

If the test account cannot create a database, create the empty test database with the correct owner first.

Test database behavior:

- Default test URL: `postgresql+pg8000://ddavin@localhost:5432/recruitment_test`
- Override with `TEST_DATABASE_URL`.
- The database name must end in `_test`; the test fixture refuses to run against a non-test database.
- The test helper recreates the schema in the test database; it does not drop the development database.
- `psql` must be available. Set `PSQL_BIN=/path/to/psql` if it is not in `PATH`.

Frontend verification:

```bash
cd frontend
pnpm build
```

Latest acceptance (29 November 2026, tested commit [`04173e9`](https://github.com/DevJJohn/talenthub-recruitment/commit/04173e9c8668ac58b495b89184aa4bdca964e238), merged via PR #1):

| Verification | Result |
|---|---|
| TypeScript + Vite production build | Passed |
| PostgreSQL-backed pytest | **74 passed**, 1 dependency deprecation warning (22.06 s) |
| Chromium browser smoke checks in Codespaces | **31 passed**, 0 failed |

The browser checks used a separate temporary Playwright harness in Codespaces, not a committed frontend test suite. They covered public pages, all three role workspaces, search, selected shortcuts, resume tabs, and mobile layouts; they were not exhaustive interaction tests.

The test suite covers authentication, role/ownership authorization, resume CRUD, company/job lifecycle, search and pagination, application snapshots, status transitions, notifications, admin management, recommendation scoring, and cross-city job/company data consistency.

---

## 8. Configuration

### Backend environment variables

Copy `backend/.env.example` to `backend/.env` when overriding defaults.

| Variable | Default | Purpose |
|---|---|---|
| `DATABASE_URL` | `postgresql+pg8000://ddavin@localhost:5432/recruitment` | Development example; replace with your actual PostgreSQL connection |
| `JWT_SECRET` | development-only value | Must be replaced outside local development |
| `JWT_ALGORITHM` | `HS256` | JWT signing algorithm |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | `1440` | Access token lifetime |
| `BCRYPT_ROUNDS` | `12` | Password hashing cost |
| `CORS_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` | Allowed frontend origins |
| `ENVIRONMENT` | `development` | Runtime environment label |
| `DEBUG` | `true` | Debug mode |
| `DB_ECHO` | `false` | SQLAlchemy statement logging |
| `LOG_LEVEL` | `INFO` | Application log level |

### Frontend environment variables

| Variable | Default | Purpose |
|---|---|---|
| `VITE_API_BASE_URL` | `http://127.0.0.1:8000/api` | Backend API base URL |

---

## 9. API overview

All API responses use a consistent envelope:

```json
{ "code": 0, "message": "ok", "data": {} }
```

Paginated `data`:

```json
{ "items": [], "total": 0, "page": 1, "page_size": 20 }
```

Main route groups:

| Area | Example routes | Access |
|---|---|---|
| Auth | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `PUT /api/auth/password`, `POST /api/auth/logout` | Public / authenticated |
| Dictionaries | `GET /api/dictionaries` | Public |
| Public companies | `GET /api/companies`, `GET /api/companies/{id}` | Public |
| Public jobs | `GET /api/jobs`, `GET /api/jobs/{id}` | Public |
| Seeker profile/resume | `GET/PUT /api/seeker/profile`, `/educations`, `/experiences`, `/skills` | Job seeker |
| Recommendations | `GET /api/seeker/recommended-jobs?limit=6` | Job seeker |
| Company profile/jobs | `GET/POST /api/company`, `/api/company/jobs` | Company |
| Apply | `POST /api/jobs/{id}/applications` | Job seeker |
| Seeker applications | `GET /api/seeker/applications`, `GET /api/seeker/applications/{id}` | Job seeker |
| Company applications | `GET /api/company/applications` (including `pending=1`), `GET /api/company/applications/{id}`, `PUT .../status` | Company |
| Notifications | `GET /api/notifications`, `GET /api/notifications/unread-count`, `PUT /api/notifications/{id}/read`, `PUT /api/notifications/read-all` | Authenticated |
| Admin users | `/api/admin/users`, `.../status`, `.../reset-password` | Administrator |
| Admin companies | `/api/admin/companies`, `.../status` | Administrator |
| Admin jobs | `/api/admin/jobs`, `.../remove` | Administrator |
| Admin dictionaries | `/api/admin/dictionaries/{kind}` | Administrator |

Interactive request/response documentation is available at `/docs` while the backend is running.

---

## 10. Key design decisions

- **One application per seeker/job pair** via `UNIQUE(job_id, seeker_id)`.
- **Server-generated resume snapshot**: the backend assembles profile, education, experience, and skills when the application is created. Companies see this immutable snapshot, not the seeker's later profile edits.
- **Application status machine**: `SUBMITTED → VIEWED → PASSED/REJECTED`. `PASSED` means the resume passed initial screening, not that the candidate was hired.
- **Append-only history**: `application_status_history` records each transition.
- **Notifications**: new applications notify the company; review results notify the seeker.
- **Pending applications**: `SUBMITTED` and `VIEWED` are both awaiting review; the company dashboard and filter use the same definition.
- **Public job visibility**: `job.status = PUBLISHED` and `company.status = ACTIVE`.
- **Separate locations**: a company has its own location and each job has its own work city; position and company details display the respective locations.
- **Immediate publishing**: creating a job sets it to `PUBLISHED`; there is no draft state.
- **Explainable recommendations**: city 30, skill keywords 30, expected salary overlap 20, education 10, experience 10. The API returns a score and reasons; no ML model is used.
- **Privacy boundary**: administrators can manage accounts/companies/jobs but do not receive application or resume endpoints.
- **JWT session versioning**: disabling an account or changing its password increments `session_version`, invalidating existing tokens.

---

## 11. Chinese / English UI

- A language switch is available in the public header, dashboards, and login/register pages.
- The preference is stored in `localStorage` under `talenthub_lang`.
- Ant Design locale, dates, page titles, forms, tables, dialogs, notifications, and messages switch together.
- System UI and demo data are translated through dictionaries in `frontend/src/i18n/`.
- User-created content (new company names, job descriptions, resumes, review notes) is not automatically translated; the original language is preserved.

---

## 12. Troubleshooting

| Problem | Check |
|---|---|
| `psql: command not found` | Add PostgreSQL `bin` to `PATH`, e.g. `/opt/homebrew/opt/postgresql@16/bin` on macOS |
| Backend cannot connect to database | Verify `DATABASE_URL`, database name, user, password, and that PostgreSQL is running |
| Frontend gets CORS/network errors | Ensure backend is running on port 8000 and `VITE_API_BASE_URL` points to it |
| Frontend login fails with a database error | Confirm `db/schema.sql` and `db/seed.sql` were loaded |
| `pnpm: command not found` | Install pnpm (`npm install -g pnpm`) or enable Corepack |
| Tests refuse to run | Set `TEST_DATABASE_URL` to a database whose name ends in `_test` |
| Port already in use | Stop the old process on 8000/5173 or choose another port |

---

## 13. Known limitations

- Logout revocation is stored in process memory. It works for a single process but not across multiple workers; production would need a revocation table or Redis.
- The demo data is small (3 companies and 8 jobs). A large-scale performance dataset and load-test measurements are not included.
- Route-level frontend code splitting is not implemented; the production build may report a large-bundle warning.
- Optional P1 features such as forgot-password email flow, company logo upload, audit log UI, and advanced dashboards are not implemented.
- There is no full migration framework (Alembic/Flyway); the project uses `db/schema.sql` plus small numbered SQL migrations.
- The UI uses a client-side language layer; newly entered user content is not machine-translated.
- The company workspace's public-company-page shortcut intentionally leads to the TalentHub homepage as the agreed course-demo placeholder; no standalone company website is implemented.

---

## 14. Course project

This repository is submitted for **DSC5003 Storing and Retrieving Data, Track 1: Database Application Development**. It is a demonstration project, not a production recruitment service. The in-app footer states this explicitly.
