-- =====================================================================
-- ECU Course Registration System — 2_seed.sql
-- Run this SECOND (after 1_schema.sql). Safe to re-run: it wipes and re-inserts demo data.
-- =====================================================================

delete from public.audit_log;
delete from public.enrollments;
delete from public.sections;
delete from public.courses;
delete from public.registration_periods;
delete from public.app_settings;
delete from public.profiles where email like '%@fake.ecu.edu.eg';

-- ---------- Semester & registration window ----------
insert into public.registration_periods (semester, registration_open, registration_close, drop_deadline)
values ('Spring 2027', '2027-01-01', '2027-01-15', '2027-02-05');

-- demo_today = the date the app pretends it is (staff can change it from the Periods page)
insert into public.app_settings (id, current_semester, demo_today)
values (1, 'Spring 2027', '2027-01-05');

-- ---------- Courses ----------
insert into public.courses (code, title, credit_hours, prerequisites, department, description) values
('CSC 1100', 'Computer Programming I',          3, '{}',                     'Computer Science',    'Introduction to programming in C++: variables, control statements, functions.'),
('CSC 1200', 'Computer Programming II',         3, '{"CSC 1100"}',           'Computer Science',    'Arrays, pointers, structures and an introduction to classes.'),
('CSC 2201', 'Data Structures',                 3, '{"CSC 1200"}',           'Computer Science',    'Lists, stacks, queues, trees, hashing and basic algorithm analysis.'),
('CSC 2301', 'Object-Oriented Programming',     3, '{"CSC 1200"}',           'Computer Science',    'Classes, inheritance, polymorphism and OO design.'),
('CSC 3401', 'Web Development',                 3, '{"CSC 2301"}',           'Computer Science',    'HTML, CSS, JavaScript and building client-server web applications.'),
('CSC 3501', 'Artificial Intelligence',         3, '{"CSC 2201","MTH 1201"}','Computer Science',    'Search, knowledge representation and an introduction to machine learning.'),
('INF 2101', 'Systems Analysis and Design',     3, '{}',                     'Information Systems', 'SDLC, feasibility, requirements, use cases and data flow diagrams.'),
('INF 2202', 'Database Systems',                3, '{"INF 2101"}',           'Information Systems', 'Relational model, ER diagrams, SQL and normalization.'),
('MTH 1101', 'Calculus I',                      3, '{}',                     'Mathematics',         'Limits, derivatives and integrals.'),
('MTH 1201', 'Discrete Mathematics',            3, '{}',                     'Mathematics',         'Logic, sets, relations, counting and graphs.'),
('PHY 1101', 'Electronic Physics',              3, '{}',                     'Physics',             'Semiconductors, diodes and basic electronic circuits.'),
('ENG 1101', 'English Language I',              2, '{}',                     'Languages',           'Academic reading and writing skills.');

-- ---------- Sections (Spring 2027) ----------
-- Every section meets ONE day a week for a 2-hour lecture.
-- Time slots: 9:00-11:00, 11:15-13:15, 13:30-15:30 (Saturday to Thursday).
-- Notes for the demo:
--   * MTH 1201-01 is filled to capacity below  -> "Complete"
--   * CSC 2301-02 and INF 2101-01 both meet Saturday 9:00-11:00 -> "Timetable conflict"
--   * INF 2101-02 (Thursday 11:15) does NOT clash with MTH 1201-02 (Thursday 9:00-11:00)
--   * CSC 3501-02 is a draft -> students cannot see it
insert into public.sections (id, course_code, semester, instructor, days, start_time, end_time, room, capacity, status) values
('CSC 1100-01', 'CSC 1100', 'Spring 2027', 'Dr. Hany Farouk',   '{Sat}', '09:00', '11:00', 'B-101', 40, 'published'),
('CSC 1100-02', 'CSC 1100', 'Spring 2027', 'Dr. Hany Farouk',   '{Sun}', '13:30', '15:30', 'B-101', 40, 'published'),
('CSC 1200-01', 'CSC 1200', 'Spring 2027', 'Dr. Mona Saleh',    '{Sun}', '09:00', '11:00', 'B-102', 35, 'published'),
('CSC 1200-02', 'CSC 1200', 'Spring 2027', 'Dr. Mona Saleh',    '{Mon}', '13:30', '15:30', 'B-102', 35, 'published'),
('CSC 2201-01', 'CSC 2201', 'Spring 2027', 'Dr. Tarek Nabil',   '{Sun}', '11:15', '13:15', 'B-204', 35, 'published'),
('CSC 2201-02', 'CSC 2201', 'Spring 2027', 'Dr. Tarek Nabil',   '{Mon}', '09:00', '11:00', 'B-204', 35, 'published'),
('CSC 2301-01', 'CSC 2301', 'Spring 2027', 'Dr. Rania Adel',    '{Sat}', '13:30', '15:30', 'B-205', 30, 'published'),
('CSC 2301-02', 'CSC 2301', 'Spring 2027', 'Dr. Rania Adel',    '{Sat}', '09:00', '11:00', 'B-205', 30, 'published'),
('CSC 3401-01', 'CSC 3401', 'Spring 2027', 'Dr. Karim Lotfy',   '{Tue}', '13:30', '15:30', 'Lab-3', 30, 'published'),
('CSC 3501-01', 'CSC 3501', 'Spring 2027', 'Dr. Laila Mansour', '{Mon}', '11:15', '13:15', 'B-301', 30, 'published'),
('CSC 3501-02', 'CSC 3501', 'Spring 2027', 'Dr. Laila Mansour', '{Thu}', '13:30', '15:30', 'B-301', 30, 'draft'),
('INF 2101-01', 'INF 2101', 'Spring 2027', 'Dr. Sherif Kamal',  '{Sat}', '09:00', '11:00', 'A-110', 40, 'published'),
('INF 2101-02', 'INF 2101', 'Spring 2027', 'Dr. Sherif Kamal',  '{Thu}', '11:15', '13:15', 'A-110', 40, 'published'),
('INF 2202-01', 'INF 2202', 'Spring 2027', 'Dr. Noha Ezzat',    '{Tue}', '13:30', '15:30', 'Lab-1', 35, 'published'),
('MTH 1101-01', 'MTH 1101', 'Spring 2027', 'Dr. Ahmed Fathy',   '{Wed}', '11:15', '13:15', 'A-201', 45, 'published'),
('MTH 1201-01', 'MTH 1201', 'Spring 2027', 'Dr. Ahmed Fathy',   '{Sun}', '13:30', '15:30', 'A-201', 30, 'published'),
('MTH 1201-02', 'MTH 1201', 'Spring 2027', 'Dr. Ahmed Fathy',   '{Thu}', '09:00', '11:00', 'A-202', 40, 'published'),
('PHY 1101-01', 'PHY 1101', 'Spring 2027', 'Dr. Walid Samir',   '{Wed}', '09:00', '11:00', 'C-105', 40, 'published'),
('ENG 1101-01', 'ENG 1101', 'Spring 2027', 'Ms. Dina Youssef',  '{Thu}', '13:30', '15:30', 'A-005', 30, 'published');

-- ---------- 60 background students (no login) so the reports look realistic ----------
insert into public.profiles (email, full_name, role, program, level, student_code)
select format('student%s@fake.ecu.edu.eg', lpad(i::text, 3, '0')),
       format('Student %s', lpad(i::text, 3, '0')),
       'student', 'Computer Science', 1 + (i % 4),
       '69250' || (3000 + i)::text
from generate_series(1, 60) as i;

-- How many background students sit in each section
with targets(section_id, n) as (values
  ('CSC 1100-01', 34), ('CSC 1100-02', 21), ('CSC 1200-01', 27), ('CSC 1200-02', 12),
  ('CSC 2201-01', 30), ('CSC 2201-02', 18), ('CSC 2301-01', 25), ('CSC 2301-02',  9),
  ('CSC 3401-01', 14), ('CSC 3501-01',  8), ('INF 2101-01', 36), ('INF 2101-02', 22),
  ('INF 2202-01', 11), ('MTH 1101-01', 40), ('MTH 1201-01', 30), ('MTH 1201-02', 19),
  ('PHY 1101-01', 26), ('ENG 1101-01', 17)
),
fake as (
  select id, row_number() over (order by email) as rn
  from public.profiles where email like '%@fake.ecu.edu.eg'
)
insert into public.enrollments (student_id, section_id, created_at)
select f.id, t.section_id, timestamp '2027-01-01 09:00' + (f.rn || ' minutes')::interval
from targets t
join fake f on f.rn <= t.n;
