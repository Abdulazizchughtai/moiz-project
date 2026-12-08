# CampusFlow — University Management Portal

A Firebase-powered university portal for students, teachers, and administrators.

## Included modules

- Role-oriented dashboard with academic overview
- Course registration with capacity validation
- Timetable and upcoming-deadline tracking
- Assignments, results, and document uploads
- Attendance insights, notifications, and service requests

## Run locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Docker

```bash
copy .env.example .env
docker compose up --build
```

## AWS S3 uploads

Student, course, timetable, attendance, assignment, and service-request records are stored in Cloud Firestore. Assignment uploads use Firebase Storage. Enable Firestore, Storage, and **Anonymous** Firebase Authentication in the `campus-flow-df3c3` Firebase Console, then deploy `firestore.rules` and `storage.rules`. Do not leave development rules open in production.

## Jenkins CI/CD

Create a Jenkins pipeline from this repository. Add a secret text credential named `campusflow-notification-email` with your notification email. Add AWS credentials to Jenkins only if deploying to AWS (ECS/Elastic Beanstalk/EC2); the supplied pipeline builds and validates the production Docker image.
