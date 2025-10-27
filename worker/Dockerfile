FROM python:3.11-slim

# Install system dependencies for rasterio/gdal in minimal way (may need enlargement depending on platform)
RUN apt-get update && apt-get install -y --no-install-recommends build-essential gdal-bin python3-gdal     && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY worker.py .
ENTRYPOINT ["python","/app/worker.py"]
