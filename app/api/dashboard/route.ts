import { NextResponse } from "next/server";
import { db } from "../../../lib/db";

export async function GET() {
  const studentId = 1; // Replace with the authenticated user's student id after adding login.
  try {
    const [student, courses, timetable, assignments, requests] = await Promise.all([
      db.query("SELECT full_name, program, cgpa, attendance FROM students WHERE id = $1", [studentId]),
      db.query("SELECT c.code, c.title, c.instructor, c.capacity - COUNT(e.id)::int AS seats, EXISTS(SELECT 1 FROM enrollments x WHERE x.student_id=$1 AND x.course_id=c.id) AS registered FROM courses c LEFT JOIN enrollments e ON e.course_id=c.id GROUP BY c.id ORDER BY c.code", [studentId]),
      db.query("SELECT day, starts_at, course FROM timetable WHERE student_id=$1 ORDER BY day, starts_at", [studentId]),
      db.query("SELECT course, title, due_on, status, grade FROM assignments WHERE student_id=$1 ORDER BY due_on", [studentId]),
      db.query("SELECT title, status, created_at FROM service_requests WHERE student_id=$1 ORDER BY created_at DESC", [studentId])
    ]);
    if (!student.rowCount) return NextResponse.json({ error: "Student record not found." }, { status: 404 });
    return NextResponse.json({ student: student.rows[0], courses: courses.rows, timetable: timetable.rows, assignments: assignments.rows, requests: requests.rows });
  } catch { return NextResponse.json({ error: "Database unavailable. Start PostgreSQL and run the schema." }, { status: 503 }); }
}
