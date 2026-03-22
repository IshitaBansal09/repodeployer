# Repodeployer

A cloud-native CI/CD deployment platform that automatically builds GitHub repositories and serves them via subdomain routing. Submit a Git URL, get back a live URL — no configuration required.

---

## Architecture Overview

Repodeployer is composed of three independent microservices:

```
┌─────────────────────────────────────────────────────────────┐
│                        User / Client                        │
└──────────────────────────┬──────────────────────────────────┘
                           │ POST /project { gitURL }
                           ▼
┌─────────────────────────────────────────────────────────────┐
│              API Server  (port 9000)                        │
│  - Generates unique project slug                            │
│  - Triggers AWS ECS Fargate task                            │
│  - Returns { projectSlug, url }                             │
└──────────────────────────┬──────────────────────────────────┘
                           │ Starts ECS task with env vars
                           ▼
┌─────────────────────────────────────────────────────────────┐
│              Build Server  (Docker / AWS ECS)               │
│  - Clones Git repository                                    │
│  - Runs npm install && npm run build                        │
│  - Uploads dist/* to S3 under __outputs/{projectSlug}/      │
└──────────────────────────┬──────────────────────────────────┘
                           │ Files stored in S3
                           ▼
┌─────────────────────────────────────────────────────────────┐
│         S3 Reverse Proxy  (port 8000)                       │
│  - Routes {slug}.localhost:8000 → S3 __outputs/{slug}/      │
│  - Serves static files with correct MIME types              │
└─────────────────────────────────────────────────────────────┘
```

---

## Services

### 1. API Server (`api-server/`)

The entry point for deployment requests.

- **Port:** `9000`
- **Endpoint:** `POST /project`
- **Request body:** `{ "gitURL": "https://github.com/user/repo" }`
- **Response:** `{ "status": "queued", "data": { "projectSlug": "brave-red-fox", "url": "http://brave-red-fox.localhost:8000" } }`

**What it does:**
1. Receives a Git repository URL
2. Generates a random human-readable slug (e.g., `brave-red-fox`) as the project identifier
3. Launches an AWS ECS Fargate task, passing the slug and Git URL as environment variables
4. Returns the slug and the public URL where the project will be accessible once built

**Tech:** Node.js, Express v5, AWS SDK v3 (ECS), `random-word-slugs`

---

### 2. Build Server (`build-server/`)

A Dockerized build runner that executes inside AWS ECS Fargate.

**What it does:**
1. `main.sh` — Clones the target Git repository to `/home/app/output`
2. `script.js` — Installs dependencies and builds the project (`npm install && npm run build`)
3. Recursively uploads everything inside `dist/` to S3 at path `__outputs/{PROJECT_ID}/`
4. Sets correct `Content-Type` headers using MIME type detection

**Environment variables (injected by API Server):**
| Variable | Description |
|---|---|
| `PROJECT_ID` | Unique slug for this deployment |
| `GIT_REPOSITORY_URL` | The Git repository to clone and build |

**Docker base image:** `ubuntu:focal` with Node.js v20 and Git installed

**Tech:** Node.js, AWS SDK v3 (S3), `mime-types`, Docker, Bash

---

### 3. S3 Reverse Proxy (`s3-reverse-proxy/`)

Serves deployed projects via subdomain-based routing.

- **Port:** `8000`
- **URL pattern:** `http://{projectSlug}.localhost:8000`

**What it does:**
1. Extracts the subdomain from the incoming request hostname
2. Proxies the request to the corresponding S3 path: `https://repo-deployer.s3.ap-south-1.amazonaws.com/__outputs/{subdomain}/`
3. Appends `index.html` automatically for root-path (`/`) requests

**Tech:** Node.js, Express v5, `http-proxy`

---

## Deployment Flow (End to End)

```
1. Client sends: POST localhost:9000/project  { gitURL: "https://github.com/..." }

2. API Server:
   - Generates slug: "brave-red-fox"
   - Starts ECS Fargate task with:
       PROJECT_ID=brave-red-fox
       GIT_REPOSITORY_URL=https://github.com/...
   - Responds: { url: "http://brave-red-fox.localhost:8000" }

3. Build Server (ECS container):
   - git clone <gitURL> /home/app/output
   - cd /home/app/output && npm install && npm run build
   - Uploads dist/* → s3://repo-deployer/__outputs/brave-red-fox/

4. User visits: http://brave-red-fox.localhost:8000

5. S3 Reverse Proxy:
   - Extracts slug "brave-red-fox"
   - Proxies to S3: .../brave-red-fox/index.html
   - Returns built site to user
```

---

## Project Structure

```
repodeployer/
├── api-server/
│   ├── index.js          # Express API, ECS task launcher
│   └── package.json
├── build-server/
│   ├── script.js         # Build runner and S3 uploader
│   ├── main.sh           # Container entrypoint (git clone)
│   ├── Dockerfile        # Ubuntu + Node 20 + Git image
│   └── package.json
└── s3-reverse-proxy/
    ├── index.js          # Subdomain-routing proxy server
    └── package.json
```

---

## Prerequisites

- Node.js v20+
- Docker (for building/pushing the build server image)
- AWS account with:
  - An S3 bucket named `repo-deployer`
  - An ECS cluster and task definition set up for the build server image
  - IAM credentials with ECS and S3 permissions

---

## Setup & Configuration

### AWS Credentials

Each service that interacts with AWS requires credentials. Add them as environment variables (do not hardcode):

```bash
# api-server — needs ECS access
AWS_ACCESS_KEY_ID=your_key
AWS_SECRET_ACCESS_KEY=your_secret
AWS_REGION=ap-south-1

# build-server — needs S3 access (set on the ECS task definition)
AWS_ACCESS_KEY_ID=your_key
AWS_SECRET_ACCESS_KEY=your_secret
```

Or use IAM roles attached to your ECS task for credential-free authentication (recommended for production).

### ECS Task Definition

The API server references these ARNs (update them in `api-server/index.js` or via env vars):

| Config | Value |
|---|---|
| Cluster ARN | `arn:aws:ecs:ap-south-1:...:cluster/builder-server-cluster` |
| Task Definition ARN | `arn:aws:ecs:ap-south-1:...:task-definition/builder-task` |
| Launch Type | `FARGATE` |
| Region | `ap-south-1` |

### S3 Bucket

Create an S3 bucket named `repo-deployer` in `ap-south-1`. The bucket must allow the build server's IAM role to `PutObject`, and allow public `GetObject` access so the reverse proxy can serve files.

---

## Running Locally

### API Server

```bash
cd api-server
npm install
node index.js
# Listening on http://localhost:9000
```

### S3 Reverse Proxy

```bash
cd s3-reverse-proxy
npm install
node index.js
# Listening on http://localhost:8000
```

### Build Server (Docker)

```bash
cd build-server
docker build -t build-server .
docker run \
  -e GIT_REPOSITORY_URL=https://github.com/user/repo \
  -e PROJECT_ID=my-test-project \
  -e AWS_ACCESS_KEY_ID=... \
  -e AWS_SECRET_ACCESS_KEY=... \
  build-server
```

---

## Usage

Once the API server and S3 reverse proxy are running:

```bash
curl -X POST http://localhost:9000/project \
  -H "Content-Type: application/json" \
  -d '{"gitURL": "https://github.com/user/react-app"}'
```

**Response:**
```json
{
  "status": "queued",
  "data": {
    "projectSlug": "brave-red-fox",
    "url": "http://brave-red-fox.localhost:8000"
  }
}
```

After the ECS build task completes (typically 1-3 minutes), visit `http://brave-red-fox.localhost:8000` to see the deployed project.

---

## Technology Stack

| Component | Technologies |
|---|---|
| API Server | Node.js, Express v5, AWS ECS SDK v3, random-word-slugs |
| Build Server | Node.js, AWS S3 SDK v3, mime-types, Docker, Bash, Ubuntu |
| S3 Reverse Proxy | Node.js, Express v5, http-proxy |
| Cloud Infrastructure | AWS ECS Fargate, AWS S3 |

---

## Notes

- The build server expects the target repository to have a `npm run build` script that outputs to a `dist/` directory (standard for Vite, Create React App, Next.js static export, etc.).
- Subdomain routing via `{slug}.localhost` requires your local DNS or `/etc/hosts` to resolve `*.localhost` — most modern browsers handle `localhost` subdomains natively.
- For production use, replace `localhost:8000` with a real domain and configure wildcard DNS accordingly.
