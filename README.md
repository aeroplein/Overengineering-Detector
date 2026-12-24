# Overengineering Detector

> **This is the legacy version.** I built it in a few days as a course project. The new version is **[Trimly](https://github.com/aeroplein/trimly)** ([live site](https://trimly-5gwt.onrender.com)): it reads a GitHub repository and shows which npm dependencies you can remove. New work happens there.

You describe a project (scale and daily users), pick its technologies from a list, and the app tells you whether the stack is too heavy, too thin, or about right.

![A personal project with Kubernetes, rated highly overengineered](docs/screenshot.png)

## Features

- Register and log in (JWT in an HttpOnly cookie, passwords hashed with bcrypt)
- Create, edit and delete projects
- Analyze a project, with flags, recommendations and a saved history
- What-if simulation that does not save anything
- Compare two projects
- Knowledge base with a short description of each technology
- Admin page to manage the technology list
- Swagger UI for the API

**Built with:** Node.js, Express 5, PostgreSQL, and plain HTML, CSS and JavaScript.

## How the result is decided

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

**Keep in mind:** the weights and limits are my own estimates, not measurements, and the app only knows what you tick. That is the main reason Trimly reads the code instead.

## Setup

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

   Set `DB_PASSWORD` in `.env`. Change `ADMIN_EMAIL` to your own address: whoever registers with it becomes the admin. `JWT_SECRET` is generated on the first start.

4. Start the app:

   ```bash
   npm start
   ```

   Open http://localhost:3001. The API documentation is at http://localhost:3001/api-docs.

## Tests

```bash
npm test
```

The tests need no database. They cover the scoring rules and the settings file. One of them goes through thousands of technology combinations and checks that the evaluation, badge, risk level and flags never contradict each other.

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
    middleware/    authentication and id checks
    routes/
    services/      business logic, scoring rules
    utils/         input validation
  test/
frontend/          index.html, app.js, styles.css
sql_scripts/       tables, seed data, descriptions
EXPLAIN.md         study notes on how the code works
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
- An email that was once an admin stays an admin after `ADMIN_EMAIL` changes.
- It checks technologies, not code. It cannot tell whether a tool is used well.
- History entries saved before the scoring fix keep their old scores.

## License

For educational purposes, provided as is.
