# VNV GIS Associate Technical Assessment

GIS and Remote Sensing screening study for an AFOLU carbon project site at **Kunukuntla, Owk Mandal, Kurnool District, Andhra Pradesh**.

## Summary

This repository contains a complete geospatial screening package for a prospective AFOLU carbon project site. The assessment covers:

- project boundary validation
- terrain screening using DEM
- historical LULC classification for 2016 and 2026
- change detection
- NDVI trend analysis for 2016–2025
- project stratification
- technical screening documentation

The study area covers **~1,600 hectares** and is presented as a **screening-level assessment** based on remote sensing and GIS inputs. The report clearly states that **field verification is still required before formal eligibility confirmation**.

## Study Area

- **Site:** Kunukuntla
- **Mandal:** Owk
- **District:** Kurnool
- **State:** Andhra Pradesh
- **Centroid:** 15.2359°N, 78.0118°E
- **Area:** ~1,600 ha

## Key Findings

- The site is dominated by **sparse vegetation** and **open scrubland**.
- Random Forest classification achieved:
  - **90.1% overall accuracy** for 2016
  - **90.9% overall accuracy** for 2026
- NDVI trend from 2016 to 2025 was **near flat**, with a slope of about **+0.0013 NDVI/year**.
- Stratification produced **three management zones**:
  - priority restoration
  - enhancement
  - conservation

## Repository Structure

```text
.
├── Charts/
├── clipped/
├── CSV/
├── Data/
├── Documents/
├── Maps/
├── Scripts/
└── Kunukuntla.qgz
```

### Folder Details

**Charts/**  
NDVI trend charts and summary plots.

**clipped/**  
Processed raster outputs clipped to the project boundary.

**CSV/**  
Tabular NDVI time-series output.

**Data/**  
Input datasets used in the assessment, including shapefiles and TIFF rasters.

**Documents/**  
Technical screening note, supporting notes, and report exports.

**Maps/**  
Printable map outputs for each section of the assessment.

**Scripts/**  
Google Earth Engine and Python scripts used for the workflow.

## Methodology

### 1. Boundary and terrain screening
- Boundary prepared in GIS and validated for geometry issues.
- DEM-based terrain screening used to examine slope and relief.
- Spatial integrity checks were performed before analysis.

### 2. Historical LULC assessment
- Supervised Random Forest classification was applied for **2016** and **2026**.
- Input features included spectral bands and derived indices.
- Accuracy was assessed using a train-test split and confusion matrix.

### 3. NDVI trend analysis
- Annual NDVI composites were generated from Landsat imagery for **2016–2025**.
- A pixel-wise linear trend was calculated.
- Trend output was used to interpret vegetation stability and change.

### 4. Stratification
- LULC, NDVI vigor, and slope were combined to create management strata.
- The final strata support restoration planning and prioritization.

## Tools Used

- Google Earth Engine
- QGIS
- Python
- GeoPandas
- GDAL
- Google Earth Pro

## Main Outputs

- Validated project boundary map
- Terrain and slope maps
- LULC maps for 2016 and 2026
- Change detection map
- NDVI trend map and charts
- Stratification map
- Technical screening note

## Eligibility Note

This repository presents a **screening-level eligibility assessment** for a prospective AFOLU carbon project. The results support further review, but they do **not** replace field surveys, legal checks, or methodology-specific validation work required for formal carbon project development.

## Limitations

- Remote sensing output cannot fully replace ground truth.
- Wetland and forest checks should be confirmed with site visits and authority records.
- NDVI trends are useful for screening but do not prove additionality on their own.
- Small-area change estimates may be affected by 30 m pixel resolution and edge effects.

## How to Use

1. Open the QGIS project file: `Kunukuntla.qgz`
2. Review the maps in the `Maps/` folder
3. Check the technical note in `Documents/`
4. Inspect the GEE and Python scripts in `Scripts/`
5. Review the raster and vector inputs in `Data/`
