"use client";

import { FormEvent, ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { User } from "firebase/auth";
import { addDoc, collection, collectionGroup, doc, onSnapshot, query, setDoc, where } from "firebase/firestore";
import { firestore } from "../lib/firebase";

type Profile = { fullName: string; program: string };
type Course = { id: string; code: string; title: string; instructor: string; instructorId: string; semester: string; capacity: number; enrolled: number };
type Assignment = { id: string; courseId: string; course: string; title: string; dueDate: string; status: string };
type Quiz = { id: string; courseId: string; course: string; title: string; startsAt: string; status: string };
type ClassSlot = { id: string; courseId: string; course: string; day: string; time: string; room: string };
type Toast = { tone: "success" | "error"; text: string } | null;
type Option = { value: string; label: string; hint?: string };

const PAGES = ["Overview", "Courses", "Assignments", "Quizzes", "Timetable", "Attendance"] as const;
type Page = (typeof PAGES)[number];
const SEMESTERS: Option[] = (() => {
  const year = new Date().getFullYear();
  return [year, year + 1].flatMap(y => ["Spring", "Summer", "Fall"].map(term => ({ value: `${term} ${y}`, label: `${term} ${y}` })));
})();
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const ICONS: Record<Page, ReactNode> = {
  Overview: <path d="M3 13h8V3H3zm0 8h8v-6H3zm10 0h8V11h-8zm0-18v6h8V3z" />,
  Courses: <path d="M4 4h12a4 4 0 0 1 4 4v12H8a4 4 0 0 1-4-4zm2 2v10a2 2 0 0 0 2 2h10V8a2 2 0 0 0-2-2z" />,
  Assignments: <path d="M6 2h9l5 5v15H6zm8 1.5V8h4.5M9 12h8v2H9zm0 4h8v2H9z" />,
  Quizzes: <path d="M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zm-1 14v2h2v-2zm1-10a4 4 0 0 0-4 4h2a2 2 0 1 1 2 2h-1v3h2v-1.2A4 4 0 0 0 12 6z" />,
  Timetable: <path d="M7 2v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-2V2h-2v2H9V2zM5 9h14v11H5z" />,
  Attendance: <path d="M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-7 9c0-3.3 3.1-6 7-6s7 2.7 7 6zm14.5-8.6 1.4-1.4 1.6 1.6 3.6-3.6 1.4 1.4-5 5z" />,
};

function describeError(error: unknown, action: string) {
  const code = typeof error === "object" && error && "code" in error ? String((error as { code: unknown }).code) : "";
  if (code === "permission-denied") return `${action} was blocked by Firestore security rules. Deploy the latest rules (firebase deploy --only firestore).`;
  if (code === "failed-precondition") return `${action} needs a Firestore index. Deploy firestore.indexes.json (firebase deploy --only firestore).`;
  if (code === "unavailable") return `${action} failed: you appear to be offline.`;
  return error instanceof Error ? error.message : `${action} failed.`;
}

function formatDateTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

function formatTime(value: string) {
  const [h, m] = value.split(":").map(Number);
  if (Number.isNaN(h)) return value;
  return new Date(2000, 0, 1, h, m || 0).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

function isPast(value: string) {
  const date = new Date(value);
  return !Number.isNaN(date.getTime()) && date.getTime() < Date.now();
}

function readPage(): Page {
  if (typeof window === "undefined") return "Overview";
  const hash = decodeURIComponent(window.location.hash.slice(1));
  return (PAGES as readonly string[]).includes(hash) ? (hash as Page) : "Overview";
}

export default function TeacherWorkspace({ user, profile, courses, onLogout }: { user: User; profile: Profile; courses: Course[]; onLogout: () => Promise<void> }) {
  const [page, setPage] = useState<Page>("Overview");
  const [toast, setToast] = useState<Toast>(null);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [slots, setSlots] = useState<ClassSlot[]>([]);
  const ownCourses = useMemo(() => courses.filter(course => course.instructorId === user.uid), [courses, user.uid]);

  // Each section is its own page, addressable by URL hash so refresh and back/forward work.
  useEffect(() => {
    setPage(readPage());
    const onHash = () => setPage(readPage());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  const go = (next: Page) => { window.location.hash = next; setPage(next); };

  useEffect(() => {
    if (!toast) return;
    const timeout = window.setTimeout(() => setToast(null), toast.tone === "error" ? 7000 : 3500);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  useEffect(() => {
    const mine = (name: string) => query(collection(firestore, name), where("instructorId", "==", user.uid));
    const fail = (what: string) => (error: unknown) => setToast({ tone: "error", text: describeError(error, `Loading ${what}`) });
    const stop = [
      onSnapshot(mine("assignments"), s => setAssignments(s.docs.map(d => ({ id: d.id, ...d.data() } as Assignment))), fail("assignments")),
      onSnapshot(mine("quizzes"), s => setQuizzes(s.docs.map(d => ({ id: d.id, ...d.data() } as Quiz))), fail("quizzes")),
      onSnapshot(mine("timetable"), s => setSlots(s.docs.map(d => ({ id: d.id, ...d.data() } as ClassSlot))), fail("timetable")),
    ];
    return () => stop.forEach(unsubscribe => unsubscribe());
  }, [user.uid]);

  const notify = { ok: (text: string) => setToast({ tone: "success", text }), fail: (error: unknown, action: string) => setToast({ tone: "error", text: describeError(error, action) }) };
  const courseOptions: Option[] = ownCourses.map(course => ({ value: course.id, label: `${course.code} · ${course.title}`, hint: course.semester }));
  const counts: Partial<Record<Page, number>> = { Courses: ownCourses.length, Assignments: assignments.length, Quizzes: quizzes.length, Timetable: slots.length };
  const initials = profile.fullName.split(" ").map(part => part[0]).join("").slice(0, 2).toUpperCase() || "T";

  return (
    <main className="tw">
      <aside className="sidebar tw-sidebar">
        <div className="brand"><span>◆</span> CampusFlow</div>
        <div className="profile"><div className="avatar">{initials}</div><div><strong>{profile.fullName}</strong><small>Teacher · {profile.program}</small></div></div>
        <nav className="tw-nav">
          {PAGES.map(item => (
            <button key={item} className={page === item ? "active" : ""} onClick={() => go(item)} aria-current={page === item ? "page" : undefined}>
              <svg viewBox="0 0 24 24" aria-hidden="true">{ICONS[item]}</svg>
              <span>{item}</span>
              {counts[item] ? <em>{counts[item]}</em> : null}
            </button>
          ))}
        </nav>
        <button className="signout" onClick={onLogout}>Sign out</button>
      </aside>

      <section className="content">
        <header>
          <div>
            <p className="eyebrow">TEACHER WORKSPACE</p>
            <h1>{page === "Overview" ? `Welcome, ${profile.fullName.split(" ")[0]}.` : page}</h1>
            <p className="sub">{SUBTITLES[page]}</p>
          </div>
        </header>
        <div className="tw-mobile-nav"><Dropdown label="Section" value={page} options={PAGES.map(p => ({ value: p, label: p }))} onChange={value => go(value as Page)} /></div>

        {page === "Overview" && <OverviewPage courses={ownCourses} assignments={assignments} quizzes={quizzes} slots={slots} go={go} />}
        {page === "Courses" && <CoursesPage user={user} profile={profile} courses={ownCourses} notify={notify} />}
        {page === "Assignments" && <AssignmentsPage user={user} courses={ownCourses} options={courseOptions} items={assignments} notify={notify} go={go} />}
        {page === "Quizzes" && <QuizzesPage user={user} courses={ownCourses} options={courseOptions} items={quizzes} notify={notify} go={go} />}
        {page === "Timetable" && <TimetablePage user={user} courses={ownCourses} options={courseOptions} slots={slots} notify={notify} go={go} />}
        {page === "Attendance" && <AttendancePage user={user} options={courseOptions} notify={notify} go={go} />}
      </section>

      {toast && (
        <div className={`tw-toast ${toast.tone}`} role="status">
          <span>{toast.tone === "success" ? "✓" : "!"}</span>
          <p>{toast.text}</p>
          <button onClick={() => setToast(null)} aria-label="Dismiss">×</button>
        </div>
      )}
    </main>
  );
}

const SUBTITLES: Record<Page, string> = {
  Overview: "Here is what is happening across your courses.",
  Courses: "Create semester courses and track enrollment.",
  Assignments: "Publish coursework and set due dates.",
  Quizzes: "Schedule quizzes for your students.",
  Timetable: "Plan your weekly classes and rooms.",
  Attendance: "Mark attendance for each class session.",
};

type Notify = { ok: (text: string) => void; fail: (error: unknown, action: string) => void };

/* ---------- Pages ---------- */

function OverviewPage({ courses, assignments, quizzes, slots, go }: { courses: Course[]; assignments: Assignment[]; quizzes: Quiz[]; slots: ClassSlot[]; go: (p: Page) => void }) {
  const students = courses.reduce((sum, course) => sum + (course.enrolled || 0), 0);
  const upcoming = [
    ...assignments.filter(a => !isPast(a.dueDate)).map(a => ({ id: a.id, kind: "Assignment", title: a.title, course: a.course, when: a.dueDate })),
    ...quizzes.filter(q => !isPast(q.startsAt)).map(q => ({ id: q.id, kind: "Quiz", title: q.title, course: q.course, when: q.startsAt })),
  ].sort((a, b) => a.when.localeCompare(b.when)).slice(0, 6);
  const today = new Date().toLocaleDateString("en-US", { weekday: "long" });
  const todaysClasses = slots.filter(slot => slot.day === today).sort((a, b) => a.time.localeCompare(b.time));

  return (
    <>
      <section className="stats">
        <button className="stat tw-stat" onClick={() => go("Courses")}><span>Courses</span><strong>{courses.length}</strong><small>Open courses page →</small></button>
        <button className="stat tw-stat" onClick={() => go("Attendance")}><span>Enrolled students</span><strong>{students}</strong><small>Across all courses</small></button>
        <button className="stat tw-stat" onClick={() => go("Assignments")}><span>Assignments</span><strong>{assignments.length}</strong><small>{assignments.filter(a => !isPast(a.dueDate)).length} still open</small></button>
        <button className="stat tw-stat" onClick={() => go("Quizzes")}><span>Quizzes</span><strong>{quizzes.length}</strong><small>{quizzes.filter(q => !isPast(q.startsAt)).length} upcoming</small></button>
      </section>
      <section className="grid two">
        <Card title="Coming up" action={<button className="tw-link" onClick={() => go("Assignments")}>Publish work</button>}>
          {upcoming.length ? upcoming.map(item => (
            <div className="tw-row" key={item.kind + item.id}>
              <span className={`tw-badge ${item.kind === "Quiz" ? "blue" : "violet"}`}>{item.kind}</span>
              <div><b>{item.title}</b><small>{item.course}</small></div>
              <time>{formatDateTime(item.when)}</time>
            </div>
          )) : <EmptyState text="Nothing scheduled yet." action="Publish an assignment" onAction={() => go("Assignments")} />}
        </Card>
        <Card title={`Today · ${today}`} action={<button className="tw-link" onClick={() => go("Timetable")}>Timetable</button>}>
          {todaysClasses.length ? todaysClasses.map(slot => (
            <div className="tw-row" key={slot.id}>
              <span className="tw-time">{formatTime(slot.time)}</span>
              <div><b>{slot.course}</b><small>{slot.room}</small></div>
            </div>
          )) : <EmptyState text="No classes today." action="Add a class" onAction={() => go("Timetable")} />}
        </Card>
      </section>
    </>
  );
}

function CoursesPage({ user, profile, courses, notify }: { user: User; profile: Profile; courses: Course[]; notify: Notify }) {
  const [semester, setSemester] = useState(""), [code, setCode] = useState(""), [title, setTitle] = useState(""), [capacity, setCapacity] = useState("30"), [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!semester) return notify.fail(new Error("Select a semester first."), "Course publishing");
    setBusy(true);
    try {
      await addDoc(collection(firestore, "courses"), { code: code.trim().toUpperCase(), title: title.trim(), semester: semester.trim(), capacity: Number(capacity), enrolled: 0, instructor: profile.fullName, instructorId: user.uid, createdAt: new Date().toISOString() });
      setCode(""); setTitle("");
      notify.ok(`Course ${code.trim().toUpperCase()} published.`);
    } catch (error) { notify.fail(error, "Course publishing"); }
    finally { setBusy(false); }
  };
  return (
    <section className="grid tw-split">
      <Card title="Create course">
        <form className="tw-form" onSubmit={submit}>
          <Dropdown label="Semester" value={semester} options={SEMESTERS} onChange={setSemester} placeholder="Select a semester" />
          <div className="tw-pair">
            <Field label="Course code"><input required value={code} onChange={e => setCode(e.target.value)} placeholder="CS-401" /></Field>
            <Field label="Capacity"><input required min="1" type="number" value={capacity} onChange={e => setCapacity(e.target.value)} /></Field>
          </div>
          <Field label="Course title"><input required value={title} onChange={e => setTitle(e.target.value)} placeholder="Distributed Systems" /></Field>
          <Submit busy={busy}>Publish course</Submit>
        </form>
      </Card>
      <Card title="Your courses" action={<span className="tw-count">{courses.length}</span>}>
        {courses.length ? <div className="tw-course-grid">{courses.map(course => {
          const fill = course.capacity ? Math.min(100, Math.round((course.enrolled / course.capacity) * 100)) : 0;
          return (
            <article className="tw-course" key={course.id}>
              <span className="tw-chip">{course.semester}</span>
              <b>{course.code}</b>
              <p>{course.title}</p>
              <div className="tw-bar"><i style={{ width: `${fill}%` }} /></div>
              <small>{course.enrolled}/{course.capacity} enrolled</small>
            </article>
          );
        })}</div> : <EmptyState text="Create your first course to get started." />}
      </Card>
    </section>
  );
}

function AssignmentsPage({ user, courses, options, items, notify, go }: { user: User; courses: Course[]; options: Option[]; items: Assignment[]; notify: Notify; go: (p: Page) => void }) {
  const [courseId, setCourseId] = useState(""), [title, setTitle] = useState(""), [dueAt, setDueAt] = useState(""), [busy, setBusy] = useState(false), [filter, setFilter] = useState("");
  if (!courses.length) return <NeedCourse go={go} what="publish assignments" />;
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const course = courses.find(c => c.id === courseId);
    if (!course) return notify.fail(new Error("Select a course first."), "Assignment publishing");
    setBusy(true);
    try {
      await addDoc(collection(firestore, "assignments"), { courseId: course.id, course: `${course.code} · ${course.title}`, title: title.trim(), dueDate: dueAt, status: "Open", instructorId: user.uid, createdAt: new Date().toISOString() });
      setTitle(""); setDueAt("");
      notify.ok("Assignment published.");
    } catch (error) { notify.fail(error, "Assignment publishing"); }
    finally { setBusy(false); }
  };
  const shown = items.filter(a => !filter || a.courseId === filter).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  return (
    <section className="grid tw-split">
      <Card title="Publish assignment">
        <form className="tw-form" onSubmit={submit}>
          <Dropdown label="Course" value={courseId} options={options} onChange={setCourseId} placeholder="Select a course" />
          <Field label="Title"><input required value={title} onChange={e => setTitle(e.target.value)} placeholder="Lab 3 — Consensus" /></Field>
          <Field label="Due date"><input required type="datetime-local" value={dueAt} onChange={e => setDueAt(e.target.value)} /></Field>
          <Submit busy={busy}>Publish assignment</Submit>
        </form>
      </Card>
      <Card title="Published assignments" action={<div className="tw-filter"><Dropdown compact value={filter} options={[{ value: "", label: "All courses" }, ...options]} onChange={setFilter} /></div>}>
        {shown.length ? shown.map(a => (
          <div className="tw-row" key={a.id}>
            <span className={`tw-badge ${isPast(a.dueDate) ? "grey" : "green"}`}>{isPast(a.dueDate) ? "Closed" : "Open"}</span>
            <div><b>{a.title}</b><small>{a.course}</small></div>
            <time>Due {formatDateTime(a.dueDate)}</time>
          </div>
        )) : <EmptyState text="No assignments published yet." />}
      </Card>
    </section>
  );
}

function QuizzesPage({ user, courses, options, items, notify, go }: { user: User; courses: Course[]; options: Option[]; items: Quiz[]; notify: Notify; go: (p: Page) => void }) {
  const [courseId, setCourseId] = useState(""), [title, setTitle] = useState(""), [startsAt, setStartsAt] = useState(""), [busy, setBusy] = useState(false), [filter, setFilter] = useState("");
  if (!courses.length) return <NeedCourse go={go} what="schedule quizzes" />;
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const course = courses.find(c => c.id === courseId);
    if (!course) return notify.fail(new Error("Select a course first."), "Quiz scheduling");
    setBusy(true);
    try {
      await addDoc(collection(firestore, "quizzes"), { courseId: course.id, course: `${course.code} · ${course.title}`, title: title.trim(), startsAt, status: "Scheduled", instructorId: user.uid, createdAt: new Date().toISOString() });
      setTitle(""); setStartsAt("");
      notify.ok("Quiz scheduled.");
    } catch (error) { notify.fail(error, "Quiz scheduling"); }
    finally { setBusy(false); }
  };
  const shown = items.filter(q => !filter || q.courseId === filter).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  return (
    <section className="grid tw-split">
      <Card title="Schedule quiz">
        <form className="tw-form" onSubmit={submit}>
          <Dropdown label="Course" value={courseId} options={options} onChange={setCourseId} placeholder="Select a course" />
          <Field label="Title"><input required value={title} onChange={e => setTitle(e.target.value)} placeholder="Quiz 2 — Replication" /></Field>
          <Field label="Starts at"><input required type="datetime-local" value={startsAt} onChange={e => setStartsAt(e.target.value)} /></Field>
          <Submit busy={busy}>Schedule quiz</Submit>
        </form>
      </Card>
      <Card title="Scheduled quizzes" action={<div className="tw-filter"><Dropdown compact value={filter} options={[{ value: "", label: "All courses" }, ...options]} onChange={setFilter} /></div>}>
        {shown.length ? shown.map(q => (
          <div className="tw-row" key={q.id}>
            <span className={`tw-badge ${isPast(q.startsAt) ? "grey" : "blue"}`}>{isPast(q.startsAt) ? "Done" : "Upcoming"}</span>
            <div><b>{q.title}</b><small>{q.course}</small></div>
            <time>{formatDateTime(q.startsAt)}</time>
          </div>
        )) : <EmptyState text="No quizzes scheduled yet." />}
      </Card>
    </section>
  );
}

function TimetablePage({ user, courses, options, slots, notify, go }: { user: User; courses: Course[]; options: Option[]; slots: ClassSlot[]; notify: Notify; go: (p: Page) => void }) {
  const [courseId, setCourseId] = useState(""), [day, setDay] = useState("Monday"), [time, setTime] = useState(""), [room, setRoom] = useState(""), [busy, setBusy] = useState(false);
  if (!courses.length) return <NeedCourse go={go} what="build a timetable" />;
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const course = courses.find(c => c.id === courseId);
    if (!course) return notify.fail(new Error("Select a course first."), "Timetable publishing");
    setBusy(true);
    try {
      await addDoc(collection(firestore, "timetable"), { courseId: course.id, course: `${course.code} · ${course.title}`, day, time, room: room.trim(), instructorId: user.uid, createdAt: new Date().toISOString() });
      setTime(""); setRoom("");
      notify.ok(`Class added on ${day}.`);
    } catch (error) { notify.fail(error, "Timetable publishing"); }
    finally { setBusy(false); }
  };
  return (
    <>
      <Card title="Add class">
        <form className="tw-form tw-inline" onSubmit={submit}>
          <Dropdown label="Course" value={courseId} options={options} onChange={setCourseId} placeholder="Select a course" />
          <Dropdown label="Day" value={day} options={DAYS.map(d => ({ value: d, label: d }))} onChange={setDay} />
          <Field label="Start time"><input required type="time" value={time} onChange={e => setTime(e.target.value)} /></Field>
          <Field label="Room"><input required value={room} onChange={e => setRoom(e.target.value)} placeholder="Lab B-204" /></Field>
          <Submit busy={busy}>Add class</Submit>
        </form>
      </Card>
      <div className="tw-week">
        {DAYS.map(d => {
          const daySlots = slots.filter(s => s.day === d).sort((a, b) => a.time.localeCompare(b.time));
          return (
            <div key={d} className="tw-day">
              <b>{d.slice(0, 3)}</b>
              {daySlots.length ? daySlots.map(s => (
                <div className="tw-class" key={s.id}><span>{formatTime(s.time)}</span><strong>{s.course.split(" · ")[0]}</strong><small>{s.room}</small></div>
              )) : <small className="tw-free">Free</small>}
            </div>
          );
        })}
      </div>
    </>
  );
}

function AttendancePage({ user, options, notify, go }: { user: User; options: Option[]; notify: Notify; go: (p: Page) => void }) {
  const [courseId, setCourseId] = useState(""), [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [students, setStudents] = useState<{ id: string; name: string }[]>([]), [marks, setMarks] = useState<Record<string, string>>({}), [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!courseId) { setStudents([]); return; }
    setLoading(true);
    return onSnapshot(query(collectionGroup(firestore, "enrollments"), where("courseId", "==", courseId)),
      snapshot => { setStudents(snapshot.docs.map(d => ({ id: d.ref.parent.parent?.id ?? "", name: String(d.data().studentName ?? "Student") }))); setLoading(false); },
      error => { notify.fail(error, "Loading the class roster"); setLoading(false); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courseId]);

  useEffect(() => {
    if (!courseId) { setMarks({}); return; }
    return onSnapshot(query(collection(firestore, "attendance"), where("instructorId", "==", user.uid), where("courseId", "==", courseId), where("date", "==", date)),
      snapshot => setMarks(Object.fromEntries(snapshot.docs.map(d => [String(d.data().studentId), String(d.data().status)]))),
      () => setMarks({}));
  }, [courseId, date, user.uid]);

  if (!options.length) return <NeedCourse go={go} what="take attendance" />;
  const mark = async (studentId: string, status: "Present" | "Absent") => {
    try {
      await setDoc(doc(firestore, "attendance", `${courseId}_${studentId}_${date}`), { courseId, studentId, status, date, instructorId: user.uid, updatedAt: new Date().toISOString() });
    } catch (error) { notify.fail(error, "Saving attendance"); }
  };
  const present = students.filter(s => marks[s.id] === "Present").length;

  return (
    <Card title="Class roster" action={students.length ? <span className="tw-count">{present}/{students.length} present</span> : undefined}>
      <div className="tw-form tw-inline tw-toolbar">
        <Dropdown label="Course" value={courseId} options={options} onChange={setCourseId} placeholder="Select a course" />
        <Field label="Date"><input type="date" value={date} onChange={e => setDate(e.target.value)} /></Field>
      </div>
      {!courseId ? <EmptyState text="Pick a course to load its students." />
        : loading ? <p className="panel-copy">Loading students…</p>
        : students.length ? students.map(s => (
          <div className="tw-row tw-student" key={s.id}>
            <div className="avatar tw-mini">{s.name.slice(0, 1).toUpperCase()}</div>
            <div><b>{s.name}</b><small>{marks[s.id] ? `Marked ${marks[s.id].toLowerCase()}` : "Not marked"}</small></div>
            <div className="tw-toggle">
              <button className={marks[s.id] === "Present" ? "on present" : ""} onClick={() => mark(s.id, "Present")}>Present</button>
              <button className={marks[s.id] === "Absent" ? "on absent" : ""} onClick={() => mark(s.id, "Absent")}>Absent</button>
            </div>
          </div>
        )) : <EmptyState text="No students have enrolled in this course yet." />}
    </Card>
  );
}

/* ---------- Building blocks ---------- */

function Card({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return <section className="panel tw-card"><div className="panel-head"><h2>{title}</h2>{action}</div>{children}</section>;
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="tw-field"><span>{label}</span>{children}</label>;
}

function Submit({ busy, children }: { busy: boolean; children: ReactNode }) {
  return <button className="auth-button tw-submit" disabled={busy}>{busy ? "Saving…" : children}</button>;
}

function EmptyState({ text, action, onAction }: { text: string; action?: string; onAction?: () => void }) {
  return <div className="tw-empty"><p>{text}</p>{action && <button className="tw-link" onClick={onAction}>{action} →</button>}</div>;
}

function NeedCourse({ go, what }: { go: (p: Page) => void; what: string }) {
  return <Card title="No courses yet"><EmptyState text={`Create a course first to ${what}.`} action="Create a course" onAction={() => go("Courses")} /></Card>;
}

function Dropdown({ label, value, options, onChange, placeholder = "Select…", compact }: { label?: string; value: string; options: Option[]; onChange: (value: string) => void; placeholder?: string; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const selected = options.find(o => o.value === value);

  useEffect(() => {
    if (open) setActive(Math.max(0, options.findIndex(o => o.value === value)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  const pick = (option: Option) => { onChange(option.value); setOpen(false); };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") return setOpen(false);
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) return setOpen(true);
      setActive(i => (i + (e.key === "ArrowDown" ? 1 : -1) + options.length) % options.length);
    }
    if ((e.key === "Enter" || e.key === " ") && open && options[active]) { e.preventDefault(); pick(options[active]); }
  };

  return (
    <div className={`tw-field tw-dropdown${compact ? " compact" : ""}${open ? " open" : ""}`} ref={box}>
      {label && <span>{label}</span>}
      <button type="button" className="tw-trigger" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen(o => !o)} onKeyDown={onKey}>
        <span className={selected ? "" : "placeholder"}>{selected ? selected.label : placeholder}</span>
        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 7.5 10 12.5 15 7.5" /></svg>
      </button>
      {open && (
        <ul className="tw-menu" role="listbox">
          {options.length ? options.map((option, i) => (
            <li key={option.value || "all"} role="option" aria-selected={option.value === value}
              className={`${option.value === value ? "selected" : ""}${i === active ? " active" : ""}`}
              onMouseEnter={() => setActive(i)} onMouseDown={e => { e.preventDefault(); pick(option); }}>
              <div><b>{option.label}</b>{option.hint && <small>{option.hint}</small>}</div>
              {option.value === value && <i>✓</i>}
            </li>
          )) : <li className="tw-none">No options</li>}
        </ul>
      )}
    </div>
  );
}
