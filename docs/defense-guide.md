# Defense guide: step-by-step demo

This is the full scenario the professor asked to see:

1. company and job seeker registration
2. job posting
3. job search
4. resume submission
5. employer review
6. candidate status change
7. job posting and response reports

After each step, a short `psql` query proves that the data really is in the database.

---

## Before the defense (5 minutes)

```bash
cd ~/job-portal
brew services start postgresql@18
npm run db:reset        # clean database with sample data
npm run db:backup       # fresh backup, so you can show one if asked
npm run build
npm start               # leave this Terminal window open
```

- Open **http://localhost:4000** in Chrome.
- Open a **private (incognito) window** too. Use the normal window for the **employer** and the private window for the **job seeker**, so both are logged in at the same time.
- Open a second Terminal window and connect to the database: `psql -d job_portal`
- Have a small PDF ready on the Desktop to upload as the resume.

---

## 1. Company registration

**Normal window** → **Sign up** → **I'm an employer**
- Email `hr@newtech.kg`, password `secret123`
- Company name `NewTech Solutions`, Industry `Software`, City `Bishkek`
- Full name: your name, Position `HR Manager` → **Create account**

> **What to say:** "One click creates three rows in one **transaction**: `users`, `companies` and `employers`. If one insert fails, none of them are saved."

```sql
SELECT u.user_id, u.email, u.role, c.name, e.full_name
FROM users u JOIN employers e ON e.user_id = u.user_id
JOIN companies c ON c.company_id = e.company_id
ORDER BY u.user_id DESC LIMIT 1;
```

## 2. Job seeker registration and profile

**Private window** → **Sign up** → **I'm a job seeker**
- Email `student@newtech.kg`, password `secret123`, first and last name, city → **Create account**
- On **Profile**: add a headline, years of experience and the skills **React**, **JavaScript** and **SQL** → **Save profile**

> **What to say:** "Skills are a many-to-many relationship, stored in the junction table `seeker_skills`. That keeps the design in **first normal form**: one value per cell."

```sql
SELECT s.first_name, s.last_name, STRING_AGG(sk.name, ', ') AS skills
FROM job_seekers s
JOIN seeker_skills ss ON ss.seeker_id = s.user_id
JOIN skills sk ON sk.skill_id = ss.skill_id
GROUP BY s.user_id ORDER BY s.user_id DESC LIMIT 1;
```

## 3. Job posting

**Employer window** → **Our jobs** → **+ Post a job**
- Title `Junior React Developer`, a short description, City `Bishkek`, Category `Software Development`
- Salary from `800` to `1200`, required skills **React** and **JavaScript** → **Publish job**

> **What to say:** "The job and its skills are saved in one transaction. A `CHECK` constraint makes sure the maximum salary is not smaller than the minimum, and a **composite foreign key** makes sure I can only post jobs for my own company."

*Optional:* try salary from `2000` to `1000` to show the error message.

## 4. Job search and filtering

**Private window** → **Find jobs**
- Keyword `react`, City `Bishkek`, Skill `React`, Minimum salary `1000` → **Apply filters**
- The new job appears in the list.

> **What to say:** "The server builds the `WHERE` clause from the filters with parameters (`$1`, `$2` …), which protects against SQL injection. The skill filter uses an `EXISTS` **subquery** on `job_skills`."

## 5. Resume upload and applying

- **Resumes** → choose the PDF → **Upload**
- **Find jobs** → open the job → choose the resume, write a cover letter → **Submit application**
- Open the job again: it now says *"You applied"* instead of showing the form. To prove that the **database itself** blocks a second application, run the SQL below.

> **What to say:** "Applying is a transaction: the `applications` row and the first `application_status_history` row are saved together. The rule *one application per vacancy* is the constraint `UNIQUE (job_id, seeker_id)`."

```sql
-- the PDF is stored in the database
SELECT resume_id, title, original_name, size_bytes FROM resumes ORDER BY resume_id DESC LIMIT 1;
-- try to apply twice → EXPECTED ERROR: uq_one_application_per_job
INSERT INTO applications (job_id, seeker_id, resume_id)
SELECT job_id, seeker_id, resume_id FROM applications ORDER BY application_id DESC LIMIT 1;
```

## 6. Employer review and status change

**Employer window** → **Our jobs** → **Candidates** (the counters update live)
- The candidate list shows the **skill match**, for example *2 / 2*. Click **Resume** to open the PDF, then **Review**.
- Note `CV looks good` → **Move to: Under review**
- **+ Schedule interview** → pick a date and time → **Schedule**. The status moves to **Interview** automatically.
- After the "interview": **Update result** → Completed, rating 5, feedback → **Save**
- **Move to: Offered** → **Move to: Hired**

> **What to say:** "Each status change is a transaction: it updates `applications.status` and inserts a row in `application_status_history`. The allowed moves are stored in `status_transitions`, and a **trigger** refuses any other move, like *Submitted → Hired*, even from `psql`. The row is locked with `SELECT … FOR UPDATE`, so two recruiters cannot change it at the same moment."

**Private window** → **My applications** → **Details**: the job seeker sees the same **status history timeline**.

```sql
SELECT h.changed_at, h.old_status, h.new_status, u.email AS changed_by, h.note
FROM application_status_history h JOIN users u ON u.user_id = h.changed_by
WHERE h.application_id = (SELECT MAX(application_id) FROM applications)
ORDER BY h.changed_at;

-- a not-allowed jump → EXPECTED ERROR from the trigger
UPDATE applications SET status = 'submitted' WHERE status = 'hired';
```

## 7. Reports

**Employer window** → **Reports**
- Headline numbers: jobs posted, applications, average per job, hired, average days to hire
- Applications by status
- Responses per job posting
- Skills we ask for

> **What to say:** "These reports use `GROUP BY` with aggregate functions: `COUNT`, `AVG`, `MAX`. `COUNT(...) FILTER (WHERE status = …)` counts each status in one pass, and `LEFT JOIN` keeps jobs and statuses that have zero applications."

To show a report for **all** companies, run query 5 in `database/queries.sql`:

```sql
SELECT c.name AS company, COUNT(DISTINCT j.job_id) AS jobs_posted,
       COUNT(a.application_id) AS applications,
       COUNT(a.application_id) FILTER (WHERE a.status = 'hired') AS hired
FROM companies c
LEFT JOIN jobs j ON j.company_id = c.company_id
LEFT JOIN applications a ON a.job_id = j.job_id
GROUP BY c.company_id, c.name ORDER BY applications DESC;
```

---

## Questions the professor may ask

**Why is the design in 3NF?**
Every non-key column depends only on its table's key. Company details are only in `companies`, status labels only in `application_statuses`, and skills are in junction tables instead of comma-separated text.

**How do you prevent a duplicate application?**
With `UNIQUE (job_id, seeker_id)` in `applications`. The database rejects it, so it can't happen even if someone bypasses the website.

**How is the status history kept?**
Every change inserts a row in `application_status_history` (old status, new status, who, when, note), in the same transaction as the update. If the insert fails, the update is rolled back too.

**What does the trigger do?**
Before any `UPDATE` of `applications.status`, the function `check_status_transition()` looks up the pair (old status, new status) in `status_transitions`. If the pair is not there, it raises an error and the update is cancelled.

**What is a composite foreign key and why do you use it?**
A foreign key made of two columns. `(resume_id, seeker_id) → resumes(resume_id, seeker_id)` means the attached resume must belong to the applicant. `(posted_by, company_id) → employers(user_id, company_id)` means a recruiter can only post for their own company.

**Where are the transactions?**
In `server/src/db.js` the `withTransaction()` helper runs `BEGIN`, then your queries, then `COMMIT`, or `ROLLBACK` on any error. It's used for registration, posting a job, updating a profile, applying, changing a status and scheduling an interview. The same transactions written in plain SQL are in `database/queries.sql` (queries 14, 16 and 17).

**Where are subqueries used?**
`EXISTS` in the skill filter and in the resume download check; `NOT EXISTS` for jobs with no applications; scalar subqueries in the reports (average days to hire, upcoming interviews); and a subquery in `FROM` for skill matching (query 10).

**Why store the PDF in the database?**
Everything lives in one place: one backup covers all the data, and the professor's requirement that every operation works with the real database is met. A `CHECK` limits the size to 5 MB.

**How are passwords stored?**
Only as **bcrypt hashes**, never as plain text. After login the server signs a JWT token that the browser sends with every request.

**How often does the system make a backup?**
Automatically **every day at 02:00**, with `pg_dump`, turned on with `npm run db:schedule-backup`. The last **7 days** are kept and older backups are deleted. A manual backup can be made any time with `npm run db:backup`, and `npm run db:restore` brings the data back in one transaction. Between backups, PostgreSQL's write-ahead log (WAL) keeps every committed transaction safe after a crash. That is the *D* (Durability) in ACID. *(Show it: run `npm run db:backup`, then `ls backups`.)*

**How is the system protected against SQL injection?**
Every query uses **parameters** (`$1`, `$2` …) instead of gluing the user's text into the SQL. PostgreSQL receives the SQL and the values separately, so input like `' OR '1'='1` is only ever treated as text, never run as code. The automatic test tries `' OR '1'='1' --` on the login form and `'; DROP TABLE users; --` in the search box, and both do nothing.

**How is it protected against hackers in general?**
- Passwords are stored as **bcrypt hashes**.
- Logins use signed **JWT tokens**; a fake token is rejected.
- Every request checks the **role** and **ownership**, so a company only sees its own candidates.
- After **10 wrong passwords** in 15 minutes, login is blocked.
- Uploads must be real PDFs under 5 MB.
- `helmet` adds **security headers**.
- Secrets live in `.env`, which is never put on GitHub.
- The database constraints and the trigger stop bad data even if the code had a bug.

**Which labs did you use?**
All of Labs 03–17 from my `psql-practice` repository. The README has a table that lists where each one is used. The main ones are: Lab 06–08 for the tables, keys and constraints; Lab 09 for the ER diagram and normalization; Lab 13 for the reports; Lab 14 for the JOINs; Lab 15 for the subqueries and the CTE; Lab 16 for the transactions; Lab 17 for the backups.
