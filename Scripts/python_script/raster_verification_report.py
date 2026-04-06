import os
from osgeo import gdal
import numpy as np

folder = "D:/VNV GIS Associate Technical Assessment/clipped/"

expected = {
    "clipped_LULC_2016_FINAL.tif": {"valid": [0,1,2,3], "nodata": 255},
    "clipped_LULC_2026_FINAL.tif": {"valid": [0,1,2,3], "nodata": 255},
    "clipped_Change_Detection_FINAL.tif": {"valid": [0,1,2], "nodata": 255},
    "clipped_NDVI_Trend_Classification.tif": {"valid": [1,2,3], "nodata": 0},
    "clipped_Stratification_Map_FINAL.tif": {"valid": [0,1,4,5], "nodata": 0},
    "clipped_Slope_Classification.tif": {"valid": [1,2,3,4], "nodata": 0},
}

print("=" * 60)
print("RASTER VERIFICATION REPORT")
print("=" * 60)

for filename, info in expected.items():
    path = folder + filename
    if not os.path.exists(path):
        print(f"\n⚠ NOT FOUND: {filename}")
        continue
    
    ds = gdal.Open(path)
    band = ds.GetRasterBand(1)
    nodata = band.GetNoDataValue()
    data = band.ReadAsArray()
    
    # Get unique values excluding nodata
    unique_all = sorted(set(np.unique(data).tolist()))
    if nodata is not None:
        unique_valid = [v for v in unique_all if v != int(nodata)]
    else:
        unique_valid = unique_all
    
    # Check if values match expected
    match = set(unique_valid) == set(info["valid"])
    nodata_correct = (nodata is not None and int(nodata) == info["nodata"])
    
    status = "✅ CORRECT" if match and nodata_correct else "❌ PROBLEM"
    
    print(f"\n{status}: {filename}")
    print(f"   Expected values: {info['valid']}")
    print(f"   Actual values:   {unique_valid}")
    print(f"   Expected nodata: {info['nodata']}")
    print(f"   Actual nodata:   {int(nodata) if nodata else 'None'}")
    
    if not match:
        missing = set(info["valid"]) - set(unique_valid)
        extra = set(unique_valid) - set(info["valid"])
        if missing: print(f"   ⚠ Missing values: {missing}")
        if extra: print(f"   ⚠ Unexpected values: {extra}")
    
    ds = None

print("\n" + "=" * 60)
print("VERIFICATION COMPLETE")
print("=" * 60)