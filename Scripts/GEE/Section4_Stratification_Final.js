// ============================================================
// SECTION 4: STRATIFICATION FOR CARBON PROJECT PLANNING
// Multi-Factor: RF-LULC × NDVI Vigor × Slope
// Site: Kunukuntla, Owk Mandal, Kurnool District, AP
// Author: Denish M | April 2026
// ============================================================

// 1. LOAD BOUNDARY
var studyArea = ee.FeatureCollection('projects/assignment-491519/assets/Project_Boundary_UTM44N');
Map.centerObject(studyArea, 13);

// 2. LANDSAT PREPARATION
function prepLandsat(image) {
  var optical = image.select('SR_B.').multiply(0.0000275).add(-0.2);
  var qa = image.select('QA_PIXEL');
  var mask = qa.bitwiseAnd(1 << 3).or(qa.bitwiseAnd(1 << 4)).not();
  return image.addBands(optical, null, true).updateMask(mask);
}

// 3. LOAD 2026 COMPOSITE
var landsat2026 = ee.ImageCollection('LANDSAT/LC08/C02/T1_L2')
    .filterBounds(studyArea.geometry())
    .filterDate('2025-10-01', '2026-03-31')
    .filter(ee.Filter.lt('CLOUD_COVER', 15))
    .map(prepLandsat)
    .merge(
      ee.ImageCollection('LANDSAT/LC09/C02/T1_L2')
      .filterBounds(studyArea.geometry())
      .filterDate('2025-10-01', '2026-03-31')
      .filter(ee.Filter.lt('CLOUD_COVER', 15))
      .map(prepLandsat)
    );

var composite2026 = landsat2026.median().clip(studyArea);
var ndvi2026 = composite2026.normalizedDifference(['SR_B5','SR_B4']).rename('NDVI');
var ndwi2026 = composite2026.normalizedDifference(['SR_B3','SR_B5']).rename('NDWI');
var savi2026 = composite2026.expression('((NIR-RED)/(NIR+RED+0.5))*1.5',
  {NIR: composite2026.select('SR_B5'), RED: composite2026.select('SR_B4')}).rename('SAVI');
var bsi2026 = composite2026.expression('((SWIR+RED)-(NIR+BLUE))/((SWIR+RED)+(NIR+BLUE))',
  {SWIR: composite2026.select('SR_B6'), RED: composite2026.select('SR_B4'),
   NIR: composite2026.select('SR_B5'), BLUE: composite2026.select('SR_B2')}).rename('BSI');

var input2026 = composite2026.select(['SR_B2','SR_B3','SR_B4','SR_B5','SR_B6','SR_B7'])
    .addBands(ndvi2026).addBands(ndwi2026).addBands(savi2026).addBands(bsi2026);
var bands = ['SR_B2','SR_B3','SR_B4','SR_B5','SR_B6','SR_B7','NDVI','NDWI','SAVI','BSI'];

// ============================================================
// FACTOR 1: LULC from Random Forest (10 spectral features)
// ============================================================
var autoB = ndvi2026.lt(0.15).selfMask().stratifiedSample({
  numPoints:80, region:studyArea.geometry(), scale:30, seed:42, geometries:true
}).map(function(f){return f.set('landcover',0);});
var autoS = ndvi2026.gte(0.15).and(ndvi2026.lt(0.20)).selfMask().stratifiedSample({
  numPoints:80, region:studyArea.geometry(), scale:30, seed:42, geometries:true
}).map(function(f){return f.set('landcover',1);});
var autoO = ndvi2026.gte(0.20).and(ndvi2026.lt(0.30)).selfMask().stratifiedSample({
  numPoints:80, region:studyArea.geometry(), scale:30, seed:42, geometries:true
}).map(function(f){return f.set('landcover',2);});
var autoD = ndvi2026.gte(0.30).selfMask().stratifiedSample({
  numPoints:40, region:studyArea.geometry(), scale:30, seed:42, geometries:true
}).map(function(f){return f.set('landcover',3);});

var trainAll = autoB.merge(autoS).merge(autoO).merge(autoD);
var td = input2026.select(bands).sampleRegions({
  collection: trainAll, properties: ['landcover'], scale: 30});
var rfClassifier = ee.Classifier.smileRandomForest(150).train({
  features: td, classProperty: 'landcover', inputProperties: bands});
var lulc = input2026.select(bands).classify(rfClassifier).rename('lulc');

// LULC areas
var lulcStats = ee.Image.pixelArea().addBands(lulc).reduceRegion({
  reducer: ee.Reducer.sum().group({groupField:1, groupName:'class'}),
  geometry: studyArea.geometry(), scale: 30, maxPixels: 1e13});
print('===== LULC AREAS (RF Classification) =====');
print('0=Bare, 1=Sparse, 2=Open Scrub, 3=Dense Scrub');
print(lulcStats);

// ============================================================
// FACTOR 2: NDVI Vigor Category
// ============================================================
var ndviCat = ee.Image(0)
    .where(ndvi2026.lt(0.15), 0)
    .where(ndvi2026.gte(0.15).and(ndvi2026.lt(0.25)), 1)
    .where(ndvi2026.gte(0.25), 2)
    .clip(studyArea).rename('ndvi_cat');

var ndviCatStats = ee.Image.pixelArea().addBands(ndviCat).reduceRegion({
  reducer: ee.Reducer.sum().group({groupField:1, groupName:'ndvi_cat'}),
  geometry: studyArea.geometry(), scale: 30, maxPixels: 1e13});
print('');
print('===== NDVI VIGOR AREAS =====');
print('0=Low(<0.15), 1=Medium(0.15-0.25), 2=High(>0.25)');
print(ndviCatStats);

// ============================================================
// FACTOR 3: Slope Category
// ============================================================
var slope = ee.Terrain.slope(ee.Image('USGS/SRTMGL1_003')).clip(studyArea);
var slopeCat = ee.Image(0)
    .where(slope.lt(5), 0)
    .where(slope.gte(5).and(slope.lt(15)), 1)
    .where(slope.gte(15), 2)
    .clip(studyArea).rename('slope_cat');

var slopeCatStats = ee.Image.pixelArea().addBands(slopeCat).reduceRegion({
  reducer: ee.Reducer.sum().group({groupField:1, groupName:'slope_cat'}),
  geometry: studyArea.geometry(), scale: 30, maxPixels: 1e13});
print('');
print('===== SLOPE CATEGORY AREAS =====');
print('0=Flat(<5°), 1=Moderate(5-15°), 2=Steep(>15°)');
print(slopeCatStats);

// ============================================================
// COMBINE INTO STRATA
// ============================================================
// Logic:
// Stratum 1: Priority Restoration — Bare/Sparse + Low/Med NDVI
// Stratum 2: Natural Recovery — Bare/Sparse + High NDVI
// Stratum 3: Secondary Restoration — Open Scrub + Low NDVI
// Stratum 4: Enhancement Zone — Open Scrub + Med/High NDVI
// Stratum 5: Protection Zone — Dense Scrub (any NDVI/slope)

var finalStrata = ee.Image(0)
    .where(lulc.lte(1).and(ndviCat.lte(1)), 1)
    .where(lulc.lte(1).and(ndviCat.eq(2)), 2)
    .where(lulc.eq(2).and(ndviCat.eq(0)), 3)
    .where(lulc.eq(2).and(ndviCat.gte(1)), 4)
    .where(lulc.eq(3), 5)
    .clip(studyArea).rename('stratum');

// Strata areas
var strataStats = ee.Image.pixelArea().addBands(finalStrata).reduceRegion({
  reducer: ee.Reducer.sum().group({groupField:1, groupName:'stratum'}),
  geometry: studyArea.geometry(), scale: 30, maxPixels: 1e13});
print('');
print('===== STRATIFICATION AREAS =====');
print('1=Priority Restoration');
print('2=Natural Recovery');
print('3=Secondary Restoration');
print('4=Enhancement Zone');
print('5=Protection Zone');
print(strataStats);

// ============================================================
// DISPLAY
// ============================================================
Map.addLayer(lulc, {min:0, max:3,
  palette:['#8B4513','#D2B48C','#9ACD32','#228B22']}, 'Factor: LULC (RF)');
Map.addLayer(ndviCat, {min:0, max:2,
  palette:['#FF6347','#FFFF00','#228B22']}, 'Factor: NDVI Vigor', false);
Map.addLayer(slopeCat, {min:0, max:2,
  palette:['#2b83ba','#ffffbf','#d7191c']}, 'Factor: Slope', false);
Map.addLayer(finalStrata, {min:1, max:5,
  palette:['#8B0000','#FF6347','#FFD700','#90EE90','#006400']}, 'Stratification Map');
Map.addLayer(studyArea, {color:'red'}, 'Boundary');

// ============================================================
// CARBON PROJECT INFO
// ============================================================
print('');
print('===== STRATIFICATION TABLE =====');
print('Stratum 1: Priority Restoration — Bare/Sparse + Low/Med NDVI — Active planting');
print('Stratum 2: Natural Recovery — Bare/Sparse + High NDVI — Assisted regeneration');
print('Stratum 3: Secondary Restoration — Open Scrub + Low NDVI — Enrichment planting');
print('Stratum 4: Enhancement Zone — Open Scrub + Med/High NDVI — Protection + enrichment');
print('Stratum 5: Protection Zone — Dense Scrub — Strict protection');
print('');
print('Applicable Methodology: VCS VM0047 (ARR)');

// ============================================================
// EXPORT
// ============================================================
Export.image.toDrive({image: finalStrata, description: 'Stratification_Map_FINAL',
  folder: 'AFOLU_Assessment', region: studyArea.geometry(), scale:30, crs:'EPSG:32644', maxPixels:1e13});

print('');
print('✅ SECTION 4 COMPLETE');
print('📦 Run 1 export in Tasks tab');
print('💾 SAVE THIS SCRIPT');