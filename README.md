# PETAL Habit Tracker

PETAL is a full-stack habit tracker built with Vanilla JavaScript, Express, and PostgreSQL. Create habits by category, check them off each day, and explore progress through charts, a calendar, and streaks. The app keeps the original botanical dashboard and supports light, dark, and system themes.

![PETAL desktop dashboard showing a real test account's check-ins](docs/screenshots/dashboard.jpg)

<img src="docs/screenshots/mobile-progress.jpg" alt="PETAL progress and streaks in dark mode on a phone" width="310">

## Run with Docker

Install Docker Engine with Docker Compose, then run the commands from the directory containing `compose.yaml`.

```bash
cp .env.example .env
openssl rand -hex 32
openssl rand -hex 32
```

Put the first random value in `POSTGRES_PASSWORD` and the second in `SESSION_SECRET` in `.env`. Docker Compose constructs the internal database URL from `POSTGRES_USER`, `POSTGRES_PASSWORD`, and `POSTGRES_DB`. The health checks wait for PostgreSQL, the migration, and the application.

```bash
docker compose up -d --build --wait
docker compose ps
```

Open [http://127.0.0.1:8000](http://127.0.0.1:8000) and create an account. Run `docker compose stop` to stop the services. Use `docker compose up -d --wait` to start them again. The named PostgreSQL volume keeps habits, check-ins, settings, and sessions across starts.

## Run without Docker

Use Node.js 24, npm, and PostgreSQL 17. Create a PostgreSQL database and an owner role for PETAL, then place the connection URL in `DATABASE_URL` and a generated secret in `SESSION_SECRET` in `.env`. Use the same browser address as `APP_ORIGIN`.

```bash
npm ci
npm run migrate
npm start
```

Open [PETAL locally](http://127.0.0.1:8000). Press **Control+C** in the terminal running Node to stop the application. See the [complete local setup in Turkish](docs/HOW_TO_RUN.md) for PostgreSQL commands, port changes, and troubleshooting.

## Usage

1. Register with an email, display name, and password.
2. Go to **My Habits**, select **Add Habit**, and choose a category and icon. Use a card's three-dot menu to edit or delete it from the active list. Deletion archives the habit so its historical check-ins stay available.
3. Mark today's habits complete. Open **Progress** to switch between daily, weekly, and monthly charts and select a date in the calendar. The denominator uses habits scheduled on days through today.
4. Use **Settings** to set the theme, first day of the week, and time zone. Use the profile button to change your display name.
5. When previous PETAL data is available on the same browser origin, **Settings → Import habits** copies those records into the signed-in account after confirmation. Repeating the import skips previously imported habits.

## Architecture

The Express server serves the frontend and the same-origin JSON API. Browser controllers in `script.js` use `lib/api-client.mjs` to fetch the authenticated workspace and submit changes. Routes, controllers, services, and a PostgreSQL repository each handle one part of a request. Browser charts and the API use the same date and progress functions in `lib/progress.mjs`.

```mermaid
flowchart LR
    Browser["HTML, CSS, Vanilla JS"] -->|Fetch + session cookie| Routes["Express routes + middleware"]
    Routes --> Controllers["Controllers"]
    Controllers --> Services["Services"]
    Services --> Repository["PostgreSQL repository"]
    Repository --> Database[("PostgreSQL")]
    Browser -.-> Progress["Shared progress functions"]
    Services -.-> Progress
```

| Area | Technology |
| --- | --- |
| Interface | HTML, CSS, native dialogs, SVG icons |
| Browser logic | Vanilla JavaScript and Fetch |
| Server | Node.js 24 and Express 5 |
| Data | PostgreSQL 17 and parameterized queries with `pg` |
| Authentication | bcrypt, Express sessions, PostgreSQL session store |
| Tests | Node test runner, Supertest, and PostgreSQL integration tests |
| Tooling | Docker Compose and GitHub Actions |

### Database and API

The database stores users, categories, habits, habit completions, user settings, and persistent sessions. The completion key `(user_id, habit_id, completion_date)` prevents duplicates, and its composite foreign key ties records to the habit owner. See the [ERD](docs/ERD.md) and [initial SQL migration](server/db/migrations/001_initial.sql).

| API group | Operations |
| --- | --- |
| `/api/auth/session`, `/api/auth/register`, `/api/auth/login`, `/api/auth/logout` | Session bootstrap, registration, sign-in, sign-out |
| `/api/profile`, `/api/preferences` | Read and update identity and settings |
| `/api/habits`, `/api/habits/:id` | Create, list, read, update, archive |
| `/api/habits/:id/completions/:date` | Set or clear a check-in |
| `/api/history`, `/api/progress`, `/api/workspace` | History, calculated statistics, authenticated workspace |
| `/api/import`, `/api/health` | Optional legacy data import, service health |

For verbs, request bodies, response codes, and examples, see the [API guide](docs/API_GUIDE.md).

## Test

```bash
npm test
npm run test:db
```

For `test:db`, set `DATABASE_TEST_URL` to an isolated PostgreSQL database with `test` in its name. The test creates and removes its own schema. The test suite uses fixtures for its inputs. New application accounts start with an empty habit list. See [local verification results](docs/VERIFICATION.md).

## Security and limits

PETAL hashes passwords with bcrypt, rotates the session when signing in, stores sessions in PostgreSQL, and validates CSRF tokens on writes. Cookies are HTTP-only and gain the Secure flag over HTTPS. Queries use parameters, and habit access always checks the signed-in user. See the [security guide](docs/SECURITY_GUIDE.md) for the trust boundaries and production settings.

The current release has no email verification, password-reset flow, or offline editing. The rate limiter uses process memory and is intended for a single app instance. The date model covers daily habits. PETAL’s deployment guide describes a managed PostgreSQL and HTTPS setup for future publishing. [Deployment guide](docs/DEPLOYMENT.md).

## Learn from the source

The [Turkish documentation index](docs/PROJECT_ARCHITECTURE.md) links the architecture, SQL, network and security concepts, practical exercises, and interview preparation. The [Phase 2 learning notes](LEARNING_NOTES.md) show the earlier browser-only version. The [GitHub publishing and local development guide](docs/GITHUB_YAYINLAMA_REHBERI.md) explains how to clone, run, and update the published project.

The botanical artwork was generated for PETAL. The screenshots show data entered during real browser workflows in a separate development database.
