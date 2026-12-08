# Docker Evidence: CampusFlow University Portal

This document shows that the CampusFlow portal (a Next.js 15 app) is containerized with Docker: the image builds from the project's `Dockerfile`, the container starts, and it serves the application.

- **Date of test:** 9 December 2026, 00:40–00:45 PST
- **Docker version:** 29.8.1
- **Image name:** `moiz-project-portal:latest` (ID `34aa4f085234`)
- **Container name:** `campusflow-portal`
- **Raw logs:** [docker-evidence/01-build.log](docker-evidence/01-build.log), [docker-evidence/03-running.log](docker-evidence/03-running.log)

---

## 1. Dockerfile (multi-stage build)

The image is built in three stages, which keeps the final image small and keeps build tools out of production:

| Stage | Base image | What it does |
|---|---|---|
| `dependencies` | `node:22-alpine` | Installs packages with `npm ci` |
| `builder` | `node:22-alpine` | Runs `npm run build` (Next.js standalone output) |
| `runner` | `node:22-alpine` | Copies only the built server and static files, then runs as a non-root user (`nextjs`, UID 1001) |

```dockerfile
FROM node:22-alpine AS dependencies
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci

FROM node:22-alpine AS builder
WORKDIR /app
COPY --from=dependencies /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
USER nextjs
EXPOSE 3000
CMD ["node", "server.js"]
```

`docker-compose.yml`:

```yaml
services:
  portal:
    build: .
    ports:
      - "3000:3000"
    env_file: .env
    restart: unless-stopped
```

`.dockerignore` keeps secrets and unneeded files out of the image:

```
car-rental-management
.env
node_modules
.next
.git
```

---

## 2. Building the image

**Command:**

```
docker compose build
```

**Key output** (taken from `docker-evidence/01-build.log`):

```
#5  [internal] load .dockerignore                      DONE 0.2s
#8  [dependencies 2/4] WORKDIR /app                    DONE 0.2s
#9  [dependencies 3/4] COPY package.json package-lock.json* ./
#10 [dependencies 4/4] RUN npm ci                      DONE 82.8s
#11 [runner 3/5] RUN addgroup ... adduser ... nextjs   DONE 1.1s
#12 [builder 3/5] COPY --from=dependencies /app/node_modules ./node_modules
#13 [builder 4/5] COPY . .
#14 [builder 5/5] RUN npm run build
#14  ✓ Compiled successfully in 19.3s
#14  Route (app)                                 Size  First Load JS
#14  ┌ ○ /                                     130 kB         233 kB
#14  ├ ○ /_not-found                            991 B         104 kB
#14  └ ƒ /api/uploads/presign                   123 B         103 kB
#14 DONE 83.3s
#15 [runner 4/5] COPY --from=builder ... /app/.next/standalone ./
#16 [runner 5/5] COPY --from=builder ... /app/.next/static ./.next/static
 Image moiz-project-portal Built
```

**Result:** the build succeeded with no errors.

---

## 3. Image created

**Command:**

```
docker images moiz-project-portal
```

**Output:**

```
IMAGE                        ID             DISK USAGE   CONTENT SIZE
moiz-project-portal:latest   34aa4f085234        355MB         87.5MB
```

---

## 4. Running the container

**Command:**

```
docker run -d --name campusflow-portal -p 3001:3000 moiz-project-portal
```

> Host port 3001 is mapped to container port 3000 because port 3000 was already in use on the test machine. `docker compose up -d` does the same thing on port 3000 when that port is free.

**Command:**

```
docker ps --filter name=campusflow-portal
```

**Output:**

```
CONTAINER ID   IMAGE                 COMMAND                  CREATED         STATUS         PORTS                                         NAMES
2277cd281d78   moiz-project-portal   "docker-entrypoint.s…"   8 seconds ago   Up 7 seconds   0.0.0.0:3001->3000/tcp, [::]:3001->3000/tcp   campusflow-portal
```

---

## 5. Container logs

**Command:**

```
docker logs campusflow-portal
```

**Output:**

```
   ▲ Next.js 15.5.29
   - Local:        http://2277cd281d78:3000
   - Network:      http://2277cd281d78:3000

 ✓ Starting...
 ✓ Ready in 282ms
```

---

## 6. Application responds from the container

**Commands:**

```
curl -s -o /dev/null -w "HTTP %{http_code}\n" http://localhost:3001
curl -s http://localhost:3001 | grep -o '<title>[^<]*</title>'
```

**Output:**

```
HTTP 200
<title>CampusFlow | University Portal</title>
```

You can also open **http://localhost:3001** in a browser while the container is running to see the portal.

---

## Summary

| Check | Result |
|---|---|
| Image builds from `Dockerfile` | ✅ Passed |
| Multi-stage build, non-root user | ✅ Yes (`nextjs`, UID 1001) |
| Secrets left out of the image (`.dockerignore`) | ✅ `.env` excluded |
| Container starts | ✅ `Up`, Next.js ready in 282 ms |
| App served from container | ✅ HTTP 200, "CampusFlow \| University Portal" |

The same application is also deployed publicly at **https://moiz-project.vercel.app**.

## How to reproduce

```
docker compose build
docker compose up -d          # or: docker run -d --name campusflow-portal -p 3001:3000 moiz-project-portal
docker ps
docker logs campusflow-portal
docker rm -f campusflow-portal   # stop and remove when done
```
