import { NextResponse } from "next/server";
import { db } from "../../../lib/db";

export async function POST(request: Request) {
  const { courseCode } = await request.json();
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    const course = await client.query("SELECT id, capacity FROM courses WHERE code=$1 FOR UPDATE", [courseCode]);
    if (!course.rowCount) throw new Error("Course not found.");
    const used = await client.query("SELECT COUNT(*)::int AS total FROM enrollments WHERE course_id=$1", [course.rows[0].id]);
    if (used.rows[0].total >= course.rows[0].capacity) return NextResponse.json({ error: "This course is full." }, { status: 409 });
    await client.query("INSERT INTO enrollments (student_id, course_id) VALUES (1, $1) ON CONFLICT DO NOTHING", [course.rows[0].id]);
    await client.query("COMMIT");
    return NextResponse.json({ ok: true });
  } catch (error) { await client.query("ROLLBACK"); return NextResponse.json({ error: error instanceof Error ? error.message : "Enrollment failed." }, { status: 400 }); }
  finally { client.release(); }
}
