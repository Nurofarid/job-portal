# Job Portal and Recruitment Management System

**AUCA · Databases (COM-424) · Nurofarid Kukanbekova**

A web application that connects **job seekers** and **employers**. Companies register, post vacancies and review candidates. Job seekers create a profile, upload a PDF resume, search for jobs and apply. Every step is stored in a **PostgreSQL** relational database: registration, posting, searching, applying, reviewing, changing a candidate's status, interviews and reports.

![Home page](docs/screenshots/01_home.png)

---

## Contents

1. [Features](#features)
2. [Technologies](#technologies)
3. [How the project meets the requirements](#how-the-project-meets-the-requirements)
4. [ER diagram](#er-diagram)
5. [Database design](#database-design)
6. [Business rules enforced by the database](#business-rules-enforced-by-the-database)
7. [Security](#security)
8. [Backups](#backups)
9. [Course labs used in this project](#course-labs-used-in-this-project)
10. [Oracle University training](#oracle-university-training)
11. [Project structure](#project-structure)
12. [How to run it](#how-to-run-it)
13. [Sample accounts](#sample-accounts)
14. [API endpoints](#api-endpoints)
15. [Testing](#testing)
16. [Screenshots](#screenshots)

---

## Features

**Job seeker**
- Register and log in
- Create and edit a profile (headline, experience, education, skills)
- Upload PDF resumes (the file is saved in the database)
- Search jobs by keyword and filter them by city, category, employment type, work mode, skill and minimum salary
- Apply to a job with a resume and a cover letter. Applying twice to the same job is blocked.
- Follow each application: current status, full status history and interviews
- Withdraw an application

**Employer (company)**
- Register a company together with the first recruiter account
- Post jobs with salary range, deadline and required skills, and open or close them
- See all candidates for a job, with how many of the required skills each one has
- Open a candidate's profile, cover letter and resume PDF
- Change a candidate's status: *Submitted → Under review → Interview → Offered → Hired*, or *Rejected*
- Schedule interviews, then record the result, feedback and a rating
- Reports: jobs posted, applications per job and per status, average applications per job, hires, average days to hire, demanded skills

---

## Technologies

| Part | Technology | What it does |
|------|------------|--------------|
| Database | **PostgreSQL** | Stores all data: tables, keys, constraints, transactions |
| Backend (API) | **Node.js + Express** | Receives requests from the website and runs plain SQL queries with the `pg` library (no ORM, so the SQL is visible) |
| Frontend | **React + Vite** | The website people click on |
| Login | **bcrypt + JWT** | Passwords are stored only as hashes. After login the browser gets a signed token (a JSON Web Token) that proves who you are |
| Security | **helmet + express-rate-limit** | Safe browser headers; blocks password guessing on the login form |
| File upload | **multer** | Receives the PDF resume and passes its bytes to the database |

---

## How the project meets the requirements

| Requirement | Where it is |
|-------------|-------------|
| Normalized relational database (3NF) | [`database/schema.sql`](database/schema.sql) has 15 tables. See [Database design](#database-design) |
| ER diagram | [`docs/er-diagram.png`](docs/er-diagram.png) (full, with all columns), [`docs/er-conceptual.png`](docs/er-conceptual.png), and the Mermaid sources in `docs/*.mmd` |
| Primary keys | Every table. Composite PKs in `seeker_skills`, `job_skills` and `status_transitions` |
| Foreign keys | 22 foreign keys, including **composite** FKs (see business rules) |
| Constraints | `NOT NULL`, `UNIQUE`, `CHECK` (salary range, rating 1–5, PDF only, max 5 MB, allowed values), `DEFAULT`, and a trigger for status transitions |
| SQL JOINs | Job search, candidate lists, application details, reports (`server/src/routes/*.js`, `database/queries.sql`) |
| GROUP BY + aggregate functions | Reports: `COUNT`, `AVG`, `MAX`, `ROUND`, `COUNT … FILTER`, `STRING_AGG`, `json_agg`, `HAVING` |
| Subqueries | `EXISTS` / `NOT EXISTS` in the skill filter and download permission check; scalar subqueries in reports; a subquery in `FROM` for skill matching |
| Transactions | Registration (user + profile / company + employer), applying (application + first history row), status change (update + history), scheduling an interview (status + interview), posting a job (job + skills), profile update (profile + skills) |
| No duplicate applications | `UNIQUE (job_id, seeker_id)` on `applications` |
| History of status changes | Table `application_status_history`. Every change is written in the same transaction as the status update |
| Real database, not static data | Every page reads from and writes to PostgreSQL through the API |
| Defense scenario | [`docs/defense-guide.md`](docs/defense-guide.md): a step-by-step script |
| Oracle training (19 hours) | See [Oracle University training](#oracle-university-training) |
| Protection against SQL injection and attacks | See [Security](#security) |
| Backup and restore | `npm run db:backup`, `npm run db:restore`, automatic daily backup. See [Backups](#backups) |

---

## ER diagram

### Conceptual view: entities and relationships

![Conceptual ER diagram](docs/er-conceptual.png)

How to read the lines: `||` means **exactly one**, `o|` means **zero or one**, `o{` means **zero or many**, and `|{` means **one or many**. For example, *a company offers zero or many jobs, and each job belongs to exactly one company*.

### Full diagram: all tables, columns and keys

![Full ER diagram](docs/er-diagram.png)

The diagrams are generated from the Mermaid files [`docs/er-diagram.mmd`](docs/er-diagram.mmd) and [`docs/er-conceptual.mmd`](docs/er-conceptual.mmd). An SVG version is in [`docs/er-diagram.svg`](docs/er-diagram.svg).

### Relationships

| Relationship | Type | How it is built |
|--------------|------|-----------------|
| User – Job seeker | 1 : 0..1 | `job_seekers.user_id` is both PK and FK to `users` |
| User – Employer | 1 : 0..1 | `employers.user_id` is both PK and FK to `users` |
| Company – Employer | 1 : N | `employers.company_id` → `companies` |
| Company – Job | 1 : N | `jobs.company_id` → `companies` |
| Employer – Job (who posted it) | 1 : N | `jobs.posted_by` → `employers` |
| Category – Job | 1 : N | `jobs.category_id` → `categories` |
| Job – Skill | M : N | junction table `job_skills` |
| Job seeker – Skill | M : N | junction table `seeker_skills` |
| Job seeker – Resume | 1 : N | `resumes.seeker_id` → `job_seekers` |
| Job seeker – Job (applying) | M : N | junction table `applications` (with extra columns: status, resume, cover letter) |
| Application – Status history | 1 : N | `application_status_history.application_id` |
| Application – Interview | 1 : N | `interviews.application_id` |
| Status – Status (allowed moves) | M : N | `status_transitions(from_status, to_status)` |

---

## Database design

### Tables

| Table | Stores |
|-------|--------|
| `users` | Login data for everyone: email, password hash, role (`job_seeker` or `employer`) |
| `job_seekers` | Profile of a job seeker |
| `companies` | Company information |
| `employers` | Recruiter accounts and which company they work for |
| `categories` | Job categories (Software Development, Design …) |
| `skills` | List of skills (React, SQL, Figma …) |
| `seeker_skills` | Which skills each job seeker has |
| `jobs` | Job postings |
| `job_skills` | Which skills each job requires |
| `resumes` | Uploaded PDF resumes; the file itself is in a `BYTEA` column |
| `application_statuses` | The 7 possible statuses and their labels |
| `status_transitions` | Which status may follow which, e.g. `under_review → interview` |
| `applications` | Who applied to which job, with which resume, and the current status |
| `application_status_history` | Every status change: from, to, who, when, note |
| `interviews` | Interviews for an application: time, mode, place, result, rating |

### Normalization

- **1NF (First Normal Form):** every column holds a single value. A job seeker's skills are **not** stored as a text list like `"React, SQL"`. Each skill is its own row in `seeker_skills`.
- **2NF (Second Normal Form):** in tables with a two-column key (`seeker_skills`, `job_skills`, `status_transitions`) there are no extra columns that depend on only one part of the key.
- **3NF (Third Normal Form):** no column depends on another non-key column. The company name is stored only in `companies`, not repeated in every job, and the status label is stored only in `application_statuses`, not in every application.

### Why lookup tables for statuses

Statuses could have been plain text with a `CHECK`. Putting them in `application_statuses` and the allowed moves in `status_transitions` has two advantages. The database itself rejects an unknown status, because of the foreign key. And the rules for which status can follow which are **data**: they can be shown, queried and changed without touching the code.

---

## Business rules enforced by the database

| Rule | How |
|------|-----|
| A candidate cannot apply to the same vacancy twice | `CONSTRAINT uq_one_application_per_job UNIQUE (job_id, seeker_id)` |
| The resume attached to an application must belong to the applicant | Composite FK `(resume_id, seeker_id) → resumes(resume_id, seeker_id)` |
| An employer can post jobs only for their own company | Composite FK `(posted_by, company_id) → employers(user_id, company_id)` |
| The status history is never lost | `application_status_history`. The status update and the history row are inserted in **one transaction** |
| Only allowed status changes happen | A **trigger** (`trg_applications_status_transition`) checks every status update against `status_transitions`, so *Hired → Submitted* is refused even when someone runs an `UPDATE` directly in `psql`. The server checks it first too, for a friendly message |
| Salary range makes sense | `CHECK (salary_max >= salary_min)` and both ≥ 0 |
| Resumes are PDF and at most 5 MB | `CHECK (mime_type = 'application/pdf')`, `CHECK (size_bytes <= 5242880)`. The server also checks that the file really starts with `%PDF` |
| Interview rating is 1–5 | `CHECK (rating BETWEEN 1 AND 5)` |
| Emails are unique and lower-case | `UNIQUE (email)`, `CHECK (email = lower(email) …)` |
| Closed or expired jobs accept no applications | Checked inside the apply transaction, with `SELECT … FOR SHARE` on the job row |
| Two recruiters cannot change the same application at once | `SELECT … FOR UPDATE` locks the application row during a status change |

[`database/queries.sql`](database/queries.sql) shows every rule in action, including the **expected errors** when a rule is broken.

---

## Security

**SQL injection** happens when a hacker types SQL code into a form (for example `' OR '1'='1` as a password) and the program glues that text straight into its query, so the database runs the hacker's code. This project is protected against it:

| Protection | How it works here |
|------------|-------------------|
| **Parameterized queries** | Every query sends values separately from the SQL text, as `$1`, `$2` … (for example `WHERE email = $1`). PostgreSQL always treats them as **data, never as code**. Not a single query builds SQL by gluing user input into the text. Even the search filter only adds fixed pieces like `j.city ILIKE $3`; the value itself is still a parameter |
| **Input checks** | Ids must be whole numbers, emails must look like emails, statuses and types must be from a fixed list (`server/src/validate.js`). Bad input is refused before it reaches the database |
| **Database constraints** | Even if the code had a bug, `CHECK`, `UNIQUE`, `FOREIGN KEY` and the status trigger still stop invalid data |
| **Passwords** | Stored only as **bcrypt hashes** (one-way, with salt). Even someone who reads the database can't see the passwords |
| **Login tokens (JWT)** | After login the server signs a token with a secret key (`JWT_SECRET`). A fake or changed token is rejected. Tokens expire after 7 days |
| **Roles and ownership** | Every protected route checks the role (job seeker / employer) **and** ownership in SQL: an employer sees only applications to their own company's jobs, a job seeker only their own. Another company gets "not found" |
| **Brute-force protection** | After 10 wrong passwords from the same computer within 15 minutes, login is blocked for that window |
| **File upload** | Only PDF, max 5 MB, and the server checks that the file really starts with `%PDF`, not just its name |
| **Security headers** | `helmet` adds headers such as Content-Security-Policy and X-Content-Type-Options, which make attacks like cross-site scripting harder |
| **Secrets outside the code** | The database address and `JWT_SECRET` are in `server/.env`, which is listed in `.gitignore` and never uploaded to GitHub |

The automatic test tries real attacks and checks that they fail: `' OR '1'='1' --` as a login, `'; DROP TABLE users; --` in the search box, an id like `1 OR 1=1`, and a fake token.

---

## Backups

| Command | What it does |
|---------|--------------|
| `npm run db:backup` | Makes a full backup now with `pg_dump`, e.g. `backups/job_portal_2026-12-25_14-30-00.dump`, checks that it can be read, and deletes backups older than 7 days |
| `npm run db:schedule-backup` | Turns on an **automatic backup every day at 02:00** (with `cron`). The log goes to `backups/backup.log`. Turn it off with `npm run db:schedule-backup -- off`, and check it with `crontab -l` |
| `npm run db:restore` | Restores the newest backup with `pg_restore`, in one transaction. To restore a chosen file: `npm run db:restore -- backups/FILE.dump` |

So the answer to *"how often does the system make a backup?"* is: **automatically once a day at 02:00, keeping the last 7 days**, plus a manual backup any time, for example right before a big change or the defense.

- The backup is in PostgreSQL's **custom format** (`-Fc`): compressed, and it can restore everything or a single table. It includes the tables, data, constraints, indexes, the trigger, and the uploaded resumes, because they are stored in the database.
- Between backups, PostgreSQL itself protects committed data with its **write-ahead log (WAL)**. After a crash or power cut, every committed transaction is still there. This is the *Durability* in ACID.
- The `backups/` folder is in `.gitignore`, because backups contain personal data and password hashes and must not go to GitHub.

---

## Course labs used in this project

Every lab of the course is used somewhere in the project. The labs are in my repository [psql-practice](https://github.com/Nurofarid/psql-practice).

| Lab | Topic | Where it is used in the Job Portal |
|-----|-------|------------------------------------|
| 03 | Basic psql commands | Working with `job_portal` in `psql`; `\dt`, `\d applications` during the defense |
| 04 | First SQL query | `SELECT … WHERE … ORDER BY … LIMIT` in the job search |
| 05 | Databases | `createdb job_portal` (`npm run db:create`) |
| 06 | Tables, data types, constraints | `schema.sql`: `VARCHAR`, `NUMERIC`, `DATE`, `TIMESTAMPTZ`, `BYTEA`, `BOOLEAN`; `NOT NULL`, `CHECK`, `DEFAULT`, `UNIQUE` |
| 07 | Primary keys | `SERIAL` primary keys in every table; composite keys in `seeker_skills`, `job_skills`, `status_transitions`; PK = FK in `job_seekers`, `employers` |
| 08 | Foreign keys and relationships | 22 foreign keys, `ON DELETE CASCADE`; 1:1, 1:N, M:N with junction tables; composite FKs |
| 09 | Database design basics | ER diagrams, normalization to 3NF, lookup tables |
| 10 | Viewing database structure | `\d`, `information_schema` / `pg_constraint` to show tables and keys at the defense |
| 11 | Basic data operations | `INSERT`, `UPDATE`, `DELETE` in every API route; `seed.sql` |
| 12 | Querying data | `ILIKE` search, filters, `IN`, `EXISTS`, `CASE`, `COALESCE` |
| 13 | Aggregate functions | Reports: `COUNT`, `AVG`, `MAX`, `COUNT … FILTER`, `STRING_AGG`, `GROUP BY`, `HAVING` |
| 14 | Joining tables | `INNER JOIN` in lists and details, `LEFT JOIN` in reports (to keep zero counts) |
| 15 | Advanced querying | Subqueries (scalar, `EXISTS`, in `FROM`), CTE with `RANK() OVER` (`queries.sql` 13a) |
| 16 | Transactions and ACID | `withTransaction()` (`BEGIN` / `COMMIT` / `ROLLBACK`), `SELECT … FOR UPDATE` / `FOR SHARE` |
| 17 | Data import/export and backup | `pg_dump` / `pg_restore` backup scripts, daily automatic backup, old backups deleted |

---

## Oracle University training

As part of the course, I completed the required **19 hours** of Oracle database training on Oracle University MyLearn: **12 courses**.

![Oracle MyLearn dashboard: 19 hours, 12 courses](docs/oracle/01_dashboard.png)

Completed at 100% (selection):
- Oracle Database Explorer (learning path)
- Introduction to Oracle Database
- Accessing an Oracle Database
- Creating an Oracle Database by Using DBCA
- Starting Up and Shutting Down a Database Instance
- Introduction to SQL
- RDBMS Concepts
- Human Resources (HR) Schema
- Writing SQL Statements
- Arithmetic Expressions in SQL Statements

The full progress history:

![Progress and history, part 1](docs/oracle/02_progress.png)
![Progress and history, part 2](docs/oracle/03_progress.png)
![Progress and history, part 3](docs/oracle/04_progress.png)

---

## Project structure

```
job-portal/
├── README.md
├── package.json            shortcuts: npm run setup / db:reset / db:backup / build / start / test
├── database/
│   ├── schema.sql          tables, keys, constraints, trigger, indexes, reference data
│   ├── seed.sql            sample companies, jobs, candidates, applications
│   └── queries.sql         the key SQL: JOINs, GROUP BY, subqueries, CTE, transactions, expected errors
├── scripts/
│   ├── backup.sh           pg_dump backup (npm run db:backup)
│   ├── restore.sh          pg_restore (npm run db:restore)
│   └── schedule-backup.sh  daily automatic backup with cron
├── docs/
│   ├── er-diagram.png/.svg/.mmd      full ER diagram
│   ├── er-conceptual.png/.mmd        entities and relationships only
│   ├── defense-guide.md              step-by-step demo script for the defense
│   ├── oracle/                       Oracle University training screenshots
│   └── screenshots/
├── server/                 Node.js + Express API
│   ├── .env.example
│   ├── src/
│   │   ├── index.js        starts the server (and serves the built website)
│   │   ├── db.js           PostgreSQL connection + withTransaction() helper
│   │   ├── errors.js       turns database errors into clear messages
│   │   ├── validate.js     input checks
│   │   ├── middleware/auth.js       login (JWT) and role checks
│   │   └── routes/         auth, meta, seekers (profile, resumes), jobs, applications (+ interviews), reports
│   └── test/flow.test.js   automatic test of the whole defense scenario
└── client/                 React + Vite website
    └── src/
        ├── api.js, auth.jsx, format.js
        ├── components/     Layout, badges, timeline …
        └── pages/          Home, Jobs, JobDetail, Login, Register, Seeker*, Employer*, Applicants, Reports …
```

---

## How to run it

These steps are for macOS with Homebrew.

### 1. Install the tools (once)

```bash
brew install postgresql@18 node
brew services start postgresql@18
```

You need **Node.js 20 or newer** (`node -v`) and **PostgreSQL 14 or newer** (`psql --version`).

### 2. Install the project's packages

```bash
cd ~/job-portal
npm run setup
```

### 3. Create the database and load the tables and sample data

```bash
npm run db:create      # creates the database "job_portal" (only the first time)
npm run db:reset       # creates all tables and loads the sample data
```

`npm run db:reset` can be run again at any time to start fresh.

### 4. Settings

```bash
cp server/.env.example server/.env
```

The defaults work with Homebrew PostgreSQL. If your database needs a user name and password, change `DATABASE_URL` in `server/.env`, for example `postgresql://user:password@localhost:5432/job_portal`.

### 5. Start the application

```bash
npm run build          # builds the website (needed after every change in client/)
npm start              # starts the server
```

Open **http://localhost:4000** in the browser.

**While developing**, use two Terminal windows instead: `npm run dev:server` in one and `npm run dev:client` in the other, then open http://localhost:5173. The page reloads by itself after every change.

---

## Sample accounts

Every sample account uses the password **`password123`**.

| Role | Email | Company / profile |
|------|-------|-------------------|
| Employer | `hr@alatoo-software.kg` | Ala-Too Software (HR Manager) |
| Employer | `cto@alatoo-software.kg` | Ala-Too Software (CTO). Same company, second recruiter |
| Employer | `talent@silkroad-analytics.kg` | Silk Road Analytics |
| Employer | `jobs@pamir-design.kg` | Pamir Design Studio |
| Job seeker | `aibek@mail.kg` | Frontend developer, application at the *Interview* stage |
| Job seeker | `ainura@mail.kg` | Data analyst, one *Offered* and one *Rejected* application |
| Job seeker | `bakyt@mail.kg` | Backend engineer |
| Job seeker | `meerim@mail.kg` | UI/UX designer, *Hired* |
| Job seeker | `timur@mail.kg` | Graduate, one *Withdrawn* application |

During the defense, you create **new** accounts, jobs and applications live. The sample data only makes search and reports interesting from the start.

---

## API endpoints

All endpoints start with `/api`. 🔒 means you must be logged in; the role is shown when only one role may use the endpoint.

| Method | Endpoint | Who | What it does |
|--------|----------|-----|--------------|
| POST | `/auth/register/seeker` | anyone | Create a job seeker account (transaction: user + profile) |
| POST | `/auth/register/company` | anyone | Create a company and its recruiter (transaction: user + company + employer) |
| POST | `/auth/login` | anyone | Log in, returns a token |
| GET | `/auth/me` | 🔒 | Who is logged in |
| GET | `/meta` | anyone | Categories, skills, statuses, cities, allowed status moves |
| GET | `/stats` | anyone | Numbers for the home page |
| GET | `/jobs` | anyone | Search open jobs: `q, city, category_id, employment_type, work_mode, salary_min, skill_id, company_id, sort` |
| GET | `/jobs/:id` | anyone | Job details (plus "my application" for a logged-in seeker) |
| POST | `/jobs` | 🔒 employer | Post a job with skills (transaction) |
| PATCH | `/jobs/:id/status` | 🔒 employer | Open or close a job |
| GET | `/employer/jobs` | 🔒 employer | My company's jobs with application counts |
| GET | `/employer/jobs/:id/applications` | 🔒 employer | Candidates for a job |
| GET / PUT | `/seekers/me` | 🔒 seeker | Read or update my profile and skills (transaction) |
| GET / POST | `/resumes` | 🔒 seeker | List or upload resumes (PDF, form field `file`) |
| DELETE | `/resumes/:id` | 🔒 seeker | Delete a resume that is not used in an application |
| GET | `/resumes/:id/file` | 🔒 | Download a PDF (the owner, or an employer the candidate applied to) |
| POST | `/jobs/:id/apply` | 🔒 seeker | Apply (transaction: application + history) |
| GET | `/applications/mine` | 🔒 seeker | My applications |
| GET | `/applications/:id` | 🔒 | Details, history, interviews, allowed next statuses |
| PATCH | `/applications/:id/status` | 🔒 | Change status (transaction: update + history). Seekers may only withdraw |
| GET | `/applications/:id/history` | 🔒 | Status history |
| POST | `/applications/:id/interviews` | 🔒 employer | Schedule an interview (transaction: may move status to *Interview*) |
| PATCH | `/interviews/:id` | 🔒 employer | Record the result, feedback and rating |
| GET | `/interviews` | 🔒 | My interviews (employer: my company's) |
| GET | `/reports/summary`, `/reports/jobs`, `/reports/status`, `/reports/skills` | 🔒 employer | Job posting and response reports |

---

## Testing

`server/test/flow.test.js` runs the whole defense scenario automatically against the real database: **25 checks**. They include the rules that must **fail**, such as a duplicate application, someone else's resume, a not-allowed status change, a wrong salary range, another company trying to read a candidate, a non-PDF file, SQL injection attempts and a fake login token.

```bash
npm run db:reset       # the test uses the sample data
npm start              # in one Terminal window
npm test               # in a second Terminal window
```

Expected result: `All 25 checks passed.`

To see the SQL directly in `psql`, including the expected errors:

```bash
npm run db:queries
npm run db:reset       # afterwards, to undo the test changes
```

---

## Screenshots

| | |
|---|---|
| **Job search with filters** ![](docs/screenshots/02_job_search.png) | **Job details and applying** ![](docs/screenshots/03_job_details.png) |
| **Job seeker: my applications** ![](docs/screenshots/04_my_applications.png) | **Status history and interviews** ![](docs/screenshots/05_application_history.png) |
| **Employer: our jobs** ![](docs/screenshots/06_employer_jobs.png) | **Candidates for a job** ![](docs/screenshots/07_candidates.png) |
| **Reviewing a candidate** ![](docs/screenshots/08_review_candidate.png) | **Reports** ![](docs/screenshots/09_reports.png) |
