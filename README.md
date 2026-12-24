# Overengineering Detector

**Does your tech stack match the size of your project?** Describe a project, pick its technologies, and get a clear verdict: too heavy, too thin, or a good fit, with the reasons behind it.

A full-stack web app with a REST API, a PostgreSQL database and a rule-based scoring engine.

![A personal project with Kubernetes, rated highly overengineered](docs/screenshot.png)

> **Legacy version.** This began as a university course project. Its successor is **[Trimly](https://github.com/aeroplein/trimly)** ([live site](https://trimly-5gwt.onrender.com)), which reads a real GitHub repository and shows which npm dependencies it could drop. New development happens there.

## Tech stack

| Layer | Technology |
|---|---|
| Backend | Node.js, Express 5, Zod |
| Database | PostgreSQL |
| Authentication | JWT in an HttpOnly cookie, bcrypt, rate limits |
| Frontend | HTML, CSS and JavaScript, no framework |
| API documentation | OpenAPI 3, Swagger UI |
| Tests | Node.js test runner |

## Features

- **Analysis:** a score, a risk level, the rules that were triggered, and a recommendation for each one
- **What-if simulation:** change the scale or user count and see the new result without saving it
- **Comparison:** put two projects side by side
- **History:** every saved analysis stays on a timeline
- **Knowledge base:** what each technology is good for, its risks and its alternatives
- **Admin panel:** manage the technology catalog, protected by role

## Engineering highlights

- **One source of truth for the verdict.** The evaluation, badge, risk level and flags all come from the same list of rule results, so they cannot disagree.
- **Consistency is tested, not assumed.** One test runs about 140,000 combinations of technologies, scale and traffic and fails on any contradiction.
- **Explainable results.** The rules are fixed and documented. The same input always gives the same answer.
- **Private by default.** Every project query is limited to its owner, and all values reach the database as query parameters.
- **Hardened sign-in.** Failed logins are limited, signing out ends the session on the server, and nobody can register as an admin.
- **All-or-nothing saves.** An analysis and its flags and recommendations are written in one database transaction.

## What changed in the latest version

After the course, the project got a full review. These were the main problems and fixes:

| Before | After |
|---|---|
| A fixed limit for every project, so a stack that suits a large enterprise was rated "Highly overengineered" | The stack is compared with a range that depends on scale and traffic |
| The badge could say "High Risk" while the text said "acceptable" | One verdict, shared by every part of the result |
| The documented install steps failed | Reproducible install with a lockfile, checked against a new database |
| The tests needed a running database and changed the local `.env` | The tests run on their own and leave local files alone |
| Anyone who registered with the configured admin email became an admin | The role is given only from the server's command line |
| Unlimited password guesses, and a token that still worked after sign-out | 10 failed logins per 15 minutes, and sign-out cancels every token |
| An invalid id caused a server error | Clear `400` responses, and JSON for every error |

## How scoring works

Every technology has a complexity weight from 1 to 10. The sum should stay inside a range that depends on the project:

| Scale | Fitting weight |
|---|---|
| Personal | 0 to 25 |
| Startup | 12 to 45 |
| Enterprise | 25 to 75 |

From 1,000 daily users both ends rise by 6, from 10,000 by 12. A few rules add points on top, for example for Kubernetes in a personal project or for two frontend frameworks at once.

The **mismatch score** is the distance from a fitting stack:

| Score | Result |
|---|---|
| 0 | Balanced |
| 1 to 9 | Acceptable |
| 10 to 19 | Possibly over- or underengineered |
| 20 or more | Clearly over- or underengineered |

All rules are listed in [EXPLAIN.md](EXPLAIN.md#10-scoring-and-analysis-engine-backendsrcservicesscoringservicejs).

**Limits of this approach:** the weights are my own estimates, not measurements, and the app only knows what the user selects. That lesson led to Trimly, which looks at the code itself.

## Architecture

```mermaid
flowchart LR
    UI["Frontend<br/>HTML, CSS, JS"] -->|REST and cookie| R["Express routes"]
    R --> M["Auth and id checks"]
    M --> C["Controllers<br/>input validation"]
    C --> S["Services"]
    S --> E["Scoring engine<br/>no database access"]
    S --> DB[("PostgreSQL")]
```

The scoring engine is a set of plain functions with no database access, which is why it can be tested in isolation.

## Getting started

You need Node.js 20 or later and PostgreSQL.

1. Get the code and install the dependencies:

   ```bash
   git clone https://github.com/aeroplein/Overengineering-Detector.git
   cd Overengineering-Detector/backend
   npm ci
   ```

2. Create the database and fill it. Run the files in this order:

   ```bash
   createdb -U postgres overengineering_detector
   psql -U postgres -d overengineering_detector -f ../sql_scripts/tables.sql
   psql -U postgres -d overengineering_detector -f ../sql_scripts/populate_data.sql
   psql -U postgres -d overengineering_detector -f ../sql_scripts/migration_roles_and_technology_metadata.sql
   ```

   The last file adds the technology descriptions.

3. Create the settings file:

   ```bash
   cp .env.example .env
   ```

   Set `DB_PASSWORD` in `.env`. `JWT_SECRET` is generated on the first start.

4. Start the app:

   ```bash
   npm start
   ```

   Open http://localhost:3001. The API documentation is at http://localhost:3001/api-docs.

5. To use the admin panel, register in the app and then give your account the admin role:

   ```bash
   npm run set-role -- you@example.com admin
   ```

If you already have a database from an older version, run the last SQL file again. It adds the new column.

**Publishing the app:** set `NODE_ENV=production` so that cookies require HTTPS and the database certificate is checked. Set `TRUST_PROXY` to the number of proxies in front of the app. If your database provider uses its own certificate authority, set `DB_SSL_CA` to the path of its certificate.

## Tests

```bash
npm test
```

21 tests cover the scoring rules, the result text, the settings file, the login limit and the security headers. They need no database.

## API

All project, analysis and technology endpoints need a login. Errors look like `{ "error": "Message" }`.

| Method | Path | What it does |
|---|---|---|
| `POST` | `/auth/register`, `/auth/login`, `/auth/logout` | Account and session |
| `GET`, `POST` | `/projects` | List or create projects |
| `GET`, `PUT`, `DELETE` | `/projects/{id}` | Read, update or delete a project |
| `GET`, `POST` | `/projects/{id}/technologies` | Read or replace the selected technologies |
| `POST` | `/analysis/{projectId}` | Run and save an analysis |
| `GET` | `/analysis/{projectId}/dashboard` | Current result and timeline |
| `GET` | `/analysis/{projectId}/history` | Saved analyses |
| `POST` | `/analysis/{projectId}/what-if` | Simulate without saving |
| `GET` | `/analysis/compare?leftProjectId=1&rightProjectId=2` | Compare two projects |
| `GET` | `/technologies`, `/technologies/{id}`, `/knowledge/technologies` | Active technologies |
| `GET`, `POST` | `/admin/technologies` | Admin: list or create |
| `PUT`, `DELETE` | `/admin/technologies/{id}` | Admin: update or deactivate |
| `GET` | `/health` | Server status |

## Project structure

```
backend/
  src/
    config/        settings and database connection
    controllers/   request handling
    docs/          OpenAPI specification
    middleware/    authentication, rate limits, security headers, id checks
    routes/
    services/      business logic, scoring rules
    utils/         input validation
  scripts/         give or remove the admin role
  test/
frontend/          index.html, app.js, styles.css
sql_scripts/       tables, seed data, descriptions
EXPLAIN.md         a detailed walkthrough of the code
```

## Database

```mermaid
erDiagram
    USERS ||--o{ PROJECTS : owns
    PROJECTS ||--o{ PROJECT_TECHNOLOGIES : uses
    TECHNOLOGIES ||--o{ PROJECT_TECHNOLOGIES : "is used in"
    PROJECTS ||--o{ ANALYSIS_RESULTS : has
    ANALYSIS_RESULTS ||--o{ ANALYSIS_FLAGS : raises
    ANALYSIS_RESULTS ||--o{ RECOMMENDATIONS : gives

    USERS {
        int id PK
        string email UK
        string password_hash
        string role
        int token_version
        timestamp created_at
    }
    PROJECTS {
        int id PK
        int user_id FK
        string name
        int daily_users
        string scale
        string visibility
        timestamp created_at
    }
    TECHNOLOGIES {
        int id PK
        string name
        string category
        int complexity_weight
        string description
        string best_for
        string risk_notes
        string alternatives
        string docs_url
        boolean is_active
    }
    PROJECT_TECHNOLOGIES {
        int id PK
        int project_id FK
        int technology_id FK
    }
    ANALYSIS_RESULTS {
        int id PK
        int project_id FK
        int total_score
        int frontend_score
        int backend_score
        int infrastructure_score
        string evaluation
        timestamp created_at
    }
    ANALYSIS_FLAGS {
        int id PK
        int analysis_id FK
        string flag_name
        string severity
    }
    RECOMMENDATIONS {
        int id PK
        int analysis_id FK
        string recommendation_text
    }
```

## Known limits

- `visibility` is stored but does nothing yet: every project is visible only to its owner.
- Email addresses are not verified, and the registration form tells you when an address is already in use.
- It checks technologies, not code. It cannot tell whether a tool is used well.
- History entries saved before the scoring fix keep their old scores.

## License

For educational purposes, provided as is.
