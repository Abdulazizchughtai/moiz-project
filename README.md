# CampusFlow — University Management Portal

A focused Next.js university portal for students, teachers, and administrators.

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

Create a private S3 bucket, set the values in `.env`, and give the deployment role `s3:PutObject` permission scoped to `assignments/*`. The API at `/api/uploads/presign` returns a short-lived signed upload form. Do not place AWS keys in source control; use Jenkins credentials or an IAM role.

## Jenkins CI/CD

Create a Jenkins pipeline from this repository. Add a secret text credential named `campusflow-notification-email` with `Abdulazizchughtai793@gmail.com`. Add AWS credentials to Jenkins only if deploying to AWS (ECS/Elastic Beanstalk/EC2); the supplied pipeline builds and validates the production Docker image.
