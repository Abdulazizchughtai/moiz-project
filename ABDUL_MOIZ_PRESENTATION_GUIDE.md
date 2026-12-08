# CampusFlow Presentation Guide

This guide explains CampusFlow in very simple words.

## What is CampusFlow?

CampusFlow is an online university management portal.

Students can make an account, sign in, view courses, register for courses, see assignments, view a timetable, upload work, and send support requests.

Teachers can make courses, set course capacity, see enrollment count, publish assignments with due dates, schedule quizzes, and add timetable classes.

Say this in your presentation:

CampusFlow is a web-based university portal built with Next.js and Firebase. It gives students and teachers different screens and saves data online.

## Technology used

| Name | Baby-word meaning | Why it is used |
|---|---|---|
| Next.js | Tool for making a modern website | Builds the portal pages |
| React | Tool for buttons and changing screens | Updates the website without full reload |
| TypeScript | Safer JavaScript | Finds coding mistakes early |
| Firebase Authentication | Online login system | Sign up, sign in, sign out |
| Cloud Firestore | Online database | Stores users, courses, assignments, and timetable |
| Firebase Storage | Online file box | Stores student assignment files |
| Docker | A packed app box | Makes the app run the same on different computers |
| Jenkins | Automatic helper | Builds and checks the project automatically |
| AWS S3 | Amazon file storage | Future cloud-upload option |
| Vercel | Website hosting service | Puts a Next.js website online |
| AWS EC2 | Online virtual computer | Can run the project on Amazon cloud |

## What is Next.js?

Next.js is the main website framework. Think of it as the building structure of the website.

Main website code: app/page.tsx

Website design code: app/globals.css

## What is Firebase?

Firebase is Google cloud service. It saves data online instead of only on one laptop.

CampusFlow uses Firebase for:

- User login
- User profiles
- Courses
- Student enrollment
- Assignments and quizzes
- Timetable
- Student file uploads

Firebase connection code is in lib/firebase.ts.

## How sign-up and sign-in work

1. User enters email and password.
2. Firebase creates or checks the account.
3. CampusFlow reads the user profile.
4. Profile has Student or Teacher role.
5. The correct portal screen opens.

## Student versus Teacher

### Student can

- Register account
- View courses
- Register for a course
- View assignment information
- Upload assignment file
- View timetable
- Send support request

### Teacher can

- Create course
- Set semester, code, title, and capacity
- See enrolled count
- Publish assignment with due date and time
- Schedule quiz
- Add timetable class details

## What is Firestore?

Firestore is the online database.

Think of it as online folders:

    students
    courses
    assignments
    quizzes
    timetable

A course can contain:

    Course code: CS-401
    Course title: Software Engineering
    Semester: Fall 2026
    Capacity: 30
    Enrolled: 12

## How course registration works

1. Student clicks Register.
2. System checks if the student already registered.
3. System checks if seats are left.
4. System saves the enrollment.
5. System increases enrolled count.

Firestore transaction is used. It helps stop two students from taking the last seat at the same time.

## What are Firestore Rules?

Firestore Rules are security rules. They are like a security guard.

They decide who can read, add, or change data.

Rules file: firestore.rules

File-upload rules: storage.rules

These rules must be published in Firebase Console.

## What is Firebase Storage?

Firebase Storage saves files.

Example:

1. Student selects PDF assignment.
2. Website uploads file to Firebase Storage.
3. File information is saved with the student submission.

The project limits uploads to 10 MB.

## What is Docker?

Docker is a box containing the application and what it needs to run.

It helps CampusFlow run in the same way on a laptop, AWS EC2, or another server.

Important files:

    Dockerfile
    docker-compose.yml

## What is Jenkins?

Jenkins is an automatic checking tool.

It can:

1. Install project packages.
2. Build the website.
3. Build Docker image.
4. Report pass or fail.

Jenkins setup is in Jenkinsfile.

## What is Vercel?

Vercel is website hosting for Next.js.

When we deploy:

1. Vercel receives code.
2. Vercel runs the build.
3. Vercel gives an online website link.

## What is AWS EC2?

AWS EC2 is an online computer from Amazon.

It can run CampusFlow all day without using your laptop.

## AWS IAM and AWS CLI setup

### What is IAM?

IAM means Identity and Access Management.

It controls who is allowed to use AWS.

For this project, an IAM user is created so deployment commands can safely connect to the AWS account. We do not use the AWS root account for normal project work.

### What is AWS CLI?

AWS CLI means AWS Command Line Interface.

It lets us use AWS from PowerShell using commands instead of clicking every option in the AWS website.

First, AWS CLI was installed on Windows. Then it was connected to the AWS account using an IAM access key.

Important command:

    aws sts get-caller-identity

This command proves that AWS CLI is connected successfully. It shows:

- User ID
- AWS Account ID
- IAM user name

For this project, the command successfully showed the IAM user Abdulmoiz. This is evidence that the local computer can communicate with the AWS account.

Important security rule:

Never put AWS Access Key ID or Secret Access Key in source code, GitHub, screenshots, or presentation slides.

### Why AWS IAM is needed?

AWS IAM gives permission to:

- Create an EC2 server
- Upload or manage cloud resources
- Deploy the project
- Use AWS S3 in the future

For learning, deployment can use broad temporary permission. In a real company, the user should receive only the minimum permissions needed.

## Important files

| File | Simple explanation |
|---|---|
| app/page.tsx | Main screens and portal features |
| app/globals.css | Colors, layout, and design |
| lib/firebase.ts | Firebase connection |
| firestore.rules | Database security rules |
| storage.rules | File upload security rules |
| Dockerfile | Docker instructions |
| docker-compose.yml | Docker run instructions |
| Jenkinsfile | Jenkins automation steps |
| README.md | Project setup information |

## How to run locally

Open PowerShell in D:\moiz-project:

    npm install
    npm run dev

Then open:

    http://localhost:3000

## Teacher presentation questions

### 1. What problem does the project solve?

It puts university work in one online system. It reduces paper work and makes student and teacher information easier to manage.

### 2. Why Next.js?

Next.js is fast, organized, works well with React, and can be deployed on Vercel.

### 3. Why Firebase?

Firebase gives login, database, and file storage together. It is useful for a university project because it saves development time.

### 4. How do Student and Teacher differ?

Each user profile has a role. The app reads the role after sign-in and opens the correct portal.

### 5. How does course registration avoid overbooking?

The app uses a Firestore transaction. It checks seats and saves registration safely in one action.

### 6. How does assignment submission work?

The student uploads a file. Firebase Storage saves the file and Firestore saves the file details.

### 7. What is Docker used for?

Docker packages the project so it can run the same on different systems.

### 8. What is Jenkins used for?

Jenkins automatically builds and checks the project after code changes.

### 9. What is CI/CD?

CI means automatic code checking. CD means automatic deployment after checks pass.

### 10. Can this be deployed online?

Yes. It can be deployed with Vercel or Docker on AWS EC2.

### 11. What is the difference between Firestore and Firebase Storage?

Firestore saves text/data records. Firebase Storage saves files such as PDFs.

### 12. What can be added later?

- Admin dashboard
- Teacher approval
- Attendance marking per class
- Results and grading
- Password reset
- Email notifications
- Fee and payment module

### 13. Is it fully production-ready?

Say this honestly:

The project has production-style tools such as authentication, database rules, Docker, Jenkins, and deployment configuration. Before a real university launch, I would add admin approval, stricter teacher verification, audit logs, and complete testing with real university data.

## Simple presentation ending

CampusFlow is a university portal that gives students and teachers separate tools. Students manage courses and submissions. Teachers manage courses, assignments, quizzes, and schedules. Next.js makes the website, Firebase stores online data, and Docker, Jenkins, Vercel, and AWS support running and deploying the project.
