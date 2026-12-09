-- =====================================================================
-- ECU Course Registration System — 3_demo_users.sql
-- Run this LAST, after creating these 4 users in Supabase →
-- Authentication → Users → "Add user" → "Create new user"
-- (tick "Auto Confirm User", password: demo1234 for all):
--   ahmed@ecu.edu.eg     mariam@ecu.edu.eg
--   omar@ecu.edu.eg      affairs@ecu.edu.eg
-- =====================================================================

update public.profiles set full_name = 'Ahmed Mostafa', student_code = '692501150', role = 'student', program = 'Computer Science', level = 2,
  completed_courses = '{"CSC 1100","CSC 1200","MTH 1101","ENG 1101","PHY 1101"}', credit_limit = 18
where email = 'ahmed@ecu.edu.eg';

update public.profiles set full_name = 'Mariam Khaled', student_code = '692500912', role = 'student', program = 'Computer Science', level = 1,
  completed_courses = '{}', credit_limit = 18
where email = 'mariam@ecu.edu.eg';

update public.profiles set full_name = 'Omar Tamer', student_code = '692400387', role = 'student', program = 'Computer Science', level = 3,
  completed_courses = '{"CSC 1100","CSC 1200","CSC 2201","CSC 2301","INF 2101","MTH 1101","MTH 1201","ENG 1101","PHY 1101"}',
  credit_limit = 21
where email = 'omar@ecu.edu.eg';

update public.profiles set full_name = 'Student Affairs Office', role = 'staff', program = null, level = null
where email = 'affairs@ecu.edu.eg';

-- Ahmed already has two courses this semester (6 credit hours)
delete from public.enrollments
where student_id = (select id from public.profiles where email = 'ahmed@ecu.edu.eg');

insert into public.enrollments (student_id, section_id)
select p.id, s.section_id
from public.profiles p, (values ('CSC 2201-01'), ('MTH 1201-02')) as s(section_id)
where p.email = 'ahmed@ecu.edu.eg';

-- Check: should list the 4 demo accounts with their roles
select email, student_code, full_name, role, credit_limit from public.profiles
where email not like '%@fake.ecu.edu.eg' order by role, email;
