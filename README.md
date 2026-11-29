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

- JWT authentication and role-based authorization
- Object-level ownership checks
- In-app notification center with unread counts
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
│   ├── tests/             # 73 pytest tests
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

The course documentation folder (`docs/`) and the original project brief (`project_request.docx`) are intentionally **not** included in this repository.

---

## 4. Prerequisites

- **PostgreSQL 16** (server and `psql`)
- **Python 3.12+**
- **Node.js 20+**
- **pnpm 10+**
- macOS, Linux, or Windows

For local development, PostgreSQL can use a passwordless local connection. On other machines, set `DATABASE_URL` to your own database user/password.

---

## 5. Quick start

Run all commands from the repository root unless noted otherwise.

### 5.1 Create the database

```bash
createdb recruitment
```

If `psql`/`createdb` are not in `PATH`, use your PostgreSQL installation path. Example on macOS with Homebrew:

```bash
export PATH="/opt/homebrew/opt/postgresql@16/bin:$PATH"
```

Load the schema and base data:

```bash
psql -d recruitment -f db/schema.sql
psql -d recruitment -f db/seed.sql
```

`schema.sql` is intended for an **empty database** and should be run once. `seed.sql` is idempotent for dictionaries and the default administrator.

### 5.2 Backend

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate             # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env                  # optional; defaults work for local development
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000
```

On Windows PowerShell, activate with:

```powershell
.\.venv\Scripts\Activate.ps1
```

Useful URLs:

- API base: <http://127.0.0.1:8000/api>
- Swagger UI: <http://127.0.0.1:8000/docs>
- Health check: <http://127.0.0.1:8000/api/health>

If the default database user in `.env` is not correct for your machine, update:

```text
DATABASE_URL=postgresql+pg8000://YOUR_USER:YOUR_PASSWORD@localhost:5432/recruitment
```

For any non-local deployment, replace the development `JWT_SECRET` with a long random value.

### 5.3 Demo data

```bash
cd backend
python scripts/seed_demo.py
```

The script is idempotent and creates:

- 3 companies
- 8 jobs (7 published, 1 closed)
- 2 job seekers with education, experience, skills, and expected salary
- 4 applications with status history and notifications

### 5.4 Frontend

```bash
cd frontend
pnpm install
pnpm dev
```

Open <http://127.0.0.1:5173>.

Production build:

```bash
pnpm build
```

The output is written to `frontend/dist/`.

If the backend runs somewhere other than `http://127.0.0.1:8000/api`, copy `.env.example` to `.env` and set:

```text
VITE_API_BASE_URL=http://your-backend:8000/api
```

### 5.5 Migrating an existing database

A fresh database only needs `db/schema.sql`. If the database was created before the review fixes, run the migrations once in order:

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

The default administrator is created by `db/seed.sql`. Change its password after the first login in any real deployment.

---

## 7. Testing

Backend tests use a **real PostgreSQL database**, not SQLite:

```bash
cd backend
python -m pytest tests -q
```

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

Recent local result: **73 backend tests passed**; TypeScript and Vite production build succeed.

The test suite covers authentication, role/ownership authorization, resume CRUD, company/job lifecycle, search and pagination, application snapshots, status transitions, notifications, admin management, and recommendation scoring.

---

## 8. Configuration

### Backend environment variables

Copy `backend/.env.example` to `backend/.env` when overriding defaults.

| Variable | Default | Purpose |
|---|---|---|
| `DATABASE_URL` | `postgresql+pg8000://ddavin@localhost:5432/recruitment` | PostgreSQL connection |
| `JWT_SECRET` | development-only value | Must be replaced outside local development |
| `JWT_ALGORITHM` | `HS256` | JWT signing algorithm |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | `1440` | Access token lifetime |
| `BCRYPT_ROUNDS` | `12` | Password hashing cost |
| `CORS_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` | Allowed frontend origins |
| `ENVIRONMENT` | `development` | Runtime environment label |
| `DEBUG` | `true` | Debug mode |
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
| Auth | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me` | Public / authenticated |
| Dictionaries | `GET /api/dictionaries` | Public |
| Public companies | `GET /api/companies`, `GET /api/companies/{id}` | Public |
| Public jobs | `GET /api/jobs`, `GET /api/jobs/{id}` | Public |
| Seeker profile/resume | `GET/PUT /api/seeker/profile`, `/educations`, `/experiences`, `/skills` | Job seeker |
| Recommendations | `GET /api/seeker/recommended-jobs?limit=6` | Job seeker |
| Company profile/jobs | `GET/POST /api/company`, `/api/company/jobs` | Company |
| Apply | `POST /api/jobs/{id}/applications` | Job seeker |
| Seeker applications | `GET /api/seeker/applications`, `GET /api/seeker/applications/{id}` | Job seeker |
| Company applications | `GET /api/company/applications`, `GET /api/company/applications/{id}`, `PUT .../status` | Company |
| Notifications | `GET /api/notifications`, `GET /api/notifications/unread-count` | Authenticated |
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
- **Public job visibility**: `job.status = PUBLISHED` and `company.status = ACTIVE`.
- **Immediate publishing**: creating a job sets it to `PUBLISHED`; there is no draft state.
- **Explainable recommendations**: city 30, skill keywords 30, expected salary overlap 20, education 10, experience 10. The API returns a score and reasons; no ML model is used.
- **Privacy boundary**: administrators can manage accounts/companies/jobs but do not receive application or resume endpoints.
- **JWT session versioning**: disabling an account increments `session_version`, invalidating existing tokens.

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
- The demo data is small (3 companies and 8 jobs). The larger 1,000-company/5,000-job performance dataset and P95 measurements are not included.
- The main frontend bundle is about 1.5 MB (approximately 476 KB gzipped); route-level code splitting is not implemented.
- Optional P1 features such as forgot-password email flow, company logo upload, audit log UI, and advanced dashboards are not implemented.
- There is no full migration framework (Alembic/Flyway); the project uses `db/schema.sql` plus small numbered SQL migrations.
- The UI uses a client-side language layer; newly entered user content is not machine-translated.

---

## 14. Course project

This repository is submitted for **DSC5003 Storing and Retrieving Data, Track 1: Database Application Development**. It is a demonstration project, not a production recruitment service. The in-app footer states this explicitly.
