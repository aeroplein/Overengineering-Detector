# OverEngineeringDetector Codebase Explanation

This file contains explanations of the code structure, logic, and patterns used in the OverEngineeringDetector project.

---

## 1. Project Structure & Code Reading Order

For a developer learning the project for the first time, here is the recommended sequence to explore the codebase:

### Phase 1: Database & Data Model (The Foundation)
Start here to understand what resources exist in the application (Users, Projects, Technologies, and Analysis Results) and how they relate to each other.
* **[sql_scripts/tables.sql](sql_scripts/tables.sql)**: Defines the PostgreSQL schema. Pay attention to how `projects` tie to `users`, how `project_technologies` links projects to technologies, and how `analysis_results` maps back to projects.
* **[sql_scripts/populate_data.sql](sql_scripts/populate_data.sql)**: Shows some seed data for technologies to understand how weight and attributes are structured.

### Phase 2: Backend Core (Architecture & Flow)
Next, follow how the Express web server bootstraps, defines its routes, uses middlewares, and delegates request handling to controllers.
* **[backend/src/config/](backend/src/config/)**: `env.js` and `db.js` configure environment variables and initialize the PostgreSQL client pool.
* **[backend/src/server.js](backend/src/server.js)**: The entry point of the backend app. It mounts static files, configures Swagger UI, and registers routes.
* **[backend/src/middleware/authMiddleware.js](backend/src/middleware/authMiddleware.js)**: Implements JWT verification to protect project and analysis API endpoints.
* **[backend/src/routes/](backend/src/routes/)**: Houses routes (`authRoutes.js`, `projectRoutes.js`, `technologyRoutes.js`, and `analysisRoutes.js`) linking endpoints to specific controllers.
* **[backend/src/controllers/](backend/src/controllers/)**: Handlers for parsing payloads, request validation, and calling service layer functions (e.g., `projectController.js` and `analysisController.js`).

### Phase 3: The Brain (Scoring & Analysis Services)
This is where the actual business logic lives. This layer performs database queries, evaluates project scale/complexity, calculates overengineering metrics, and generates reports.
* **[backend/src/services/authService.js](backend/src/services/authService.js)** & **[projectService.js](backend/src/services/projectService.js)**: Handles registration/login (using bcrypt) and CRUD operations for projects.
* **[backend/src/services/scoringService.js](backend/src/services/scoringService.js)**: Maps daily users and project scale to a target complexity value and calculates if selected technologies exceed it.
* **[backend/src/services/analysisService.js](backend/src/services/analysisService.js)**: Orchestrates the entire analysis process: runs the scoring algorithm, flags specific issues, and saves the final result (along with suggestions) to the database.

### Phase 4: Frontend (User Interface & Interaction)
Finally, look at how the user interacts with the API through the client web application.
* **[frontend/index.html](frontend/index.html)**: Contains the single-page application structure.
* **[frontend/app.js](frontend/app.js)**: Manages state, handles DOM updates, logs in/out users, and triggers analyses or what-if simulations against the backend.

---

## 2. Server Configuration Explained (`backend/src/server.js`)

### Middleware Configuration

```javascript
app.use(express.json());
app.use(express.static(frontendPath));
app.use("/api-docs/assets", express.static(swaggerUiPath));
```

1. **`app.use(express.json())`**: Built-in Express middleware that parses incoming requests with JSON payloads (i.e. `Content-Type: application/json`). It populates the `req.body` object. Without this, your controllers wouldn't be able to access the data sent in HTTP `POST` or `PUT` request bodies.
2. **`app.use(express.static(frontendPath))`**: Serves static files from the `frontend` folder. This allows the backend server to serve the frontend web application directly to the browser (e.g., loading `index.html` at `http://localhost:3001/`).
3. **`app.use("/api-docs/assets", express.static(swaggerUiPath))`**: Serves the static assets (CSS, JS, presets) needed by Swagger UI from the `swagger-ui-dist` package.

---

### Swagger UI API Documentation Route (`/api-docs`)

```javascript
app.get("/api-docs", (req, res) => {
    res.send(`<!doctype html>
<html lang="en">
...
    <script src="/api-docs/init.js"></script>
...
</html>`);
});
```

* **What it is**: Serves an HTML page representing Swagger UI. This is an interactive, browser-based documentation dashboard showing all backend endpoints.
* **How it works**:
  1. Renders a container `<div id="swagger-ui"></div>`.
  2. Loads Swagger UI CSS and JavaScript assets (served from the static middleware configuration).
  3. Loads `/api-docs/init.js` (`backend/src/docs/swaggerInit.js`), which calls `SwaggerUIBundle({...})` with `/openapi.json`. It is a separate file because the Content Security Policy blocks inline scripts.
  4. Swagger UI then dynamically constructs the developer documentation page, letting developers view endpoints and run test requests directly in the browser.

---

### Route Mounting & Health Check Endpoint

```javascript
app.use("/", authRoutes);
app.use("/", projectRoutes);
app.use("/", analysisRoutes);
app.use("/", technologyRoutes);

app.get("/health", (req, res) => {
    res.json({
        status: "ok",
        message: "Server is running"
    });
});
```

#### 1. Router Mounting (`app.use("/", ...Routes)`)
* **What it is**: Express Router allows you to organize your route paths and logic into separate files instead of putting hundreds of lines in `server.js`.
* **How the syntax works**:
  * `app.use(path, router)` mounts the specified router middleware at the specified path prefix. 
  * Here, `"/"` means the base URL. For example, if `authRoutes` defines a route for `POST /login`, mounting it at `"/"` makes it accessible at `http://localhost:3001/login`. If it was mounted at `/auth` (e.g., `app.use("/auth", authRoutes)`), it would become `http://localhost:3001/auth/login`.
* **Why it's structured this way**: Splitting the endpoints into components (`auth`, `project`, `analysis`, `technology`) keeps the codebase modular, clean, and easier to scale.

#### 2. Health Check Endpoint (`app.get("/health", ...)`)
* **What it is**: A standard lightweight GET endpoint that returns `{"status":"ok","message":"Server is running"}` in JSON format.
* **Why we do it**: It provides a simple way for monitoring systems, load balancers, cloud platforms (e.g., AWS, GCP, Render), or external status pages to ping the server and confirm the application is successfully booted up and accepting requests.

---

### OpenAPI / Swagger Specification (`openApiSpec`)

```javascript
import { openApiSpec } from "./docs/openapiSpec.js";

app.get("/openapi.json", (req, res) => {
    res.json(openApiSpec);
});
```

#### 1. What is `openApiSpec`?
`openApiSpec` is a large, static JavaScript object that follows the **OpenAPI 3.0.3 specification** format. It fully describes the structure of your backend API.

#### 2. Where is it imported from?
It is defined in and exported from **[backend/src/docs/openapiSpec.js](backend/src/docs/openapiSpec.js)**.

#### 3. What does it contain?
* **Info & Metadata**: The title of the API, descriptions, contact specs, and target server URLs (`http://localhost:3000`, `http://localhost:3001`).
* **Security Definitions**: Specifically, configuring JWT Bearer authorization (`bearerAuth`) so clients can authorize their requests using tokens.
* **Component Schemas**: Reusable JSON structures for validation and response typing:
  * `User`, `Project`, `Technology`, `Scores`, `Analysis`, `WhatIfPayload`, and `Error`.
* **API Paths**: Detailed documentation for every single HTTP route (`/auth/register`, `/projects`, `/analysis/{projectId}`, etc.), including:
  * Which HTTP method is used.
  * Which input parameters (path params or query params) are required.
  * The exact request body format.
  * The possible response statuses (e.g., `200 OK`, `400 Bad Request`, `401 Unauthorized`, `404 Not Found`) and what their JSON schemas look like.

---

### Port Binding & Process Event Handlers

```javascript
const PORT = Number(process.env.PORT || 3001);

const server = app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});

server.on("error", (error) => {
    console.error("SERVER ERROR:", error);
});

process.on("exit", (code) => {
    console.log("Process is exiting with code:", code);
});

process.on("uncaughtException", (err) => {
    console.error("UNCAUGHT EXCEPTION:", err);
});

export default server;
```

#### 1. Port Configuration (`PORT`)
* Reads `process.env.PORT` from the environment. If it is not configured, it defaults to port `3001`. It casts the value to a number.

#### 2. Starting the Server (`app.listen`)
* Starts the Express application as an HTTP server, binding it to the defined `PORT`. It outputs a console message when the server successfully starts listening for requests.

#### 3. Server Error Handling (`server.on("error")`)
* Listens for issues on the server socket. A common server error is `EADDRINUSE` (when the chosen port is already in use by another application). This prevents the application from failing silently.

#### 4. Node.js Process Events
* **`process.on("exit")`**: Listens for when the Node process is shutting down. It logs the exit code (e.g., `0` for successful termination, or non-zero if terminated due to an error).
* **`process.on("uncaughtException")`**: Listens for any runtime errors that occurred outside of a standard `try-catch` block. It prints the stack trace, which is crucial for debugging production bugs that would otherwise crash the application silently.

#### 5. Exporting Server (`export default server`)
* Exports the server instance. This allows automated test files (such as integration tests in the `test/` directory) to import the server, start it up, query its routes, and close it when done.

---

## 3. Authentication & Authorization Middleware (backend/src/middleware/authMiddleware.js)

This module handles authentication (determining *who* a user is via JWTs) and authorization (determining *what* permissions a user has).

### JWT Authentication Middleware (`authenticateToken`)

```javascript
export const authenticateToken = async (req, res, next) => {
    const token = extractToken(req);

    if (!token) {
        return res.status(401).json({ error: "Authorization token is required." });
    }

    const user = await getUserFromToken(token);

    if (!user) {
        return res.status(403).json({ error: "Invalid or expired token." });
    }

    req.user = user;
    next();
};
```

#### How the logic works:
1. **Extracts the token** from the cookie or the `Authorization: Bearer` header.
2. **Stops if it is missing** with `401 Unauthorized`.
3. **Checks the token** with `getUserFromToken`, which verifies the signature and the expiry date and then reads the account from the database (see section 7).
4. **Stops if it is not valid** with `403 Forbidden`.
5. **Continues** with the current `id`, `email` and `role` in `req.user`.

---

### Admin Authorization Middleware (`authorizeAdmin`)

```javascript
export const authorizeAdmin = (req, res, next) => {
    if (req.user?.role !== "admin") {
        return res.status(403).json({ error: "Admin access is required." });
    }
    next();
};
```

#### 1. What is this function?
This is a **Role-Based Access Control (RBAC) middleware**. While `authenticateToken` verifies *who* the user is, `authorizeAdmin` verifies if they have the *correct role/permissions* to access sensitive, administrative-level endpoints (such as managing technologies).

#### 2. How the logic works step-by-step:
1. **Pre-requisite (Execution Order)**: This middleware is designed to run **after** `authenticateToken`. Since `authenticateToken` verified the token and stored the current account in `req.user`, `authorizeAdmin` can safely inspect `req.user`'s properties.
2. **Check the user's role**:
   * It uses optional chaining (`req.user?.role`) to safely check the user's role. If the user object is missing, or if the role is not exactly `"admin"` (e.g., `"user"`), the request is blocked.
   * The server immediately returns an HTTP `403 Forbidden` status code with a JSON payload: `{ error: "Admin access is required." }`.
3. **Allow access**:
   * If the user's role is `"admin"`, the middleware calls `next()`. This passes control to the next handler/controller in the route queue, allowing the request to proceed.

---

## 4. Security Hardening & Crash Prevention Updates

We implemented security updates and crash-prevention safeguards in both the backend and frontend:

### 1. Environment Configurations & JWT Secret Setup
* **Action**: Created `backend/.env` by copying `.env.example` and populating it with a cryptographically strong, random, and secret 256-bit string for `JWT_SECRET`.
* **Benefit**: Ensures that JSON Web Tokens generated by the app cannot be forged or guessed by attackers in any deployed environment.

### 2. Safe Token Extraction (`backend/src/middleware/authMiddleware.js`)
* **Action**: Updated `extractToken` to run inside a `try/catch` block and implemented **optional chaining** (`req?.headers?.cookie` and `req?.headers?.authorization`).
* **Benefit**: Prevents the backend server from crashing if a request is made with completely missing headers, a missing request object, or if custom clients send malformed data.

#### How `extractToken` Works Step-by-Step:
1. **Try-Catch Wrapper**:
   * The whole function runs inside a `try/catch` block. If any unexpected error occurs (e.g., if the request structure is corrupt), the error is logged and `null` is returned instead of crashing the Node process.
2. **Safe Cookie Header Retrieval**:
   * `req?.headers?.cookie || ""` reads the `Cookie` request header. By using optional chaining (`?.`), it guarantees the server won't throw a `TypeError` if `req` or `req.headers` is undefined. It defaults to `""` if the header doesn't exist.
3. **Cookie Parsing**:
   * `cookieHeader.split(";")` splits the cookies string (e.g., `"token=abc; theme=dark"`) into individual cookies (`["token=abc", " theme=dark"]`).
   * `.map(c => c.trim())` removes leading/trailing whitespaces (converting `" theme=dark"` to `"theme=dark"`).
   * `.find(c => c.startsWith("token="))` searches for the key-value pair starting with `"token="`.
   * `?.slice("token=".length)` safely slices off `"token="` (leaving `"abc"`), using optional chaining in case no token cookie was found. If a token is successfully found, it is immediately returned.
4. **Fallback to Bearer Token (Authorization Header)**:
   * If there is no token cookie, it reads `req?.headers?.authorization || ""`.
   * `.trim().split(/\s+/)` trims the header string and splits it by one or more spaces (e.g., `"Bearer  my_token"` becomes `["Bearer", "my_token"]`).
   * It validates that the array has exactly two elements and the first element is `"Bearer"`. If valid, it returns the second element (`parts[1]`).
5. **Default Fallback**:
   * If both extraction methods fail, it falls back to returning `null`.

### 3. Safe Session State Parsing (`frontend/app.js`)
* **Action**: Wrapped the initial load parsing of the user state (`JSON.parse(localStorage.getItem("user") || "null")`) inside a `try/catch` block.
* **Benefit**: Prevents the frontend web app from crashing on start if the browser's `localStorage` gets corrupted or holds invalid/malformed JSON strings. If parsing fails, it safely cleans up `localStorage` and falls back to a signed-out state.

### 4. Automatic JWT Secret Key Generation (`backend/src/config/env.js`)
* **Action**: Added an `ensureJwtSecret` check prior to running `dotenv.config()`. It checks if `JWT_SECRET` is missing in the environment, empty, or set to the default placeholder (`your_jwt_secret_here`). If so, a cryptographically secure 256-bit key (`crypto.randomBytes(32).toString('hex')`) is automatically generated and updated in the `.env` file. We also updated the Zod schema to enforce that `JWT_SECRET` is a non-empty string.
* **Benefit**: Guarantees that the backend server is always started with a secure, unique `JWT_SECRET` key, preventing insecure fallbacks or deployment failures when the environment variables are not manually configured by the developer.

---

## 5. How Projects are Associated with a User

The application connects the projects page to a specific user through a secure, end-to-end flow from the browser to the PostgreSQL database. Here is exactly how that process works step-by-step:

### Step 1: User Login & Session Persistence
1. The user logs in via the login form in [app.js](frontend/app.js) by sending a request to `POST /auth/login`.
2. On success, the backend generates a JWT containing the user's `id`, `email`, and `role`, and sends it back to the browser inside an **HTTP-only cookie** named `token`.
3. The frontend stores basic non-sensitive user info (such as email and role) in `localStorage` to reflect the logged-in UI state.

### Step 2: Browser Sends the Request
1. When fetching the projects list or loading the projects page, the frontend calls `api("/projects")` using `fetch`.
2. Because the API request is configured with `credentials: "same-origin"`, the browser automatically includes the HTTP-only `token` cookie in the request headers.

### Step 3: Middleware Authentication (`authenticateToken`)
1. The routes in [projectRoutes.js](backend/src/routes/projectRoutes.js) are protected using the `authenticateToken` middleware:
   ```javascript
   router.get("/projects", authenticateToken, getAllProjectsController);
   ```
2. The request first passes through [authenticateToken](backend/src/middleware/authMiddleware.js):
   * It extracts the token using `extractToken(req)`.
   * It checks the token with `getUserFromToken(token)`.
   * Upon successful verification, it extracts the user's payload (including the user's database `id`) and attaches it to the request object as `req.user` (i.e., `req.user = decoded;`).
   * It calls `next()` to proceed.

### Step 4: Controller Extracts User ID
1. Control reaches [getAllProjectsController](backend/src/controllers/projectController.js) in [projectController.js](backend/src/controllers/projectController.js):
   ```javascript
   export const getAllProjectsController = async (req, res) => {
       try {
           const projects = await getAllProjects(req.user.id);
           res.json(projects);
       } catch (error) { ... }
   };
   ```
2. The controller extracts the user's unique database ID from `req.user.id` and passes it to the service layer.

### Step 5: Database Filtering (Service Layer)
1. The service function [getAllProjects](backend/src/services/projectService.js) in [projectService.js](backend/src/services/projectService.js) issues a SQL query to the database:
   ```sql
   SELECT p.*, ...
   FROM projects p
   ...
   WHERE p.user_id = $1
   ...
   ```
2. By adding `WHERE p.user_id = $1` (parameterized to `userId`), the database ensures that **only** the projects created by and associated with this specific user are retrieved.
3. For write operations (updates, deletion, adding technologies), the service functions similarly enforce ownership by matching the project ID *and* the user ID:
   ```sql
   UPDATE projects SET ... WHERE id = $5 AND user_id = $6
   ```
   This prevents any authenticated user from editing or deleting projects belonging to a different user.

---

## 6. PostgreSQL JSON Aggregation & `COALESCE` Explained

In [projectService.js](backend/src/services/projectService.js), the SQL query for `getAllProjects` uses complex aggregation functions to bundle a project's selected technologies into a single database response row.

### What does `COALESCE` do?
`COALESCE` is a built-in SQL function that evaluates a list of arguments in order and returns the **first non-null value** it encounters. 

```sql
COALESCE(expression_1, expression_2, ..., expression_n)
```

### Why is it used here?
In the query, we aggregate the joined technologies using `JSON_AGG` and `JSONB_BUILD_OBJECT`:

```sql
COALESCE(
    JSON_AGG(
        JSONB_BUILD_OBJECT(
            'id', t.id,
            'name', t.name,
            'category', t.category,
            'complexity_weight', t.complexity_weight
        )
        ORDER BY t.category ASC, t.name ASC
    ) FILTER (WHERE t.id IS NOT NULL),
    '[]'
) AS technologies
```

---

### 1. `JSONB_BUILD_OBJECT`
This function builds a JSON object (specifically in the binary-optimized `JSONB` format) from a list of alternating keys and values.
* **Syntax**: `JSONB_BUILD_OBJECT('key1', value1, 'key2', value2, ...)`
* **In this query**:
  ```sql
  JSONB_BUILD_OBJECT(
      'id', t.id,
      'name', t.name,
      'category', t.category,
      'complexity_weight', t.complexity_weight
  )
  ```
  For every technology row returned by the SQL join, this converts the database columns into a single JSON object. For example:
  ```json
  {
      "id": 1,
      "name": "React",
      "category": "Frontend",
      "complexity_weight": 2
  }
  ```

---

### 2. `JSON_AGG`
This is an **aggregate function** (similar to `SUM()` or `COUNT()`). Instead of summing numbers, it collects values (in this case, the JSON objects generated by `JSONB_BUILD_OBJECT`) from multiple rows and aggregates them into a **single JSON array**.
* **Syntax**: `JSON_AGG(expression [ORDER BY ...])`
* **In this query**: It takes the JSON objects representing each technology, sorts them, and aggregates them into a single array:
  ```json
  [
      { "id": 1, "name": "React", "category": "Frontend", "complexity_weight": 2 },
      { "id": 5, "name": "Docker", "category": "Infrastructure", "complexity_weight": 3 }
  ]
  ```

---

5. **Benefit**: This guarantees that the server always sends a valid, consistent datatype (an array) to the client, even when the project has zero technologies.

---

### 4. Step-by-Step Query Execution (The Pipeline)

To visualize how this complex query works, let's trace a sample database state through all 7 logical execution steps.

#### Sample Data State:
**`projects` table:**
| id | user_id | name |
|----|---------|------|
| 1  | 99      | "Project A" (User 99's project) |
| 2  | 99      | "Project B" (User 99's empty project) |
| 3  | 100     | "Project C" (Someone else's project) |

**`project_technologies` table:**
| project_id | technology_id |
|------------|---------------|
| 1          | 101           |
| 1          | 102           |

**`technologies` table:**
| id  | name   | category | complexity_weight |
|-----|--------|----------|-------------------|
| 101 | React  | Frontend | 6                 |
| 102 | Docker | DevOps   | 6                 |

---

### The 7 Execution Steps:

#### Step 1: Joins the Tables (`LEFT JOIN`)
We perform left joins between `projects`, `project_technologies`, and `technologies`. If a project has multiple technologies, it temporarily generates one row per technology.
*Intermediate Result:*
| p.id | p.user_id | p.name | t.id | t.name | t.category | t.complexity_weight |
|------|-----------|--------|------|--------|------------|---------------------|
| 1    | 99        | Project A | 101  | React  | Frontend   | 6                   |
| 1    | 99        | Project A | 102  | Docker | DevOps     | 6                   |
| 2    | 99        | Project B | NULL | NULL   | NULL       | NULL                |
| 3    | 100       | Project C | NULL | NULL   | NULL       | NULL                |

#### Step 2: Filters by User (`WHERE p.user_id = $1`)
We filter the intermediate table by the user ID (e.g. `99`). The database discards any rows that do not belong to the user making the request (discarding Project C).
*Intermediate Result:*
| p.id | p.user_id | p.name | t.id | t.name | t.category | t.complexity_weight |
|------|-----------|--------|------|--------|------------|---------------------|
| 1    | 99        | Project A | 101  | React  | Frontend   | 6                   |
| 1    | 99        | Project A | 102  | Docker | DevOps     | 6                   |
| 2    | 99        | Project B | NULL | NULL   | NULL       | NULL                |

#### Step 3: Groups by Project (`GROUP BY p.id`)
We instruct the database to collapse all rows sharing the same project ID (`p.id`) into a **single distinct row**. Without grouping, we would get duplicate project rows for Project A.
*Intermediate Groups:*
* **Group 1 (Project A):** Contains 2 technology rows (`React` and `Docker`).
* **Group 2 (Project B):** Contains 1 technology row (`NULL`).

#### Step 4: Constructs the JSON Objects (`JSONB_BUILD_OBJECT`)
For each technology record in a group, the database converts the columns into a formatted JSON object.
*Intermediate Result:*
* **Group 1 (Project A):**
  * Row 1 $\rightarrow$ `{"id": 101, "name": "React", "category": "Frontend", "complexity_weight": 6}`
  * Row 2 $\rightarrow$ `{"id": 102, "name": "Docker", "category": "DevOps", "complexity_weight": 6}`
* **Group 2 (Project B):**
  * Row 1 $\rightarrow$ `{"id": null, "name": null, "category": null, "complexity_weight": null}`

#### Step 5: Ignores Nulls (`FILTER (WHERE t.id IS NOT NULL)`)
This filter prevents PostgreSQL from putting empty `null` objects inside the final aggregated list for projects that have no technologies.
*Intermediate Result:*
* **Group 1 (Project A):** Both rows have valid IDs $\rightarrow$ Keep both JSON objects.
* **Group 2 (Project B):** The technology ID is `NULL` $\rightarrow$ Discards the empty JSON object, leaving zero items.

#### Step 6: Aggregates into an Array (`JSON_AGG`)
The database collects all remaining JSON objects from the group and aggregates them into a single JSON array.
*Intermediate Result:*
* **Group 1 (Project A) Aggregation:** `[{"id": 101, "name": "React", ...}, {"id": 102, "name": "Docker", ...}]`
* **Group 2 (Project B) Aggregation:** `NULL` (since all elements in the group were filtered out in Step 5).

#### Step 7: Handles Empty States (`COALESCE(..., '[]')`)
If the aggregation result is `NULL` (such as for Project B), `COALESCE` replaces that `NULL` with a clean empty JSON array `'[]'` to prevent frontend application crashes.
*Final Output:*
* **Project 1 (Project A):** `[{"id": 101, "name": "React", ...}, {"id": 102, "name": "Docker", ...}]`
* **Project 2 (Project B):** `[]`

---


## 7. Roles and Sign-out (`backend/src/services/authService.js`)

### How someone becomes an admin
Everyone registers as a normal `"user"`. The person who runs the server gives the admin role from the command line, after the account exists:

```bash
npm run set-role -- user@example.com admin
```

An earlier version gave the role to whoever registered with the address in `ADMIN_EMAIL`. The app does not verify email addresses, so a stranger could have registered with it first. The role now depends on access to the server, not on knowing an address.

### How sign-out works
A JSON Web Token stays valid until it expires, even after the browser deletes its cookie. To end a session for real, every user has a `token_version`:

1. `loginUser` writes the current version into the token.
2. `getUserFromToken` accepts a token only if its version still matches the database.
3. `signOutUser` raises the version, so every older token stops working on every device.

The same query reads the current role, so a role change applies at once. The cost is one small query per request.

### Protection against guessing
* An address can fail to log in 10 times in 15 minutes. Successful logins do not count.
* When the email is unknown, the password is still compared with a placeholder hash. The response takes the same time, so it does not reveal which emails exist.

---

## 8. User Registration & Parameter Syntaxes (backend/src/services/authService.js)

The [registerUser](backend/src/services/authService.js) function manages user registration. It utilizes two key patterns: JavaScript parameter destructuring and parameterized SQL queries.

### 1. Object Destructuring Syntax `{ email, password }`
Instead of taking individual positional arguments (like `registerUser(email, password)`), the function takes a single object and destructures it in the parameter list:
```javascript
export const registerUser = async ({ email, password }) => { ... }
```
#### Why it is used:
* **Caller Flexibility**: The caller passes a single object: `registerUser({ email: "user@example.com", password: "secure_password" })`.
* **Order Independence**: The caller doesn't have to remember which parameter comes first (email or password), eliminating bugs caused by swapped argument ordering.
* **Easy Extensibility**: If we decide to collect more info later (e.g. `fullName` or `bio`), we can simply extract it from the object: `async ({ email, password, fullName })`. This won't break existing codebase calls that do not provide the new fields.

---

### 2. Parameterized SQL Queries (`$1`, `$2` and `[values]`)
When communicating with the PostgreSQL database, queries use placeholders (`$1`, `$2`, `$3`) instead of directly injecting strings into the query text:

```javascript
const existingUser = await pool.query(
    `SELECT id FROM users WHERE email = $1`,
    [email]
);
```

#### Why it is used:
* **SQL Injection Prevention**: This is a critical security safeguard. If a malicious actor inputs an email containing SQL syntax (e.g., `' OR '1'='1`), interpolating it directly would allow executing arbitrary commands. Parameterization forces the PostgreSQL engine to treat the input strictly as data (a literal string), making injection impossible.
* **Safe Escaping**: Special characters, single quotes, and backslashes are automatically escaped by the `pg` client.
* **Execution Plans**: The database can compile the query structure once and reuse it for different values, improving database performance.

---

### 3. Step-by-Step Registration Flow
1. **Uniqueness Check**: Queries the database to see if a user with the same email already exists. If found, it returns `null` to indicate registration failed.
2. **Password Hashing**: Hashes the password using `bcrypt.hash(password, 10)`. The `10` is the salt rounds cost factor. It makes the hash slow to compute, protecting passwords from offline dictionary attacks.
3. **Database Insertion**: Inserts the new email, password hash, and the calculated user role (user or admin).
4. **RETURNING Clause**: The insert statement finishes with `RETURNING id, email, role, created_at`. This tells PostgreSQL to immediately respond with these database columns from the newly created row, saving us from having to run a separate `SELECT` query.

---

### 4. Cryptographic Password Hashing (`bcrypt.hash`)

In [authService.js](backend/src/services/authService.js):
```javascript
const passwordHash = await bcrypt.hash(password, 10);
```

#### What it does:
This line cryptographically processes the user's plaintext password into an unreadable, fixed-length sequence of characters called a **hash**. This is a **one-way function**: you can easily calculate the hash from the password, but it is mathematically impossible to reverse the hash to find the original password.

#### How it works step-by-step:
1. **Generates a Random Salt**: `bcrypt` automatically generates a "salt"—a string of random characters.
2. **Appends and Hashes**: It appends this salt to the user's password, and hashes it using the bcrypt algorithm.
3. **Applies Cost Factor (`10`)**: The number `10` represents the cost factor (specifically $2^{10} = 1024$ hashing rounds). This controls how much time/CPU cycles it takes to compute the hash:
   * **Why make it slow?** If an attacker leaks the database, they cannot quickly brute-force passwords using high-speed hardware because each guess takes ~50-100ms.
   * **Why 10?** It represents a balanced trade-off between user login speed and security.
4. **Builds the Output String**: The resulting string is formatted to include the metadata needed for validation:
   * Example output: `$2b$10$tQ1zR...`
     * `$2b$`: Indicates the bcrypt version.
     * `10`: Indicates the cost factor.
     * The rest of the characters contain the random salt and the hashed result concatenated together.

When the user logs in later, `bcrypt.compare(password, hash)` extracts the salt and cost factor directly from the hash string, applies them to the login password, and verifies if the resulting hash matches the one stored in the database.

---

## 9. Authentication Service Deep Dive (`backend/src/services/authService.js`)

This file contains the complete authentication service layer. It acts as the intermediary between the controllers (which handle incoming HTTP requests) and the database (which stores user profiles).

### Summary of Core Functions

Here is how each function behaves under the hood:

```mermaid
graph TD
    subgraph Registration
    Reg[registerUser] --> HashPass[Hash password with Bcrypt]
    HashPass --> DBInsert[Insert user into DB]
    DBInsert --> Exists{Email already used?}
    Exists -->|Yes| RetNull[Return null]
    Exists -->|No| RetUser[Return new user object]
    end

    subgraph Login
    Log[loginUser] --> FetchUser[Get user by email]
    FetchUser --> UserCheck{User found?}
    UserCheck -->|No| RetNull2[Return null]
    UserCheck -->|Yes| CompPass[Compare password hashes]
    CompPass --> PassCheck{Password matches?}
    PassCheck -->|No| RetNull2
    PassCheck -->|Yes| GenJWT[Sign JWT token]
    GenJWT --> RetSession[Return token & user metadata]
    end
```

#### 1. `registerUser({ email, password })`
* **Purpose**: Creates a new account with the `"user"` role.
* **Execution Flow**:
  1. Runs `bcrypt.hash(password, 10)` to hash the password.
  2. Inserts the user. If the email already exists, the database adds nothing and the function returns `null`.

#### 2. `loginUser({ email, password })`
* **Purpose**: Checks the credentials and issues a session token.
* **Execution Flow**:
  1. Finds the user by email.
  2. Compares the password with `bcrypt.compare`, or with a placeholder hash when the email is unknown. If they do not match, returns `null`.
  3. Signs a token that contains the user's id and `token_version`. It expires after `JWT_EXPIRES_IN`.

#### 3. `getUserFromToken(token)`
* **Purpose**: Turns a token into the current account.
* **Returns**: The user's `id`, `email` and `role` from the database, or `null` if the token is invalid, expired or signed out.

#### 4. `signOutUser(userId)`
* **Purpose**: Raises `token_version`, which ends every open session of the user.

---

## 10. Scoring and Analysis Engine (`backend/src/services/scoringService.js`)

This file compares the weight of the selected technologies with what the project needs, and decides whether the stack is too heavy, too thin, or fitting. The rules are fixed; no AI model is involved.

### 1. The fitting range

Every technology has a `complexity_weight` from 1 to 10. Their sum is the **stack weight**. Each scale has a range that the stack weight should stay in:

| Scale | Lightest | Heaviest |
|---|---|---|
| Personal | 0 | 25 |
| Startup | 12 | 45 |
| Enterprise | 25 | 75 |

Traffic moves both ends of the range: `+6` from 1,000 daily users, `+12` from 10,000.

A technology that is listed under two categories (TypeScript is both Frontend and Language) counts once.

### 2. Signals

`findSignals` applies the rules. Each rule that finds something returns a flag name and points. Scores, flags and recommendations are all built from this one list.

| Flag | Points | Condition |
|---|---|---|
| `CONTEXT_MISMATCH` | Weight above the range | The stack is heavier than the range allows |
| `MICROSERVICE_DELUSION` | 10 | Personal project with Kubernetes |
| `CLOUD_OVERKILL` | 6 | Infrastructure weighs more than the application, and the stack is not too thin |
| `RESUME_DRIVEN_DEVELOPMENT` | 5 | More than 6 / 10 / 15 technologies for Personal / Startup / Enterprise |
| `FRONTEND_FRAMEWORK_OVERLOAD` | 5 per extra framework | Two or more of React, Vue, Angular, Svelte (Next.js counts as React) |
| `INFRASTRUCTURE_OVERLOAD` | 4 | Personal project with two or more DevOps or cloud tools |
| `PREMATURE_OPTIMIZATION` | 4 per tool | Under 100 daily users with Kubernetes, AWS, GCP, Azure or Redis |
| `THIN_STACK_FOR_SCALE` | Weight below the range | 1 to 19 points missing |
| `UNDERENGINEERED_FOR_SCALE` | Weight below the range | 20 or more points missing |

The last two are underengineering points, the others are overengineering points.

### 3. The verdict

`total_score` is the larger of the two sums. It is the distance from a fitting stack, so **0 means the stack fits**. `getVerdict` turns it into one result, and the evaluation text, the badge and the risk level all read from that result:

| `total_score` | Evaluation | Badge | Risk |
|---|---|---|---|
| 0 | Reasonable stack. | Balanced | Low |
| 1 to 9 | Slightly thin / slightly complex but acceptable. | Acceptable | Low |
| 10 to 19 | Possibly underengineered / overengineered. | Underengineered / Overengineered | Medium |
| 20 or more | Underengineered for the project scale. / Highly overengineered. | Underengineered / Overengineered | High |

With no technologies selected the project is **Not rated**.

Flag severity uses the same limits (LOW below 10, MEDIUM below 20, then HIGH), so a flag never sounds worse than the verdict.

### 4. Recommendations and suggestions

* `generateRecommendations` gives one sentence per flag. For a thin stack it names the missing layers (backend, database, deployment).
* `generateSuggestions` offers alternatives only when the stack is overengineered by 10 points or more, and only for tools that weigh 7 or more.
