CREATE TABLE students (id SERIAL PRIMARY KEY, full_name TEXT NOT NULL, program TEXT NOT NULL, cgpa NUMERIC(3,2), attendance INTEGER);
CREATE TABLE courses (id SERIAL PRIMARY KEY, code TEXT UNIQUE NOT NULL, title TEXT NOT NULL, instructor TEXT NOT NULL, capacity INTEGER NOT NULL CHECK (capacity > 0));
CREATE TABLE enrollments (student_id INTEGER REFERENCES students(id), course_id INTEGER REFERENCES courses(id), PRIMARY KEY(student_id, course_id));
CREATE TABLE timetable (id SERIAL PRIMARY KEY, student_id INTEGER REFERENCES students(id), day TEXT NOT NULL, starts_at TIME NOT NULL, course TEXT NOT NULL);
CREATE TABLE assignments (id SERIAL PRIMARY KEY, student_id INTEGER REFERENCES students(id), course TEXT NOT NULL, title TEXT NOT NULL, due_on DATE NOT NULL, status TEXT NOT NULL, grade TEXT);
CREATE TABLE service_requests (id SERIAL PRIMARY KEY, student_id INTEGER REFERENCES students(id), title TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'Submitted', created_at TIMESTAMPTZ NOT NULL DEFAULT now());

INSERT INTO students (full_name, program, cgpa, attendance) VALUES ('Abdulaziz Chughtai', 'BS Computer Science', 3.67, 92);
INSERT INTO courses (code,title,instructor,capacity) VALUES ('CS-401','Software Engineering','Dr. Ayesha Khan',30),('CS-412','Cloud Computing','Mr. Bilal Ahmed',30),('CS-425','Data Science','Dr. Sara Iqbal',25),('CS-430','Cyber Security','Mr. Hamza Ali',20);
INSERT INTO enrollments VALUES (1,1);
INSERT INTO timetable (student_id,day,starts_at,course) VALUES (1,'Monday','09:00','Software Engineering'),(1,'Monday','11:30','Cloud Computing'),(1,'Wednesday','14:00','Data Science');
INSERT INTO assignments (student_id,course,title,due_on,status,grade) VALUES (1,'Software Engineering','Sprint 2: Architecture Document','2026-12-11','Open',NULL),(1,'Cloud Computing','AWS Infrastructure Lab','2026-12-14','Open',NULL),(1,'Data Science','Regression Analysis','2026-12-17','Open','A');
INSERT INTO service_requests (student_id,title,status) VALUES (1,'Transcript request','Processing');
