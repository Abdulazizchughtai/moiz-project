"use client";

import { ChangeEvent, FormEvent, useEffect, useMemo, useState } from "react";
import { User, createUserWithEmailAndPassword, onAuthStateChanged, signInWithEmailAndPassword, signOut } from "firebase/auth";
import { addDoc, collection, collectionGroup, doc, getDoc, getDocs, onSnapshot, query, runTransaction, setDoc, where } from "firebase/firestore";
import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { auth, firestore, storage } from "../lib/firebase";

type Profile = { fullName: string; program: string; role: "student" | "teacher"; cgpa: number; attendance: number };
type Course = { id: string; code: string; title: string; instructor: string; instructorId: string; semester: string; capacity: number; enrolled: number };
type Assignment = { id: string; courseId: string; course: string; title: string; dueDate: string; status: string };
type TimetableItem = { id: string; time: string; course: string; room: string };
type RequestItem = { id: string; title: string; status: string };

export default function Home() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState("Overview");
  const [profile, setProfile] = useState<Profile | null>(null);
  const [courses, setCourses] = useState<Course[]>([]);
  const [enrolledCourseIds, setEnrolledCourseIds] = useState<string[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [timetable, setTimetable] = useState<TimetableItem[]>([]);
  const [requests, setRequests] = useState<RequestItem[]>([]);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(""), 3500);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  useEffect(() => {
    return onAuthStateChanged(auth, currentUser => {
      setUser(currentUser);
      setLoading(false);
    }, () => {
      setNotice("Your account service is currently unavailable.");
      setLoading(false);
    });
  }, []);
  useEffect(() => {
    if (!user) { setProfile(null); setCourses([]); setAssignments([]); setTimetable([]); setRequests([]); return; }
    void getDocs(collection(firestore, "courses")).then(snapshot => setCourses(snapshot.docs.map(item => ({ id: item.id, ...item.data() } as Course)))).catch(() => setNotice("Course information is currently unavailable."));
    const stop = [
      onSnapshot(doc(firestore, "students", user.uid), snapshot => setProfile(snapshot.exists() ? snapshot.data() as Profile : null), () => setNotice("Your profile is currently unavailable.")),
      onSnapshot(collection(firestore, "courses"), snapshot => setCourses(snapshot.docs.map(item => ({ id: item.id, ...item.data() } as Course))), () => setNotice("Course information is currently unavailable.")),
      onSnapshot(collection(firestore, "students", user.uid, "enrollments"), snapshot => setEnrolledCourseIds(snapshot.docs.map(item => String(item.data().courseId)))),
      onSnapshot(collection(firestore, "assignments"), snapshot => setAssignments(snapshot.docs.map(item => ({ id: item.id, ...item.data() } as Assignment)))),
      onSnapshot(collection(firestore, "timetable"), snapshot => setTimetable(snapshot.docs.map(item => ({ id: item.id, ...item.data() } as TimetableItem)))),
      onSnapshot(query(collection(firestore, "attendance"), where("studentId", "==", user.uid)), snapshot => {
        const records = snapshot.docs.map(item => item.data());
        if (records.length) setProfile(current => current ? { ...current, attendance: Math.round(records.filter(item => item.status === "Present").length * 100 / records.length) } : current);
      }),
      onSnapshot(collection(firestore, "students", user.uid, "requests"), snapshot => setRequests(snapshot.docs.map(item => ({ id: item.id, ...item.data() } as RequestItem))))
    ];
    return () => stop.forEach(unsubscribe => unsubscribe());
  }, [user]);

  const register = async (course: Course) => {
    if (!user) return;
    try {
      await runTransaction(firestore, async transaction => {
        const courseRef = doc(firestore, "courses", course.id);
        const enrollmentRef = doc(firestore, "students", user.uid, "enrollments", course.id);
        const [latestCourse, enrollment] = await Promise.all([transaction.get(courseRef), transaction.get(enrollmentRef)]);
        if (enrollment.exists()) throw new Error("You are already registered for this course.");
        if (!latestCourse.exists() || latestCourse.data().enrolled >= latestCourse.data().capacity) throw new Error("This course is full.");
        transaction.update(courseRef, { enrolled: latestCourse.data().enrolled + 1 });
        transaction.set(enrollmentRef, { courseId: course.id, courseCode: course.code, studentName: profile?.fullName ?? user.email, registeredAt: new Date().toISOString() });
      });
      setNotice(course.code + " registration confirmed.");
    } catch (error) { setNotice(error instanceof Error ? error.message : "Registration could not be completed."); }
  };

  const upload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !user) return;
    if (file.size > 10_000_000) { setNotice("Maximum upload size is 10 MB."); return; }
    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const fileRef = ref(storage, "student-files/" + user.uid + "/" + Date.now() + "-" + safeName);
      await uploadBytes(fileRef, file);
      const url = await getDownloadURL(fileRef);
      await addDoc(collection(firestore, "students", user.uid, "submissions"), { name: file.name, url, createdAt: new Date().toISOString() });
      setNotice("Your assignment was uploaded successfully.");
    } catch { setNotice("Your file could not be uploaded. Please try again later."); }
  };
  const submitRequest = async () => {
    if (!user) return;
    try { await addDoc(collection(firestore, "students", user.uid, "requests"), { title: "Student support request", status: "Submitted", createdAt: new Date().toISOString() }); setNotice("Your service request has been submitted."); }
    catch { setNotice("Your request could not be submitted. Please try again later."); }
  };
  const logout = async () => {
    setUser(null);
    setProfile(null);
    setCourses([]);
    setAssignments([]);
    setTimetable([]);
    setRequests([]);
    await signOut(auth);
  };
  const registered = useMemo(() => courses.filter(course => enrolledCourseIds.includes(course.id)).length, [courses, enrolledCourseIds]);
  if (loading) return <div className="auth-shell"><p>Loading CampusFlow…</p></div>;
  if (!user) return <AuthScreen status={notice} onAuthenticated={setUser} />;
  if (!profile?.role) return <ProfileSetup user={user} existingProfile={profile} />;
  if (profile?.role === "teacher") return <TeacherWorkspace user={user} profile={profile} courses={courses} onLogout={logout} />;
  const firstName = profile?.fullName?.split(" ")[0] ?? "Student";
  return <main><aside className="sidebar"><div className="brand"><span>◆</span> CampusFlow</div><div className="profile"><div className="avatar">{profile?.fullName?.split(" ").map(word => word[0]).slice(0, 2).join("") ?? "ST"}</div><div><strong>{profile?.fullName ?? "Student"}</strong><small>{profile?.program ?? user.email}</small></div></div><nav>{["Overview", "My Courses", "Timetable", "Assignments", "Attendance", "Service Desk"].map(item => <button key={item} className={tab === item ? "active" : ""} onClick={() => setTab(item)}>{item}</button>)}</nav><button className="signout" onClick={() => signOut(auth)}>Sign out</button></aside><section className="content"><header><div><p className="eyebrow">ACADEMIC PORTAL</p><h1>{tab === "Overview" ? "Welcome, " + firstName + "." : tab}</h1><p className="sub">{notice}</p></div><button className="bell" aria-label="Service requests">●<i>{requests.length}</i></button></header>{tab === "Overview" && <><section className="stats"><Stat label="Current CGPA" value={profile?.cgpa?.toFixed(2) ?? "—"} hint="Current semester" /><Stat label="Attendance" value={profile ? String(profile.attendance) + "%" : "—"} hint="Recorded classes" /><Stat label="Registered courses" value={String(registered) + "/" + (courses.length || "—")} hint="Active registrations" /><Stat label="Pending tasks" value={assignments.filter(item => item.status === "Open").length} hint="Assignments to complete" /></section><section className="grid two"><Panel title="Today’s timetable" action="View schedule">{timetable.length ? timetable.map((item, index) => <Time key={item.id} {...item} color={["purple", "blue", "orange"][index % 3]} />) : <Empty text="No classes are scheduled yet." />}</Panel><Panel title="Upcoming deadlines" action="View assignments">{assignments.length ? assignments.map((item, index) => <Deadline key={item.id} course={item.course} task={item.title} date={item.dueDate} urgent={index === 0} />) : <Empty text="No assignment deadlines yet." />}</Panel></section><section className="grid two"><Panel title="Academic progress" action="Current term"><p className="panel-copy">Your results and attendance are updated by your department.</p></Panel><Panel title="Quick actions"><div className="actions"><button onClick={() => setTab("My Courses")}>＋ Register a course</button><label>⇧ Upload assignment<input type="file" onChange={upload} /></label><button onClick={submitRequest}>◌ Submit a request</button></div></Panel></section></>}{tab === "My Courses" && <Panel title="Course registration" action="Available courses">{courses.length ? courses.map(course => <div className="course" key={course.id}><div><b>{course.code} · {course.title}</b><small>{course.instructor} · {course.capacity - course.enrolled} seats remaining</small></div><button disabled={enrolledCourseIds.includes(course.id) || course.enrolled >= course.capacity} onClick={() => register(course)}>{enrolledCourseIds.includes(course.id) ? "Registered" : course.enrolled >= course.capacity ? "Full" : "Register"}</button></div>) : <Empty text="No courses are available right now." />}</Panel>}{tab === "Timetable" && <Panel title="Timetable" action="Current schedule">{timetable.length ? timetable.map((item, index) => <Time key={item.id} {...item} color={["purple", "blue", "orange"][index % 3]} />) : <Empty text="No timetable is available yet." />}</Panel>}{tab === "Assignments" && <Panel title="Assignments & results" action="Your submissions"><div className="upload-box"><b>Submit assignment</b><p>PDF, DOCX, ZIP up to 10 MB.</p><label className="primary">Choose file<input type="file" onChange={upload} /></label></div>{assignments.length ? assignments.map((item, index) => <Deadline key={item.id} course={item.course} task={item.title} date={item.dueDate} urgent={index === 0} />) : <Empty text="No assignments are available yet." />}</Panel>}{tab === "Attendance" && <Panel title="Attendance" action="Current term"><div className="attendance"><div><div><b>Current attendance</b><strong>{profile?.attendance ?? 0}%</strong></div><meter min="0" max="100" value={profile?.attendance ?? 0} /></div></div></Panel>}{tab === "Service Desk" && <Panel title="Service desk" action="Your requests"><div className="request"><button onClick={submitRequest}>＋ New service request</button>{requests.length ? requests.map(request => <p key={request.id}>✓ {request.title} • {request.status}</p>) : <Empty text="You have no support requests." />}</div></Panel>}</section></main>;
}

function AuthScreen({ status, onAuthenticated }: { status: string; onAuthenticated: (user: User) => void }) {
  const [mode, setMode] = useState<"signin" | "signup">("signin"), [email, setEmail] = useState(""), [password, setPassword] = useState(""), [fullName, setFullName] = useState(""), [program, setProgram] = useState(""), [role, setRole] = useState<"student"|"teacher">("student"), [error, setError] = useState(""), [submitting, setSubmitting] = useState(false);
  const submit = async (event: FormEvent) => { event.preventDefault(); if (submitting) return; setError(""); setSubmitting(true); try { if (mode === "signin") { const credential = await signInWithEmailAndPassword(auth, email.trim(), password); await credential.user.getIdToken(); onAuthenticated(credential.user); } else { if (!fullName.trim() || !program.trim()) throw new Error("Enter your full name and program."); const credential = await createUserWithEmailAndPassword(auth, email.trim(), password); await credential.user.getIdToken(); await setDoc(doc(firestore, "students", credential.user.uid), { fullName: fullName.trim(), program: program.trim(), role, cgpa: 0, attendance: 0, email: credential.user.email, createdAt: new Date().toISOString() }); onAuthenticated(credential.user); } } catch (reason) { const code = typeof reason === "object" && reason && "code" in reason ? String(reason.code) : ""; const messages: Record<string, string> = { "auth/operation-not-allowed": "Email/password sign-in is not enabled in Firebase yet.", "auth/email-already-in-use": "An account already exists with this email. Sign in instead.", "auth/invalid-email": "Enter a valid email address.", "auth/weak-password": "Use a password with at least 6 characters.", "auth/invalid-credential": "Incorrect email or password.", "auth/network-request-failed": "Network connection failed. Please try again." }; setError(messages[code] ?? (reason instanceof Error ? reason.message : "Please try again.")); } finally { setSubmitting(false); } };
  return <main className="auth-shell"><form className="auth-card" onSubmit={submit}><div className="brand"><span>◆</span> CampusFlow</div><h1>{mode === "signin" ? "Sign in" : "Create your account"}</h1><p>{mode === "signin" ? "Use your account to continue." : "Create your portal account."}</p>{status && <p className="form-error">{status}</p>}{mode === "signup" && <><label>Account type<select value={role} onChange={event=>setRole(event.target.value as "student"|"teacher")}><option value="student">Student</option><option value="teacher">Teacher</option></select></label><label>Full name<input required value={fullName} onChange={event => setFullName(event.target.value)} placeholder="Your full name" /></label><label>{role==="teacher"?"Department":"Program"}<input required value={program} onChange={event => setProgram(event.target.value)} placeholder={role==="teacher"?"e.g. Computer Science":"e.g. BS Computer Science"} /></label></>}<label>Email address<input required type="email" value={email} onChange={event => setEmail(event.target.value)} placeholder="you@example.com" /></label><label>Password<input required minLength={6} type="password" value={password} onChange={event => setPassword(event.target.value)} placeholder="At least 6 characters" /></label>{error && <p className="form-error">{error}</p>}<button className="auth-button" disabled={submitting} type="submit">{submitting ? "Please wait…" : mode === "signin" ? "Sign in" : "Create account"}</button><button className="auth-switch" type="button" disabled={submitting} onClick={() => setMode(mode === "signin" ? "signup" : "signin")}>{mode === "signin" ? "New here? Create an account" : "Already have an account? Sign in"}</button></form></main>;
}

function ProfileSetup({ user, existingProfile }: { user: User; existingProfile: Profile | null }) {
  const [fullName, setFullName] = useState(existingProfile?.fullName ?? "");
  const [program, setProgram] = useState(existingProfile?.program ?? "");
  const [role, setRole] = useState<"student" | "teacher">("student");
  const [error, setError] = useState("");
  const save = async (event: FormEvent) => {
    event.preventDefault();
    try {
      const profileRef = doc(firestore, "students", user.uid);
      const savedProfile = await getDoc(profileRef);
      if (savedProfile.exists()) {
        await setDoc(profileRef, { fullName: fullName.trim(), program: program.trim(), role, email: user.email, updatedAt: new Date().toISOString() }, { merge: true });
      } else {
        await setDoc(profileRef, { fullName: fullName.trim(), program: program.trim(), role, cgpa: 0, attendance: 0, email: user.email, createdAt: new Date().toISOString() });
      }
    } catch (reason) {
      const code = typeof reason === "object" && reason && "code" in reason ? String(reason.code) : "";
      setError(code === "permission-denied" ? "Your account is authenticated, but Firebase is blocking profile setup. Publish the current Firestore rules, then try again." : "Your account setup could not be saved. Please try again.");
    }
  };
  return <main className="auth-shell"><form className="auth-card" onSubmit={save}><div className="brand"><span>◆</span> CampusFlow</div><h1>Finish account setup</h1><p>Choose your role to open the correct portal.</p><label>Account type<select value={role} onChange={event => setRole(event.target.value as "student" | "teacher")}><option value="student">Student</option><option value="teacher">Teacher</option></select></label><label>Full name<input required value={fullName} onChange={event => setFullName(event.target.value)} /></label><label>{role === "teacher" ? "Department" : "Program"}<input required value={program} onChange={event => setProgram(event.target.value)} /></label>{error && <p className="form-error">{error}</p>}<button className="auth-button">Continue</button><button className="auth-switch" type="button" onClick={() => { void signOut(auth); }}>Use a different account</button></form></main>;
}

function TeacherWorkspace({user,profile,courses,onLogout}:{user:User;profile:Profile;courses:Course[];onLogout:()=>Promise<void>}) {
 return <TeacherTools user={user} profile={profile} courses={courses} onLogout={onLogout} />;
 const [code,setCode]=useState(""),[title,setTitle]=useState(""),[semester,setSemester]=useState(""),[capacity,setCapacity]=useState("30"),[message,setMessage]=useState("");
 const createCourse=async(e:FormEvent)=>{e.preventDefault();try{const created=await addDoc(collection(firestore,"courses"),{code:code.trim().toUpperCase(),title:title.trim(),semester:semester.trim(),capacity:Number(capacity),enrolled:0,instructor:profile.fullName,instructorId:user.uid,createdAt:new Date().toISOString()});setCode("");setTitle("");setSemester("");setMessage("Course published successfully. Course ID: "+created.id);}catch(error){const code=typeof error==="object"&&error&&"code" in error?String(error.code):"";setMessage(code==="permission-denied"?"Course publishing is blocked by the Firestore rules. Publish the latest firestore.rules file.":error instanceof Error?error.message:"Course could not be published.");}};
 return <main><aside className="sidebar"><div className="brand"><span>◆</span> CampusFlow</div><div className="profile"><div className="avatar">T</div><div><strong>{profile.fullName}</strong><small>Teacher · {profile.program}</small></div></div><button className="signout" onClick={()=>signOut(auth)}>Sign out</button></aside><section className="content"><header><div><p className="eyebrow">TEACHER WORKSPACE</p><h1>Welcome, {profile.fullName.split(" ")[0]}.</h1><p className="sub">{message}</p></div></header><section className="grid two"><Panel title="Create semester course" action="Publish"><form className="teacher-form" onSubmit={createCourse}><input required value={semester} onChange={e=>setSemester(e.target.value)} placeholder="Semester e.g. Fall 2026"/><input required value={code} onChange={e=>setCode(e.target.value)} placeholder="Course code e.g. CS-401"/><input required value={title} onChange={e=>setTitle(e.target.value)} placeholder="Course title"/><input required min="1" type="number" value={capacity} onChange={e=>setCapacity(e.target.value)} placeholder="Capacity"/><button className="auth-button">Publish course</button></form></Panel><Panel title="Your published courses" action={String(courses.filter(c=>c.instructorId===user.uid).length)}>{courses.filter(c=>c.instructorId===user.uid).map(c=><div className="course" key={c.id}><div><b>{c.code} · {c.title}</b><small>{c.semester} · {c.enrolled}/{c.capacity} enrolled</small></div></div>)}</Panel></section></section></main>;
}

function TeacherTools({user, profile, courses, onLogout}:{user:User;profile:Profile;courses:Course[];onLogout:()=>Promise<void>}) {
 const ownCourses=courses.filter(course=>course.instructorId===user.uid);
 const [code,setCode]=useState(""),[title,setTitle]=useState(""),[semester,setSemester]=useState(""),[capacity,setCapacity]=useState("30"),[courseId,setCourseId]=useState(""),[workTitle,setWorkTitle]=useState(""),[dueAt,setDueAt]=useState(""),[quizTitle,setQuizTitle]=useState(""),[quizAt,setQuizAt]=useState(""),[message,setMessage]=useState("");
 const createCourse=async(e:FormEvent)=>{e.preventDefault();try{const created=await addDoc(collection(firestore,"courses"),{code:code.trim().toUpperCase(),title:title.trim(),semester:semester.trim(),capacity:Number(capacity),enrolled:0,instructor:profile.fullName,instructorId:user.uid,createdAt:new Date().toISOString()});setCode("");setTitle("");setSemester("");setMessage("Course published: "+created.id);}catch{setMessage("Course publishing was blocked. Check Firestore rules.");}};
 const publishAssignment=async(e:FormEvent)=>{e.preventDefault();const course=ownCourses.find(item=>item.id===courseId);if(!course)return setMessage("Select a course first.");try{await addDoc(collection(firestore,"assignments"),{courseId:course.id,course:course.code+" · "+course.title,title:workTitle.trim(),dueDate:dueAt,status:"Open",instructorId:user.uid,createdAt:new Date().toISOString()});setWorkTitle("");setDueAt("");setMessage("Assignment published.");}catch{setMessage("Assignment publishing was blocked. Check Firestore rules.");}};
 const publishQuiz=async(e:FormEvent)=>{e.preventDefault();const course=ownCourses.find(item=>item.id===courseId);if(!course)return setMessage("Select a course first.");try{await addDoc(collection(firestore,"quizzes"),{courseId:course.id,course:course.code+" · "+course.title,title:quizTitle.trim(),startsAt:quizAt,status:"Scheduled",instructorId:user.uid,createdAt:new Date().toISOString()});setQuizTitle("");setQuizAt("");setMessage("Quiz scheduled.");}catch{setMessage("Quiz scheduling was blocked. Check Firestore rules.");}};
 return <main><aside className="sidebar"><div className="brand"><span>◆</span> CampusFlow</div><div className="profile"><div className="avatar">T</div><div><strong>{profile.fullName}</strong><small>Teacher · {profile.program}</small></div></div><button className="signout" onClick={onLogout}>Sign out</button></aside><section className="content"><header><div><p className="eyebrow">TEACHER WORKSPACE</p><h1>Course management</h1><p className="sub">{message}</p></div></header><section className="grid two"><Panel title="Create course" action="Publish"><form className="teacher-form" onSubmit={createCourse}><input required value={semester} onChange={e=>setSemester(e.target.value)} placeholder="Semester e.g. Fall 2026"/><input required value={code} onChange={e=>setCode(e.target.value)} placeholder="Course code"/><input required value={title} onChange={e=>setTitle(e.target.value)} placeholder="Course title"/><input required min="1" type="number" value={capacity} onChange={e=>setCapacity(e.target.value)} placeholder="Capacity"/><button className="auth-button">Publish course</button></form></Panel><Panel title="Your courses" action={String(ownCourses.length)}>{ownCourses.length?ownCourses.map(course=><div className="course" key={course.id}><div><b>{course.code} · {course.title}</b><small>{course.semester} · {course.enrolled}/{course.capacity} students enrolled</small></div></div>):<Empty text="Create your first course to begin."/>}</Panel></section><section className="grid two"><Panel title="Publish assignment" action="Set due date"><form className="teacher-form" onSubmit={publishAssignment}><select required value={courseId} onChange={e=>setCourseId(e.target.value)}><option value="">Select course</option>{ownCourses.map(course=><option key={course.id} value={course.id}>{course.code} · {course.title}</option>)}</select><input required value={workTitle} onChange={e=>setWorkTitle(e.target.value)} placeholder="Assignment title"/><input required type="datetime-local" value={dueAt} onChange={e=>setDueAt(e.target.value)}/><button className="auth-button">Publish assignment</button></form></Panel><Panel title="Schedule quiz" action="Set quiz time"><form className="teacher-form" onSubmit={publishQuiz}><select required value={courseId} onChange={e=>setCourseId(e.target.value)}><option value="">Select course</option>{ownCourses.map(course=><option key={course.id} value={course.id}>{course.code} · {course.title}</option>)}</select><input required value={quizTitle} onChange={e=>setQuizTitle(e.target.value)} placeholder="Quiz title"/><input required type="datetime-local" value={quizAt} onChange={e=>setQuizAt(e.target.value)}/><button className="auth-button">Schedule quiz</button></form></Panel></section></section></main>;
}
function AttendanceManager() {
 const [courses,setCourses]=useState<Course[]>([]),[courseId,setCourseId]=useState(""),[date,setDate]=useState(new Date().toISOString().slice(0,10)),[students,setStudents]=useState<{id:string;name:string}[]>([]),[message,setMessage]=useState("");
 useEffect(()=>onSnapshot(collection(firestore,"courses"),snapshot=>setCourses(snapshot.docs.map(item=>({id:item.id,...item.data()} as Course)).filter(course=>course.instructorId===auth.currentUser?.uid)),()=>setMessage("Courses could not be loaded.")),[]);
 useEffect(()=>{if(!courseId)return;return onSnapshot(query(collectionGroup(firestore,"enrollments"),where("courseId","==",courseId)),snapshot=>setStudents(snapshot.docs.map(item=>({id:item.ref.parent.parent?.id??"",name:String(item.data().studentName??"Student")}))),()=>setMessage("Enrollment list could not be loaded."));},[courseId]);
 const mark=async(studentId:string,status:"Present"|"Absent")=>{if(!auth.currentUser||!courseId)return;try{await setDoc(doc(firestore,"attendance",courseId+"_"+studentId+"_"+date),{courseId,studentId,status,date,instructorId:auth.currentUser.uid,updatedAt:new Date().toISOString()});setMessage("Attendance saved.");}catch{setMessage("Attendance save was blocked. Publish latest Firestore rules.");}};
 return <div className="attendance-manager"><b>Mark attendance</b><select value={courseId} onChange={e=>setCourseId(e.target.value)}><option value="">Select course</option>{courses.map(course=><option key={course.id} value={course.id}>{course.code} · {course.title}</option>)}</select><input type="date" value={date} onChange={e=>setDate(e.target.value)}/>{students.map(student=><div className="course" key={student.id}><b>{student.name}</b><div><button onClick={()=>mark(student.id,"Present")}>Present</button><button onClick={()=>mark(student.id,"Absent")}>Absent</button></div></div>)}{courseId&&!students.length&&<Empty text="No enrolled students found for this course."/>}{message&&<p className="panel-copy">{message}</p>}</div>;
}

function Panel({ title, action, children }: { title: string; action?: string; children: React.ReactNode }) { return <section className="panel"><div className="panel-head"><h2>{title}</h2>{action && <button>{action}</button>}</div>{children}{title === "Schedule quiz" && <TimetableForm />}{title === "Your courses" && <AttendanceManager />}</section>; }
function TimetableForm() {
 const [courses,setCourses]=useState<Course[]>([]),[courseId,setCourseId]=useState(""),[day,setDay]=useState("Monday"),[time,setTime]=useState(""),[room,setRoom]=useState(""),[message,setMessage]=useState("");
 useEffect(()=>onSnapshot(collection(firestore,"courses"),snapshot=>setCourses(snapshot.docs.map(item=>({id:item.id,...item.data()} as Course)).filter(course=>course.instructorId===auth.currentUser?.uid)),()=>setMessage("Courses could not be loaded.")),[]);
 const save=async(e:FormEvent)=>{e.preventDefault();const course=courses.find(item=>item.id===courseId);if(!course||!auth.currentUser)return;try{await addDoc(collection(firestore,"timetable"),{courseId:course.id,course:course.code+" · "+course.title,day,time,room,instructorId:auth.currentUser.uid,createdAt:new Date().toISOString()});setMessage("Class added to timetable.");setTime("");setRoom("");}catch{setMessage("Timetable publishing was blocked. Publish the latest Firestore rules.");}};
 return <form className="teacher-form timetable-form" onSubmit={save}><b>Add timetable class</b><select required value={courseId} onChange={e=>setCourseId(e.target.value)}><option value="">Select course</option>{courses.map(course=><option key={course.id} value={course.id}>{course.code} · {course.title}</option>)}</select><select value={day} onChange={e=>setDay(e.target.value)}>{["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"].map(item=><option key={item}>{item}</option>)}</select><input required type="time" value={time} onChange={e=>setTime(e.target.value)}/><input required value={room} onChange={e=>setRoom(e.target.value)} placeholder="Room or lab"/><button className="auth-button">Add class</button>{message&&<p className="panel-copy">{message}</p>}</form>;
}
function Stat({ label, value, hint }: { label: string; value: string | number; hint: string }) { return <article className="stat"><span>{label}</span><strong>{value}</strong><small>{hint}</small></article>; }
function Time({ time, course, room, color }: TimetableItem & { color: string }) { return <div className="time"><span>{time}</span><i className={color}></i><div><b>{course}</b><small>{room}</small></div></div>; }
function Deadline({ course, task, date, urgent }: { course: string; task: string; date: string; urgent?: boolean }) { return <div className="deadline"><span className={urgent ? "date urgent" : "date"}>{date}</span><div><small>{course}</small><b>{task}</b></div></div>; }
function Empty({ text }: { text: string }) { return <p className="panel-copy">{text}</p>; }
