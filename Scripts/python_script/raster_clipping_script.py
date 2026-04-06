import processing
import os

# === SETTINGS ===
raster_folder = "D:/VNV GIS Associate Technical Assessment/"
mask_layer = "C:/Users/kdeni/Downloads/Project_Boundary_Shapefiles/Project_Boundary_UTM44N/Project_Boundary_UTM44N.shp"
output_folder = "D:/VNV GIS Associate Technical Assessment/clipped/"

os.makedirs(output_folder, exist_ok=True)

# ALL rasters with CORRECT nodata values
rasters = {
    # Section 1 - continuous
    "DEM_SRTM_30m.tif": -9999,
    "Slope_Degrees.tif": -9999,
    "Hillshade.tif": -9999,
    # Section 1 - classified (values 1,2,3,4 — no 0 in data)
    "Slope_Classification.tif": 0,
    # Section 2 - classified (values 0,1,2,3 — HAS 0 in data)
    "LULC_2016_FINAL.tif": 255,
    "LULC_2026_FINAL.tif": 255,
    # Section 2 - classified (values 0,1,2 — HAS 0 in data)
    "Change_Detection_FINAL.tif": 255,
    # Section 3 - classified (values 1,2,3 — no 0 in data)
    "NDVI_Trend_Classification.tif": 0,
    # Section 3 - continuous
    "NDVI_Slope_PerYear.tif": -9999,
    # Section 4 - classified (values 0,1,4,5 — HAS 0 but 0 = unassigned)
    "Stratification_Map_FINAL.tif": 0,
}

# Why different nodata values:
# 255 = when 0 is a VALID class (bare land, no change)
# 0   = when 0 is NOT a valid class (outside area = 0)
# -9999 = for continuous float rasters

for raster_name, nodata_val in rasters.items():
    input_path = raster_folder + raster_name
    output_path = output_folder + "clipped_" + raster_name
    
    if not os.path.exists(input_path):
        print(f"⚠ SKIPPED: {raster_name}")
        continue
    
    params = {
        'INPUT': input_path,
        'MASK': mask_layer,
        'SOURCE_CRS': None,
        'TARGET_CRS': 'EPSG:32644',
        'NODATA': nodata_val,
        'ALPHA_BAND': False,
        'CROP_TO_CUTLINE': True,
        'KEEP_RESOLUTION': True,
        'SET_RESOLUTION': False,
        'MULTITHREADING': False,
        'DATA_TYPE': 0,
        'OUTPUT': output_path
    }
    
    processing.run("gdal:cliprasterbymasklayer", params)
    iface.addRasterLayer(output_path, "clipped_" + raster_name.replace(".tif", ""))
    print(f"✅ {raster_name} (nodata={nodata_val})")

print("")
print("🎉 ALL RASTERS RE-CLIPPED!")
print("")
print("⚠ VERIFY with Identify tool:")
print("   LULC: values 0,1,2,3 (outside = 255 = transparent)")
print("   Change: values 0,1,2 (outside = 255 = transparent)")
print("   Strat: values 1,4,5 (outside = 0 = transparent)")
print("   NDVI Trend: values 1,2,3 (outside = 0 = transparent)")
print("   Slope Class: values 1,2,3,4 (outside = 0 = transparent)")