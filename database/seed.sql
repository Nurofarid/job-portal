-- =====================================================================
-- Sample data for searching and reports.
-- During the defense, NEW companies, seekers, jobs and applications are
-- created live through the website; this data only makes search and
-- reports interesting from the start.
-- Every sample account's password is: password123
-- =====================================================================
SET client_min_messages = warning;

-- Users: 4 employer accounts, 5 job seeker accounts
INSERT INTO users (user_id, email, password_hash, role, created_at) VALUES
    (1, 'hr@alatoo-software.kg',       '$2a$10$z3EWGBRNZGC6ut/a1w2R2eClo8EZ0xgUdjw//edosy91jCdaceSai', 'employer',   now() - interval '60 days'),
    (2, 'talent@silkroad-analytics.kg', '$2a$10$z3EWGBRNZGC6ut/a1w2R2eClo8EZ0xgUdjw//edosy91jCdaceSai', 'employer',  now() - interval '58 days'),
    (3, 'jobs@pamir-design.kg',        '$2a$10$z3EWGBRNZGC6ut/a1w2R2eClo8EZ0xgUdjw//edosy91jCdaceSai', 'employer',   now() - interval '55 days'),
    (4, 'cto@alatoo-software.kg',      '$2a$10$z3EWGBRNZGC6ut/a1w2R2eClo8EZ0xgUdjw//edosy91jCdaceSai', 'employer',   now() - interval '50 days'),
    (5, 'aibek@mail.kg',               '$2a$10$z3EWGBRNZGC6ut/a1w2R2eClo8EZ0xgUdjw//edosy91jCdaceSai', 'job_seeker', now() - interval '45 days'),
    (6, 'ainura@mail.kg',              '$2a$10$z3EWGBRNZGC6ut/a1w2R2eClo8EZ0xgUdjw//edosy91jCdaceSai', 'job_seeker', now() - interval '44 days'),
    (7, 'bakyt@mail.kg',               '$2a$10$z3EWGBRNZGC6ut/a1w2R2eClo8EZ0xgUdjw//edosy91jCdaceSai', 'job_seeker', now() - interval '43 days'),
    (8, 'meerim@mail.kg',              '$2a$10$z3EWGBRNZGC6ut/a1w2R2eClo8EZ0xgUdjw//edosy91jCdaceSai', 'job_seeker', now() - interval '42 days'),
    (9, 'timur@mail.kg',               '$2a$10$z3EWGBRNZGC6ut/a1w2R2eClo8EZ0xgUdjw//edosy91jCdaceSai', 'job_seeker', now() - interval '41 days');

INSERT INTO companies (company_id, name, industry, city, website, description, created_at) VALUES
    (1, 'Ala-Too Software',    'Software',  'Bishkek', 'https://alatoo-software.kg',
        'Builds web and mobile products for banks and retail in Central Asia.', now() - interval '60 days'),
    (2, 'Silk Road Analytics', 'Data',      'Bishkek', 'https://silkroad-analytics.kg',
        'Business intelligence and data consulting for regional companies.',    now() - interval '58 days'),
    (3, 'Pamir Design Studio', 'Design',    'Osh',     'https://pamir-design.kg',
        'Product and brand design studio working with startups.',               now() - interval '55 days');

-- Ala-Too Software has two recruiters (one company, many employers)
INSERT INTO employers (user_id, company_id, full_name, position) VALUES
    (1, 1, 'Aizada Usenova',    'HR Manager'),
    (2, 2, 'Bekzat Omurov',     'Talent Acquisition Lead'),
    (3, 3, 'Dilnoza Rahimova',  'Studio Manager'),
    (4, 1, 'Ruslan Toktogulov', 'CTO');

INSERT INTO job_seekers (user_id, first_name, last_name, phone, city, headline, about, education, experience_years) VALUES
    (5, 'Aibek',  'Sharshenov',    '+996 555 111 222', 'Bishkek', 'Frontend Developer',
        'I build responsive web interfaces with React.', 'AUCA, B.S. Software Engineering', 2),
    (6, 'Ainura', 'Toktomamatova', '+996 700 333 444', 'Bishkek', 'Data Analyst',
        'I turn sales data into dashboards that managers actually use.', 'KNU, Applied Mathematics', 3),
    (7, 'Bakyt',  'Mamatov',       '+996 777 555 666', 'Bishkek', 'Backend Engineer',
        'APIs, databases and deployment.', 'KSTU, Computer Engineering', 5),
    (8, 'Meerim', 'Bekova',        '+996 550 777 888', 'Osh',     'UI/UX Designer',
        'Designing simple products for real people.', 'Osh State University, Design', 1),
    (9, 'Timur',  'Asanov',        '+996 505 999 000', 'Bishkek', 'Computer Science Graduate',
        'Recent graduate looking for my first role in IT.', 'AUCA, B.S. Computer Science', 0);

-- skill ids: 1 JavaScript, 2 TypeScript, 3 React, 4 Node.js, 5 Python, 6 SQL, 7 PostgreSQL,
-- 8 Java, 9 C#, 10 Docker, 11 Git, 12 Figma, 13 Excel, 14 Power BI, 15 English,
-- 16 Russian, 17 Communication, 18 SEO
INSERT INTO seeker_skills (seeker_id, skill_id) VALUES
    (5, 1), (5, 2), (5, 3), (5, 11), (5, 15),
    (6, 6), (6, 13), (6, 14), (6, 5), (6, 16),
    (7, 4), (7, 6), (7, 7), (7, 10), (7, 11),
    (8, 12), (8, 17), (8, 15),
    (9, 8), (9, 11), (9, 15);

-- category ids: 1 Software Development, 2 Data & Analytics, 3 Design, 4 Marketing,
-- 5 Finance & Accounting, 6 Sales, 7 Education, 8 Customer Support
INSERT INTO jobs (job_id, company_id, posted_by, category_id, title, description, city,
                  employment_type, work_mode, salary_min, salary_max, experience_required,
                  status, deadline, created_at) VALUES
    (1, 1, 1, 1, 'Junior React Developer',
        'Build new screens for our banking web app together with senior developers.',
        'Bishkek', 'full_time',  'hybrid', 700,  1000, 0, 'open',   CURRENT_DATE + 30, now() - interval '30 days'),
    (2, 1, 4, 1, 'Senior Node.js Engineer',
        'Design and run the APIs behind our payment products.',
        'Bishkek', 'full_time',  'remote', 2000, 3000, 4, 'open',   CURRENT_DATE + 45, now() - interval '28 days'),
    (3, 1, 1, 1, 'QA Intern',
        'Three-month paid internship testing web and mobile apps.',
        'Bishkek', 'internship', 'onsite', 200,  300,  0, 'open',   CURRENT_DATE + 20, now() - interval '26 days'),
    (4, 2, 2, 2, 'Data Analyst',
        'Prepare weekly reports and Power BI dashboards for retail clients.',
        'Bishkek', 'full_time',  'onsite', 900,  1300, 2, 'open',   CURRENT_DATE + 25, now() - interval '25 days'),
    (5, 2, 2, 2, 'BI Developer',
        'Six-month contract: build a data warehouse in PostgreSQL.',
        'Bishkek', 'contract',   'remote', 1500, 2000, 3, 'open',   CURRENT_DATE + 40, now() - interval '22 days'),
    (6, 2, 2, 4, 'Marketing Analyst',
        'Track campaign results and improve SEO for client websites.',
        'Osh',     'part_time',  'hybrid', 500,  700,  1, 'open',   CURRENT_DATE + 35, now() - interval '20 days'),
    (7, 3, 3, 3, 'UI/UX Designer',
        'Design mobile and web interfaces from research to final mockups.',
        'Osh',     'full_time',  'hybrid', 800,  1200, 1, 'open',   CURRENT_DATE + 15, now() - interval '35 days'),
    (8, 3, 3, 3, 'Graphic Design Intern',
        'Help with brand identities and social media visuals.',
        'Osh',     'internship', 'onsite', NULL, NULL, 0, 'open',   CURRENT_DATE + 50, now() - interval '10 days'),
    (9, 3, 3, 8, 'Customer Support Specialist',
        'Answer client questions in English and Russian.',
        'Osh',     'part_time',  'remote', 400,  500,  0, 'closed', CURRENT_DATE - 5,  now() - interval '40 days');

INSERT INTO job_skills (job_id, skill_id) VALUES
    (1, 3), (1, 1), (1, 11),
    (2, 4), (2, 7), (2, 10), (2, 2),
    (3, 11), (3, 15),
    (4, 6), (4, 14), (4, 13),
    (5, 6), (5, 7), (5, 5),
    (6, 18), (6, 13),
    (7, 12), (7, 17),
    (8, 12),
    (9, 15), (9, 16), (9, 17);

INSERT INTO resumes (resume_id, seeker_id, title, original_name, mime_type, size_bytes, file_data, uploaded_at) VALUES
    (1, 5, 'Frontend Developer CV', 'aibek_sharshenov_cv.pdf', 'application/pdf', 678, decode('JVBERi0xLjQKMSAwIG9iago8PCAvVHlwZSAvQ2F0YWxvZyAvUGFnZXMgMiAwIFIgPj4KZW5kb2JqCjIgMCBvYmoKPDwgL1R5cGUgL1BhZ2VzIC9LaWRzIFszIDAgUl0gL0NvdW50IDEgPj4KZW5kb2JqCjMgMCBvYmoKPDwgL1R5cGUgL1BhZ2UgL1BhcmVudCAyIDAgUiAvTWVkaWFCb3ggWzAgMCA2MTIgNzkyXSAvUmVzb3VyY2VzIDw8IC9Gb250IDw8IC9GMSA0IDAgUiA+PiA+PiAvQ29udGVudHMgNSAwIFIgPj4KZW5kb2JqCjQgMCBvYmoKPDwgL1R5cGUgL0ZvbnQgL1N1YnR5cGUgL1R5cGUxIC9CYXNlRm9udCAvSGVsdmV0aWNhID4+CmVuZG9iago1IDAgb2JqCjw8IC9MZW5ndGggMTMzID4+CnN0cmVhbQpCVCAvRjEgMTQgVGYgNzIgNzYwIFRkIDE4IFRMIChBaWJlayBTaGFyc2hlbm92KSAnIChGcm9udGVuZCBEZXZlbG9wZXIpICcgKFJlYWN0LCBKYXZhU2NyaXB0LCBHaXQpICcgKEFVQ0EsIFNvZnR3YXJlIEVuZ2luZWVyaW5nKSAnIEVUCmVuZHN0cmVhbQplbmRvYmoKeHJlZgowIDYKMDAwMDAwMDAwMCA2NTUzNSBmIAowMDAwMDAwMDA5IDAwMDAwIG4gCjAwMDAwMDAwNTggMDAwMDAgbiAKMDAwMDAwMDExNSAwMDAwMCBuIAowMDAwMDAwMjQxIDAwMDAwIG4gCjAwMDAwMDAzMTEgMDAwMDAgbiAKdHJhaWxlcgo8PCAvU2l6ZSA2IC9Sb290IDEgMCBSID4+CnN0YXJ0eHJlZgo0OTUKJSVFT0YK', 'base64'), now() - interval '39 days'),
    (2, 5, 'General CV', 'aibek_general.pdf', 'application/pdf', 641, decode('JVBERi0xLjQKMSAwIG9iago8PCAvVHlwZSAvQ2F0YWxvZyAvUGFnZXMgMiAwIFIgPj4KZW5kb2JqCjIgMCBvYmoKPDwgL1R5cGUgL1BhZ2VzIC9LaWRzIFszIDAgUl0gL0NvdW50IDEgPj4KZW5kb2JqCjMgMCBvYmoKPDwgL1R5cGUgL1BhZ2UgL1BhcmVudCAyIDAgUiAvTWVkaWFCb3ggWzAgMCA2MTIgNzkyXSAvUmVzb3VyY2VzIDw8IC9Gb250IDw8IC9GMSA0IDAgUiA+PiA+PiAvQ29udGVudHMgNSAwIFIgPj4KZW5kb2JqCjQgMCBvYmoKPDwgL1R5cGUgL0ZvbnQgL1N1YnR5cGUgL1R5cGUxIC9CYXNlRm9udCAvSGVsdmV0aWNhID4+CmVuZG9iago1IDAgb2JqCjw8IC9MZW5ndGggOTcgPj4Kc3RyZWFtCkJUIC9GMSAxNCBUZiA3MiA3NjAgVGQgMTggVEwgKEFpYmVrIFNoYXJzaGVub3YpICcgKFNvZnR3YXJlIEVuZ2luZWVyaW5nIHN0dWRlbnQpICcgKEJpc2hrZWspICcgRVQKZW5kc3RyZWFtCmVuZG9iagp4cmVmCjAgNgowMDAwMDAwMDAwIDY1NTM1IGYgCjAwMDAwMDAwMDkgMDAwMDAgbiAKMDAwMDAwMDA1OCAwMDAwMCBuIAowMDAwMDAwMTE1IDAwMDAwIG4gCjAwMDAwMDAyNDEgMDAwMDAgbiAKMDAwMDAwMDMxMSAwMDAwMCBuIAp0cmFpbGVyCjw8IC9TaXplIDYgL1Jvb3QgMSAwIFIgPj4Kc3RhcnR4cmVmCjQ1OAolJUVPRgo=', 'base64'), now() - interval '38 days'),
    (3, 6, 'Data Analyst CV', 'ainura_cv.pdf', 'application/pdf', 642, decode('JVBERi0xLjQKMSAwIG9iago8PCAvVHlwZSAvQ2F0YWxvZyAvUGFnZXMgMiAwIFIgPj4KZW5kb2JqCjIgMCBvYmoKPDwgL1R5cGUgL1BhZ2VzIC9LaWRzIFszIDAgUl0gL0NvdW50IDEgPj4KZW5kb2JqCjMgMCBvYmoKPDwgL1R5cGUgL1BhZ2UgL1BhcmVudCAyIDAgUiAvTWVkaWFCb3ggWzAgMCA2MTIgNzkyXSAvUmVzb3VyY2VzIDw8IC9Gb250IDw8IC9GMSA0IDAgUiA+PiA+PiAvQ29udGVudHMgNSAwIFIgPj4KZW5kb2JqCjQgMCBvYmoKPDwgL1R5cGUgL0ZvbnQgL1N1YnR5cGUgL1R5cGUxIC9CYXNlRm9udCAvSGVsdmV0aWNhID4+CmVuZG9iago1IDAgb2JqCjw8IC9MZW5ndGggOTggPj4Kc3RyZWFtCkJUIC9GMSAxNCBUZiA3MiA3NjAgVGQgMTggVEwgKEFpbnVyYSBUb2t0b21hbWF0b3ZhKSAnIChEYXRhIEFuYWx5c3QpICcgKFNRTCwgUG93ZXIgQkksIEV4Y2VsKSAnIEVUCmVuZHN0cmVhbQplbmRvYmoKeHJlZgowIDYKMDAwMDAwMDAwMCA2NTUzNSBmIAowMDAwMDAwMDA5IDAwMDAwIG4gCjAwMDAwMDAwNTggMDAwMDAgbiAKMDAwMDAwMDExNSAwMDAwMCBuIAowMDAwMDAwMjQxIDAwMDAwIG4gCjAwMDAwMDAzMTEgMDAwMDAgbiAKdHJhaWxlcgo8PCAvU2l6ZSA2IC9Sb290IDEgMCBSID4+CnN0YXJ0eHJlZgo0NTkKJSVFT0YK', 'base64'), now() - interval '37 days'),
    (4, 7, 'Backend Engineer CV', 'bakyt_mamatov_cv.pdf', 'application/pdf', 647, decode('JVBERi0xLjQKMSAwIG9iago8PCAvVHlwZSAvQ2F0YWxvZyAvUGFnZXMgMiAwIFIgPj4KZW5kb2JqCjIgMCBvYmoKPDwgL1R5cGUgL1BhZ2VzIC9LaWRzIFszIDAgUl0gL0NvdW50IDEgPj4KZW5kb2JqCjMgMCBvYmoKPDwgL1R5cGUgL1BhZ2UgL1BhcmVudCAyIDAgUiAvTWVkaWFCb3ggWzAgMCA2MTIgNzkyXSAvUmVzb3VyY2VzIDw8IC9Gb250IDw8IC9GMSA0IDAgUiA+PiA+PiAvQ29udGVudHMgNSAwIFIgPj4KZW5kb2JqCjQgMCBvYmoKPDwgL1R5cGUgL0ZvbnQgL1N1YnR5cGUgL1R5cGUxIC9CYXNlRm9udCAvSGVsdmV0aWNhID4+CmVuZG9iago1IDAgb2JqCjw8IC9MZW5ndGggMTAyID4+CnN0cmVhbQpCVCAvRjEgMTQgVGYgNzIgNzYwIFRkIDE4IFRMIChCYWt5dCBNYW1hdG92KSAnIChCYWNrZW5kIEVuZ2luZWVyKSAnIChOb2RlLmpzLCBQb3N0Z3JlU1FMLCBEb2NrZXIpICcgRVQKZW5kc3RyZWFtCmVuZG9iagp4cmVmCjAgNgowMDAwMDAwMDAwIDY1NTM1IGYgCjAwMDAwMDAwMDkgMDAwMDAgbiAKMDAwMDAwMDA1OCAwMDAwMCBuIAowMDAwMDAwMTE1IDAwMDAwIG4gCjAwMDAwMDAyNDEgMDAwMDAgbiAKMDAwMDAwMDMxMSAwMDAwMCBuIAp0cmFpbGVyCjw8IC9TaXplIDYgL1Jvb3QgMSAwIFIgPj4Kc3RhcnR4cmVmCjQ2NAolJUVPRgo=', 'base64'), now() - interval '36 days'),
    (5, 8, 'Designer Portfolio CV', 'meerim_bekova_cv.pdf', 'application/pdf', 637, decode('JVBERi0xLjQKMSAwIG9iago8PCAvVHlwZSAvQ2F0YWxvZyAvUGFnZXMgMiAwIFIgPj4KZW5kb2JqCjIgMCBvYmoKPDwgL1R5cGUgL1BhZ2VzIC9LaWRzIFszIDAgUl0gL0NvdW50IDEgPj4KZW5kb2JqCjMgMCBvYmoKPDwgL1R5cGUgL1BhZ2UgL1BhcmVudCAyIDAgUiAvTWVkaWFCb3ggWzAgMCA2MTIgNzkyXSAvUmVzb3VyY2VzIDw8IC9Gb250IDw8IC9GMSA0IDAgUiA+PiA+PiAvQ29udGVudHMgNSAwIFIgPj4KZW5kb2JqCjQgMCBvYmoKPDwgL1R5cGUgL0ZvbnQgL1N1YnR5cGUgL1R5cGUxIC9CYXNlRm9udCAvSGVsdmV0aWNhID4+CmVuZG9iago1IDAgb2JqCjw8IC9MZW5ndGggOTMgPj4Kc3RyZWFtCkJUIC9GMSAxNCBUZiA3MiA3NjAgVGQgMTggVEwgKE1lZXJpbSBCZWtvdmEpICcgKFVJL1VYIERlc2lnbmVyKSAnIChGaWdtYSwgdXNlciByZXNlYXJjaCkgJyBFVAplbmRzdHJlYW0KZW5kb2JqCnhyZWYKMCA2CjAwMDAwMDAwMDAgNjU1MzUgZiAKMDAwMDAwMDAwOSAwMDAwMCBuIAowMDAwMDAwMDU4IDAwMDAwIG4gCjAwMDAwMDAxMTUgMDAwMDAgbiAKMDAwMDAwMDI0MSAwMDAwMCBuIAowMDAwMDAwMzExIDAwMDAwIG4gCnRyYWlsZXIKPDwgL1NpemUgNiAvUm9vdCAxIDAgUiA+PgpzdGFydHhyZWYKNDU0CiUlRU9GCg==', 'base64'), now() - interval '35 days'),
    (6, 9, 'Graduate CV', 'timur_asanov_cv.pdf', 'application/pdf', 646, decode('JVBERi0xLjQKMSAwIG9iago8PCAvVHlwZSAvQ2F0YWxvZyAvUGFnZXMgMiAwIFIgPj4KZW5kb2JqCjIgMCBvYmoKPDwgL1R5cGUgL1BhZ2VzIC9LaWRzIFszIDAgUl0gL0NvdW50IDEgPj4KZW5kb2JqCjMgMCBvYmoKPDwgL1R5cGUgL1BhZ2UgL1BhcmVudCAyIDAgUiAvTWVkaWFCb3ggWzAgMCA2MTIgNzkyXSAvUmVzb3VyY2VzIDw8IC9Gb250IDw8IC9GMSA0IDAgUiA+PiA+PiAvQ29udGVudHMgNSAwIFIgPj4KZW5kb2JqCjQgMCBvYmoKPDwgL1R5cGUgL0ZvbnQgL1N1YnR5cGUgL1R5cGUxIC9CYXNlRm9udCAvSGVsdmV0aWNhID4+CmVuZG9iago1IDAgb2JqCjw8IC9MZW5ndGggMTAxID4+CnN0cmVhbQpCVCAvRjEgMTQgVGYgNzIgNzYwIFRkIDE4IFRMIChUaW11ciBBc2Fub3YpICcgKENvbXB1dGVyIFNjaWVuY2UgZ3JhZHVhdGUpICcgKEphdmEsIEdpdCwgRW5nbGlzaCkgJyBFVAplbmRzdHJlYW0KZW5kb2JqCnhyZWYKMCA2CjAwMDAwMDAwMDAgNjU1MzUgZiAKMDAwMDAwMDAwOSAwMDAwMCBuIAowMDAwMDAwMDU4IDAwMDAwIG4gCjAwMDAwMDAxMTUgMDAwMDAgbiAKMDAwMDAwMDI0MSAwMDAwMCBuIAowMDAwMDAwMzExIDAwMDAwIG4gCnRyYWlsZXIKPDwgL1NpemUgNiAvUm9vdCAxIDAgUiA+PgpzdGFydHhyZWYKNDYzCiUlRU9GCg==', 'base64'), now() - interval '34 days');

-- Applications with their current status. The history table below shows
-- every step each application went through.
INSERT INTO applications (application_id, job_id, seeker_id, resume_id, cover_letter, status, applied_at, updated_at) VALUES
    (1, 1, 5, 1, 'I have built two React projects and would love to grow with your team.', 'interview',    now() - interval '20 days', now() - interval '12 days'),
    (2, 1, 9, 6, 'I am a fast learner and know JavaScript basics.',                     'submitted',    now() - interval '6 days',  now() - interval '6 days'),
    (3, 4, 6, 3, 'Three years of SQL and Power BI reporting.',                          'offered',      now() - interval '18 days', now() - interval '3 days'),
    (4, 5, 6, 3, NULL,                                                                   'rejected',     now() - interval '15 days', now() - interval '9 days'),
    (5, 2, 7, 4, 'Five years of Node.js and PostgreSQL in production.',                 'under_review', now() - interval '14 days', now() - interval '10 days'),
    (6, 7, 8, 5, 'Please see my portfolio in the attached CV.',                         'hired',        now() - interval '30 days', now() - interval '5 days'),
    (7, 3, 9, 6, NULL,                                                                   'withdrawn',    now() - interval '12 days', now() - interval '8 days'),
    (8, 4, 7, 4, 'I also enjoy data work and reporting.',                               'submitted',    now() - interval '4 days',  now() - interval '4 days');

INSERT INTO application_status_history (application_id, old_status, new_status, changed_by, note, changed_at) VALUES
    (1, NULL,           'submitted',    5, 'Application submitted',               now() - interval '20 days'),
    (1, 'submitted',    'under_review', 1, 'CV looks good',                       now() - interval '17 days'),
    (1, 'under_review', 'interview',    1, 'Invited to a technical interview',    now() - interval '12 days'),
    (2, NULL,           'submitted',    9, 'Application submitted',               now() - interval '6 days'),
    (3, NULL,           'submitted',    6, 'Application submitted',               now() - interval '18 days'),
    (3, 'submitted',    'under_review', 2, NULL,                                  now() - interval '16 days'),
    (3, 'under_review', 'interview',    2, 'Strong Power BI portfolio',           now() - interval '12 days'),
    (3, 'interview',    'offered',      2, 'Offer sent: 1200 USD',                now() - interval '3 days'),
    (4, NULL,           'submitted',    6, 'Application submitted',               now() - interval '15 days'),
    (4, 'submitted',    'rejected',     2, 'Needs more data warehouse experience', now() - interval '9 days'),
    (5, NULL,           'submitted',    7, 'Application submitted',               now() - interval '14 days'),
    (5, 'submitted',    'under_review', 4, NULL,                                  now() - interval '10 days'),
    (6, NULL,           'submitted',    8, 'Application submitted',               now() - interval '30 days'),
    (6, 'submitted',    'under_review', 3, NULL,                                  now() - interval '27 days'),
    (6, 'under_review', 'interview',    3, NULL,                                  now() - interval '22 days'),
    (6, 'interview',    'offered',      3, 'Great portfolio review',              now() - interval '12 days'),
    (6, 'offered',      'hired',        3, 'Offer accepted',                      now() - interval '5 days'),
    (7, NULL,           'submitted',    9, 'Application submitted',               now() - interval '12 days'),
    (7, 'submitted',    'withdrawn',    9, 'Accepted another offer',              now() - interval '8 days'),
    (8, NULL,           'submitted',    7, 'Application submitted',               now() - interval '4 days');

INSERT INTO interviews (application_id, scheduled_at, duration_minutes, mode, location, interviewer_name, status, feedback, rating) VALUES
    (1, now() + interval '3 days',  60, 'online', 'https://meet.example.com/ala-too-react', 'Ruslan Toktogulov', 'scheduled', NULL, NULL),
    (3, now() - interval '10 days', 45, 'onsite', 'Silk Road Analytics office, Bishkek',    'Bekzat Omurov',     'completed', 'Excellent SQL skills, clear communication.', 5),
    (6, now() - interval '20 days', 60, 'online', 'https://meet.example.com/pamir-ux',      'Dilnoza Rahimova',  'completed', 'Strong portfolio, good research process.',   4);

-- Explicit ids were used above, so move every sequence past the highest id
-- (otherwise the next INSERT from the website would try id 1 again).
DO $$
BEGIN
    PERFORM setval(pg_get_serial_sequence('users', 'user_id'),               (SELECT max(user_id) FROM users));
    PERFORM setval(pg_get_serial_sequence('companies', 'company_id'),        (SELECT max(company_id) FROM companies));
    PERFORM setval(pg_get_serial_sequence('jobs', 'job_id'),                 (SELECT max(job_id) FROM jobs));
    PERFORM setval(pg_get_serial_sequence('resumes', 'resume_id'),           (SELECT max(resume_id) FROM resumes));
    PERFORM setval(pg_get_serial_sequence('applications', 'application_id'), (SELECT max(application_id) FROM applications));
END $$;

