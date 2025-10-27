import React, { useState, useEffect, useRef } from "react";
import axios from "axios";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "leaflet-draw/dist/leaflet.draw.css";
import "leaflet-draw";
import GeoRasterLayer from "georaster-layer-for-leaflet";
import parseGeoraster from "georaster";

export default function App() {
  const [fileA, setFileA] = useState(null);
  const [fileB, setFileB] = useState(null);
  const [imageAId, setImageAId] = useState(null);
  const [imageBId, setImageBId] = useState(null);
  const [aoi, setAoi] = useState(null);
  const [jobId, setJobId] = useState(null);
  const [status, setStatus] = useState(null);
  const [polling, setPolling] = useState(false);
  const [showProcessed, setShowProcessed] = useState(false);
  const [disabled, setDisabled] = useState(false);

  const leftMapRef = useRef(null);
  const rightMapRef = useRef(null);

  const syncMaps = (src, dest) => {
    src.on("move", () => {
      const center = src.getCenter();
      const zoom = src.getZoom();
      dest.setView(center, zoom);
    });
  };

  async function upload(file, setter) {
    if (!file) return;
    setDisabled(true);
    const fd = new FormData();
    fd.append("file", file);
    try {
      const res = await axios.post("http://localhost:8080/api/upload", fd);
      setter(res.data.imageId);
    } catch (e) {
      alert("Upload failed");
    } finally {
      setDisabled(false);
    }
  }

  async function startJob() {
    if (!aoi) return alert("Please draw AOI");
    if (!imageAId || !imageBId) return alert("Upload both images first");
    setDisabled(true);
    const res = await axios.post("http://localhost:8080/api/jobs", {
      imageAId,
      imageBId,
      aoi,
    });
    setJobId(res.data.jobId);
    setStatus("pending");
    setPolling(true);
    setDisabled(false);
  }

  useEffect(() => {
    let interval;
    if (polling && jobId) {
      interval = setInterval(async () => {
        try {
          const r = await axios.get(`http://localhost:8080/api/jobs/${jobId}`);
          setStatus(r.data.status);
          if (r.data.status === "done" || r.data.status === "error") {
            setPolling(false);
          }
        } catch {
          setPolling(false);
        }
      }, 2000);
    }
    return () => clearInterval(interval);
  }, [polling, jobId]);

  // Load raster layer helper
  const loadRaster = async (map, url) => {
    const response = await fetch(url);
    const arrayBuffer = await response.arrayBuffer();
    const georaster = await parseGeoraster(arrayBuffer);

    const layer = new GeoRasterLayer({
      georaster,
      opacity: 1,
      resolution: 256,
    });
    layer.addTo(map);
    map.fitBounds(layer.getBounds());
  };

  //Map initialization
  useEffect(() => {
    const left = L.map("left-map").setView([0, 0], 2);
    const right = L.map("right-map").setView([0, 0], 2);
    leftMapRef.current = left;
    rightMapRef.current = right;

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png").addTo(left);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png").addTo(right);

    syncMaps(left, right);
    syncMaps(right, left);

    // Add AOI draw tool
    const drawnItems = new L.FeatureGroup();
    left.addLayer(drawnItems);
    const drawControl = new L.Control.Draw({
      draw: {
        rectangle: true,
        polygon: false,
        circle: false,
        marker: false,
        circlemarker: false,
        polyline: false,
      },
      edit: { featureGroup: drawnItems, remove: true },
    });
    left.addControl(drawControl);

    left.on(L.Draw.Event.CREATED, (e) => {
      drawnItems.clearLayers();
      const layer = e.layer;
      drawnItems.addLayer(layer);
      const bounds = layer.getBounds();
      setAoi({
        north: bounds.getNorth(),
        south: bounds.getSouth(),
        east: bounds.getEast(),
        west: bounds.getWest(),
      });
    });

    return () => {
      left.remove();
      right.remove();
    };
  }, []);

  useEffect(() => {
    if (!leftMapRef.current || !rightMapRef.current) return;
    if (!imageAId || !imageBId) return;

    const Aurl = showProcessed
      ? `http://localhost:8080/outputs/${jobId}/A_clipped.tif`
      : `http://localhost:8080/uploads/${imageAId}.tif`;
    const Burl = showProcessed
      ? `http://localhost:8080/outputs/${jobId}/B_clipped_aligned.tif`
      : `http://localhost:8080/uploads/${imageBId}.tif`;

    loadRaster(leftMapRef.current, Aurl);
    loadRaster(rightMapRef.current, Burl);
  }, [imageAId, imageBId, showProcessed]);

  return (
    <div style={{ fontFamily: "sans-serif", padding: 20 }}>
      <h2> EO/SAR Split Viewer</h2>

      {/* Upload Panel */}
      <section style={{ marginBottom: 16 }}>
        <h3>Upload GeoTIFFs</h3>
        <div>
          <label>Image A: </label>
          <input type="file" onChange={(e) => setFileA(e.target.files[0])} />
          <button onClick={() => upload(fileA, setImageAId)} disabled={disabled}>
            Upload A
          </button>
          {fileA && <span> ({(fileA.size / 1024 / 1024).toFixed(2)} MB)</span>}
        </div>
        <div style={{ marginTop: 8 }}>
          <label>Image B: </label>
          <input type="file" onChange={(e) => setFileB(e.target.files[0])} />
          <button onClick={() => upload(fileB, setImageBId)} disabled={disabled}>
            Upload B
          </button>
          {fileB && <span> ({(fileB.size / 1024 / 1024).toFixed(2)} MB)</span>}
        </div>
      </section>

      {/* Split Map */}
      <section style={{ display: "flex", gap: "10px", marginBottom: 16 }}>
        <div id="left-map" style={{ flex: 1, height: 400 }}></div>
        <div id="right-map" style={{ flex: 1, height: 400 }}></div>
      </section>

      {/* AOI + Control */}
      <section style={{ marginBottom: 16 }}>
        {aoi ? (
          <div>
            <strong>AOI:</strong>{" "}
            N={aoi.north.toFixed(4)} S={aoi.south.toFixed(4)} E={aoi.east.toFixed(4)} W={aoi.west.toFixed(4)}
          </div>
        ) : (
          <div>Draw AOI on left map</div>
        )}
        <button onClick={() => setAoi(null)}>Reset AOI</button>
      </section>

      {/* Processing Section */}
      <section>
        <button onClick={startJob} disabled={!imageAId || !imageBId || disabled}>
           Process AOI
        </button>
        <div style={{ marginTop: 8 }}>
          Job: {jobId || "—"} | Status:{" "}
          <span
            style={{
              padding: "3px 8px",
              borderRadius: "6px",
              backgroundColor:
                status === "done"
                  ? "lightgreen"
                  : status === "error"
                  ? "#ffaaaa"
                  : status === "running"
                  ? "#ffd966"
                  : "#ddd",
            }}
          >
            {status || "—"}
          </span>
        </div>

        {status === "done" && (
          <button onClick={() => setShowProcessed(!showProcessed)} style={{ marginTop: 8 }}>
            {showProcessed ? "Show Raw Inputs" : "Show Processed Outputs"}
          </button>
        )}
      </section>
    </div>
  );
}
