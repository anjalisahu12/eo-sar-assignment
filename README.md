# EO-SAR Split-View Starter Repo

This is a starter repository for the EO/SAR Split-View Map assignment.
It contains a minimal but runnable setup for:

- web (React + Vite) -> basic UI for upload / start job / poll status
- api (Node + Express) -> upload endpoints, job creation, spawn worker
- worker (Python) -> simple clipping

## Quickstart

1. Build and run all services:

```bash
docker compose up --build
```

2. Open the frontend:

- http://localhost:5173

3. API:

- POST /api/upload -> { imageId }
- POST /api/jobs { imageAId, imageBId, aoi: {north,south,east,west} } -> { jobId }
- GET /api/jobs/:jobId -> { status, outputs? }

## Project layout

```
/web
/api
/worker
/docker-compose.yml
/data (created at runtime)
```
