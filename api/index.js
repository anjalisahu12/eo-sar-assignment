import express from "express";
import multer from "multer";
import { v4 as uuidv4 } from "uuid";
import fs from "fs-extra";
import path from "path";
import { spawn } from "child_process";
import cors from 'cors';
import { fileURLToPath } from "url";


const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);


const UPLOAD_DIR = process.env.UPLOAD_DIR || "/data/uploads";
const OUTPUT_DIR = process.env.OUTPUT_DIR || "/data/outputs";
const WORKER_CMD = path.join(__dirname, "../worker/worker.py");
await fs.ensureDir(UPLOAD_DIR);
await fs.ensureDir(OUTPUT_DIR);

const upload = multer({ dest: UPLOAD_DIR });
const app = express();
app.use(express.json());
app.use(cors()); 

const JOBS_FILE = path.join(OUTPUT_DIR, "jobs.json");
async function loadJobs(){
  try { return await fs.readJson(JOBS_FILE); } catch { return {}; }
}
async function saveJobs(jobs){ await fs.writeJson(JOBS_FILE,jobs,{spaces:2}); }

app.post("/api/upload", upload.single("file"), async (req, res) => {
  if (!req.file) return res.status(400).send({ error: "No file" });
  const id = uuidv4();
  const ext = path.extname(req.file.originalname);
  const dest = path.join(UPLOAD_DIR, `${id}${ext}`);
  await fs.move(req.file.path, dest);
  res.json({ imageId: id, filename: req.file.originalname, path: `/uploads/${id}${ext}` });
});

app.post("/api/jobs", async (req,res) => {
  const { imageAId, imageBId, aoi } = req.body;
  if(!imageAId||!imageBId||!aoi) return res.status(400).json({error:"missing"});
  const jobId = uuidv4();
  const jobDir = path.join(OUTPUT_DIR, jobId);
  await fs.ensureDir(jobDir);
  const jobs = await loadJobs();
  jobs[jobId] = { status: "pending", createdAt: Date.now(), imageAId, imageBId, aoi, jobDir };
  await saveJobs(jobs);
  const imageAglob = findUploadPath(imageAId);
  const imageBglob = findUploadPath(imageBId);
  if(!imageAglob||!imageBglob){
    jobs[jobId].status = "error";
    jobs[jobId].error = "uploaded files not found";
    await saveJobs(jobs);
    return res.status(400).json({error:"uploads missing"});
  }
  jobs[jobId].status = "running"; await saveJobs(jobs);

  // spawn worker process
  const args = [
    "--image_a", imageAglob,
    "--image_b", imageBglob,
    "--aoi", `north=${aoi.north};south=${aoi.south};east=${aoi.east};west=${aoi.west}`,
    "--out_dir", jobDir
  ];
  
  const child = spawn("python", [WORKER_CMD, ...args], { stdio: "inherit" });


  child.on("exit", async (code)=> {
    const j = await loadJobs();
    if(code===0){
      j[jobId].status = "done";
      j[jobId].outputs = { imageAUrl: `/outputs/${jobId}/A_clipped.tif`, imageBUrl: `/outputs/${jobId}/B_clipped_aligned.tif` };
    } else {
      j[jobId].status = "error";
      j[jobId].error = `worker exit ${code}`;
    }
    await saveJobs(j);
  });

  res.json({ jobId });
});

app.get("/api/jobs/:jobId", async (req,res)=>{
  const jobs = await loadJobs();
  const job = jobs[req.params.jobId];
  if(!job) return res.status(404).json({error:"not found"});
  res.json(job);
});

app.use("/uploads", express.static(UPLOAD_DIR));
app.use("/outputs", express.static(OUTPUT_DIR));

function findUploadPath(id){
  const files = fs.readdirSync(UPLOAD_DIR);
  for(const f of files) if(f.startsWith(id)) return path.join(UPLOAD_DIR,f);
  return null;
}

app.listen(8080, ()=> console.log("API listening on 8080"));
