# EO-SAR Split-View Starter Repo

This project implements a complete Earth Observation / SAR Split-View Map System using:
React (Vite) for the frontend UI
Node.js (Express) for the backend API
Python (Rasterio + Scikit-Image) as a processing worker
It allows users to upload two GeoTIFF images, select an Area of Interest (AOI), and process them (clip + align).

- web (React + Vite) -> basic UI for upload / start job / poll status
- api (Node + Express) -> upload endpoints, job creation, spawn worker
- worker (Python) -> simple clipping

## Quickstart

Setup Instructions

1. Clone the repository
   git clone https://github.com/anjalisahu12/eo-sar-assignment.git
   cd eo-sar-assignment

2. Build and start all services
   docker compose up --build

   node(api)-node index.js
   react(web)-npm run dev
   python(worker)-python worker.py

This will:
Start the React frontend on http://localhost:5173
Start the Node API server on http://localhost:8080
Run the Python worker for image clipping/alignment

3. Local data
   All uploaded and processed files are stored under:
   /data/uploads
   /data/outputs

API Endpoints

1. Upload Image

POST /api/upload
Content-Type: multipart/form-data
Body:
file=@imageA.tif
Response:{
"imageId": "b32a4bde-3b12-497d-8cd0-bd495cfb51f5",
"filename": "imageA.tif",
"path": "/uploads/b32a4bde-3b12-497d-8cd0-bd495cfb51f5.tif"
}

2. Create Processing Job

POST /api/jobs
Content-Type: application/json
Body:{
"imageAId": "b32a4bde-3b12-497d-8cd0-bd495cfb51f5",
"imageBId": "af4de9ce-bb11-4a82-9edb-6d9d2d0212f1",
"aoi": { "north": 25.0, "south": 24.5, "east": 78.0, "west": 77.5 }
}

Response:
{ "jobId": "d9f83cc7-32a8-4b88-8b8a-2ce20e8bfa26" }

3. Get Job Status

GET /api/jobs/:jobId
Response:

{
"status": "done",
"outputs": {
"imageAUrl": "/outputs/d9f83cc7-32a8-4b88-8b8a-2ce20e8bfa26/A_clipped.tif",
"imageBUrl": "/outputs/d9f83cc7-32a8-4b88-8b8a-2ce20e8bfa26/B_clipped_aligned.tif"
}
}

Project Structure
/web → React + Vite frontend (upload, AOI map, job tracking)
/api → Node.js backend (Express REST API)
/worker → Python worker (clipping + alignment)
/data → Local volume for uploads and outputs
/docker-compose.yml
/README.md
