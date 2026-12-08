"use client";

import { ChangeEvent, useEffect, useMemo, useState } from "react";

type Course = { code: string; title: string; teacher: string; seats: number; registered?: boolean };
type Dashboard = { student: { full_name: string; program: string; cgpa: string; attendance: number }; courses: { code: string; title: string; instructor: string; seats: number; registered: boolean }[]; timetable: { day: string; starts_at: string; course: string }[]; assignments: { course: string; title: string; due_on: string; status: string; grade: string | null }[]; requests: { title: string; status: string }[] };
const initialCourses: Course[] = [
  { code: "CS-401", title: "Software Engineering", teacher: "Dr. Ayesha Khan", seats: 8, registered: true },
  { code: "CS-412", title: "Cloud Computing", teacher: "Mr. Bilal Ahmed", seats: 14 },
  { code: "CS-425", title: "Data Science", teacher: "Dr. Sara Iqbal", seats: 3 },
  { code: "CS-430", title: "Cyber Security", teacher: "Mr. Hamza Ali", seats: 0 }
];

export default function Home() {
  const [tab, setTab] = useState("Overview");
  const [courses, setCourses] = useState(initialCourses);
  const [notice, setNotice] = useState("Welcome back, Abdulaziz. Your semester is on track.");
  const [requests, setRequests] = useState<string[]>(["Transcript request • Processing"]);
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  useEffect(() => { fetch("/api/dashboard").then(response => response.ok ? response.json() : null).then(setDashboard).catch(() => null); }, []);
  useEffect(() => { if (dashboard) { setCourses(dashboard.courses.map(course => ({ code: course.code, title: course.title, teacher: course.instructor, seats: course.seats, registered: course.registered }))); setRequests(dashboard.requests.map(request => `${request.title} • ${request.status}`)); } }, [dashboard]);
  const person = dashboard?.student;
  const registered = useMemo(() => courses.filter(c => c.registered).length, [courses]);
  const enroll = async (code: string) => { const response = await fetch("/api/enrollments", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ courseCode: code }) }); if (response.ok) { setDashboard(null); const fresh = await fetch("/api/dashboard").then(r => r.json()); setDashboard(fresh); setNotice("Course registration completed and saved."); } else setNotice((await response.json()).error ?? "Registration could not be completed."); };
  const upload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setNotice(`“${file.name}” selected. Add AWS S3 credentials in .env to enable secure cloud upload.`);
  };
  return <main>
    <aside className="sidebar">
      <div className="brand"><span>◆</span> CampusFlow</div>
      <div className="profile"><div className="avatar">AC</div><div><strong>{person?.full_name ?? "Student"}</strong><small>{person?.program ?? "Loading profile…"}</small></div></div>
      <nav>{["Overview", "My Courses", "Timetable", "Assignments", "Attendance", "Service Desk"].map(item => <button key={item} className={tab === item ? "active" : ""} onClick={() => setTab(item)}>{item}</button>)}</nav>
      <div className="support">Need help?<br /><span>Contact Student Affairs</span></div>
    </aside>
    <section className="content">
      <header><div><p className="eyebrow">FALL SEMESTER 2026</p><h1>{tab === "Overview" ? `Good morning, ${person?.full_name?.split(" ")[0] ?? "Student"}.` : tab}</h1><p className="sub">{notice}</p></div><button className="bell" aria-label="Notifications">●<i>{requests.length}</i></button></header>
      {tab === "Overview" && <>
        <section className="stats"><Stat label="Current CGPA" value={person?.cgpa ?? "—"} hint="From academic record" /><Stat label="Attendance" value={person ? `${person.attendance}%` : "—"} hint="From attendance records" /><Stat label="Registered courses" value={`${registered}/${courses.length}`} hint="Live registration status" /><Stat label="Pending tasks" value={String(dashboard?.assignments.filter(a => a.status === "Open").length ?? "—")} hint="From assignment records" /></section>
        <section className="grid two"><Panel title="Today’s timetable" action="Live schedule"><div className="schedule">{(dashboard?.timetable ?? []).map((item, index) => <Time key={`${item.day}-${item.starts_at}`} time={item.starts_at.slice(0, 5)} name={item.course} room={`${item.day} • Academic timetable`} color={["purple", "blue", "orange"][index % 3]}/>)}</div></Panel><Panel title="Upcoming deadlines" action="All assignments">{(dashboard?.assignments ?? []).map((item, index) => <Deadline key={item.title} course={item.course} task={item.title} date={item.due_on} urgent={index === 0}/>)}</Panel></section>
        <section className="grid two"><Panel title="Academic progress" action="Semester results"><div className="progress"><div><span>Software Engineering</span><b>A−</b></div><meter min="0" max="100" value="88"/><div><span>Cloud Computing</span><b>B+</b></div><meter min="0" max="100" value="82"/><div><span>Data Science</span><b>A</b></div><meter min="0" max="100" value="93"/></div></Panel><Panel title="Quick actions"><div className="actions"><button onClick={() => setTab("My Courses")}>＋ Register a course</button><label>⇧ Upload assignment<input type="file" onChange={upload}/></label><button onClick={() => setTab("Service Desk")}>◌ Submit a request</button></div></Panel></section>
      </>}
      {tab === "My Courses" && <Panel title="Course registration" action="Registration closes Dec 20"><p className="panel-copy">Enroll in an available course. A seat is reserved immediately in this demo.</p>{courses.map(c => <div className="course" key={c.code}><div><b>{c.code} · {c.title}</b><small>{c.teacher} · {c.seats} seats remaining</small></div><button disabled={!!c.registered || c.seats === 0} onClick={() => enroll(c.code)}>{c.registered ? "Registered" : c.seats ? "Register" : "Full"}</button></div>)}</Panel>}
      {tab === "Timetable" && <Panel title="Weekly timetable" action="Fall 2026"><div className="week">{["Mon", "Tue", "Wed", "Thu", "Fri"].map((day, i) => <div key={day}><b>{day}</b><span className={`class c${i}`}>{i % 2 ? "Cloud Computing" : "Software Engineering"}<small>{i % 2 ? "11:30" : "09:00"}</small></span><span className="class data">Data Science<small>14:00</small></span></div>)}</div></Panel>}
      {tab === "Assignments" && <Panel title="Assignments & results" action="3 active"><div className="upload-box"><b>Submit assignment</b><p>PDF, DOCX, ZIP up to 10 MB. Files upload securely to your university S3 bucket.</p><label className="primary">Choose file<input type="file" onChange={upload}/></label></div><Deadline course="Software Engineering" task="Sprint 2: Architecture Document" date="Dec 11" urgent/><Deadline course="Cloud Computing" task="AWS Infrastructure Lab" date="Dec 14"/></Panel>}
      {tab === "Attendance" && <Panel title="Attendance overview" action="Minimum requirement: 75%"><div className="attendance">{["Software Engineering", "Cloud Computing", "Data Science"].map((name, index) => <div key={name}><div><b>{name}</b><strong>{[94, 89, 93][index]}%</strong></div><meter min="0" max="100" value={[94, 89, 93][index]}/></div>)}</div></Panel>}
      {tab === "Service Desk" && <Panel title="Student service desk" action="Usually replies in 1–2 days"><div className="request"><button onClick={() => setRequests(r => [...r, "New request • Submitted just now"])}>＋ New service request</button>{requests.map(r => <p key={r}>✓ {r}</p>)}</div></Panel>}
    </section>
  </main>;
}
function Panel({ title, action, children }: { title: string; action?: string; children: React.ReactNode }) { return <section className="panel"><div className="panel-head"><h2>{title}</h2>{action && <button>{action}</button>}</div>{children}</section>; }
function Stat({ label, value, hint }: { label: string; value: string; hint: string }) { return <article className="stat"><span>{label}</span><strong>{value}</strong><small>{hint}</small></article>; }
function Time({ time, name, room, color }: { time: string; name: string; room: string; color: string }) { return <div className="time"><span>{time}</span><i className={color}></i><div><b>{name}</b><small>{room}</small></div></div>; }
function Deadline({ course, task, date, urgent }: { course: string; task: string; date: string; urgent?: boolean }) { return <div className="deadline"><span className={urgent ? "date urgent" : "date"}>{date}</span><div><small>{course}</small><b>{task}</b></div><button>Details</button></div>; }
