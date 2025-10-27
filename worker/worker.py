#!/usr/bin/env python3
import argparse, os, sys
from skimage.registration import phase_cross_correlation
import numpy as np
import rasterio
from rasterio.mask import mask
from rasterio.transform import from_origin
from shapely.geometry import box, mapping


# --- Utility: Create synthetic test rasters if missing ---
def create_test_rasters():
    os.makedirs("data", exist_ok=True)
    imgA_path = "data/image_A.tif"
    imgB_path = "data/image_B.tif"

    if os.path.exists(imgA_path) and os.path.exists(imgB_path):
        print(" Found existing test rasters.")
        return imgA_path, imgB_path

    print("Creating synthetic raster files for testing...")

    width = height = 100
    transform = from_origin(77.0, 25.5, 0.01, 0.01)
    profile = {
        "driver": "GTiff",
        "height": height,
        "width": width,
        "count": 1,
        "dtype": "float32",
        "crs": "EPSG:4326",
        "transform": transform,
    }

    A = np.random.rand(height, width).astype("float32")
    B = np.roll(A, 2, axis=0)  # shifted down for alignment test

    with rasterio.open(imgA_path, "w", **profile) as dst:
        dst.write(A, 1)
    with rasterio.open(imgB_path, "w", **profile) as dst:
        dst.write(B, 1)

    print(" Created sample rasters:", imgA_path, imgB_path)
    return imgA_path, imgB_path


# --- Parse AOI string like "north=25;south=24.5;east=78;west=77.5" ---
def parse_aoi(aoi_str):
    p = {}
    for kv in aoi_str.split(";"):
        k, v = kv.split("=")
        p[k.strip()] = float(v)
    return p


# --- Clip raster to AOI ---
def clip_raster_to_aoi(src_path, aoi, out_path):
    with rasterio.open(src_path) as src:
        geom = [mapping(box(aoi['west'], aoi['south'], aoi['east'], aoi['north']))]
        out_img, out_transform = mask(src, geom, crop=True)
        out_meta = src.meta.copy()
        out_meta.update({
            "height": out_img.shape[1],
            "width": out_img.shape[2],
            "transform": out_transform
        })
        with rasterio.open(out_path, "w", **out_meta) as dest:
            dest.write(out_img)
    return out_path


# --- Estimate shift between two clipped images ---
def estimate_translation(imgA_path, imgB_path):
    with rasterio.open(imgA_path) as a, rasterio.open(imgB_path) as b:
        A = a.read(1).astype(float)
        B = b.read(1).astype(float)
    A = np.nan_to_num(A)
    B = np.nan_to_num(B)
    A_mean = A - np.mean(A)
    B_mean = B - np.mean(B)
    shift, error, diffphase = phase_cross_correlation(A_mean, B_mean, upsample_factor=10)
    return shift  # (row_shift, col_shift)


# --- Apply the detected shift ---
def apply_integer_shift(src_path, shift, out_path):
    with rasterio.open(src_path) as src:
        arr = src.read()
        rshift = int(round(shift[0]))
        cshift = int(round(shift[1]))
        arr_shift = np.roll(arr, -rshift, axis=1)
        arr_shift = np.roll(arr_shift, -cshift, axis=2)
        meta = src.meta.copy()
        with rasterio.open(out_path, "w", **meta) as dst:
            dst.write(arr_shift)
    return out_path


# --- Main workflow ---
def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--image_a", required=False)
    parser.add_argument("--image_b", required=False)
    parser.add_argument("--aoi", required=False, default="north=25.0;south=24.5;east=78.0;west=77.5")
    parser.add_argument("--out_dir", required=False, default="outputs")
    args = parser.parse_args()

    # auto-create test rasters if not provided
    image_a = args.image_a or "data/image_A.tif"
    image_b = args.image_b or "data/image_B.tif"
    if not (os.path.exists(image_a) and os.path.exists(image_b)):
        image_a, image_b = create_test_rasters()

    aoi = parse_aoi(args.aoi)
    os.makedirs(args.out_dir, exist_ok=True)
    A_clip = os.path.join(args.out_dir, "A_clipped.tif")
    B_clip = os.path.join(args.out_dir, "B_clipped.tif")
    B_aligned = os.path.join(args.out_dir, "B_clipped_aligned.tif")

    try:
        print(" Clipping A ->", A_clip)
        clip_raster_to_aoi(image_a, aoi, A_clip)
        print(" Clipping B ->", B_clip)
        clip_raster_to_aoi(image_b, aoi, B_clip)
        print(" Estimating translation...")
        shift = estimate_translation(A_clip, B_clip)
        print(" Estimated shift (row, col):", shift)
        print("Applying integer shift...")
        apply_integer_shift(B_clip, shift, B_aligned)
        print("Worker done. Outputs:")
        print("   ", A_clip)
        print("   ", B_aligned)
        sys.exit(0)
    except Exception as e:
        print(" Worker error:", e)
        sys.exit(2)


if __name__ == "__main__":
    main()
