// ============================================================
// SECTION 2: LULC CLASSIFICATION & ELIGIBILITY CHECK
// Consistent Hybrid Method: Manual Visual + NDVI-Stratified
// Site: Kunukuntla, Owk Mandal, Kurnool District, AP
// Author: Denish M | April 2026
// ============================================================
// GEOMETRY IMPORTS REQUIRED (8 total):
// 2016: bare, sparse, open_scrub, dense_scrub
// 2026: bare_2026, sparse_2026, open_scrub_2026, dense_scrub_2026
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

// 3. LOAD IMAGERY
var landsat2016 = ee.ImageCollection('LANDSAT/LC08/C02/T1_L2')
    .filterBounds(studyArea.geometry())
    .filterDate('2016-10-01', '2017-03-31')
    .filter(ee.Filter.lt('CLOUD_COVER', 15))
    .map(prepLandsat);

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

print('📸 Landsat 2016 scenes:', landsat2016.size());
print('📸 Landsat 2025/26 scenes:', landsat2026.size());

// 4. COMPOSITES + SPECTRAL INDICES
function addIndices(image) {
  var ndvi = image.normalizedDifference(['SR_B5','SR_B4']).rename('NDVI');
  var ndwi = image.normalizedDifference(['SR_B3','SR_B5']).rename('NDWI');
  var savi = image.expression('((NIR-RED)/(NIR+RED+0.5))*1.5',
    {NIR: image.select('SR_B5'), RED: image.select('SR_B4')}).rename('SAVI');
  var bsi = image.expression('((SWIR+RED)-(NIR+BLUE))/((SWIR+RED)+(NIR+BLUE))',
    {SWIR: image.select('SR_B6'), RED: image.select('SR_B4'),
     NIR: image.select('SR_B5'), BLUE: image.select('SR_B2')}).rename('BSI');
  return image.addBands([ndvi, ndwi, savi, bsi]);
}

var composite2016 = addIndices(landsat2016.median().clip(studyArea));
var composite2026 = addIndices(landsat2026.median().clip(studyArea));

var bands = ['SR_B2','SR_B3','SR_B4','SR_B5','SR_B6','SR_B7','NDVI','NDWI','SAVI','BSI'];
var ndvi2016 = composite2016.select('NDVI');
var ndvi2026 = composite2026.select('NDVI');

// 5. DISPLAY BASE LAYERS
Map.addLayer(composite2016, {bands:['SR_B4','SR_B3','SR_B2'], min:0, max:0.3}, '2016 True Color');
Map.addLayer(composite2026, {bands:['SR_B4','SR_B3','SR_B2'], min:0, max:0.3}, '2026 True Color');
var ndviVis = {min:0, max:0.5, palette:['#8B4513','#D2B48C','#FFFF00','#9ACD32','#228B22']};
Map.addLayer(ndvi2016, ndviVis, 'NDVI 2016');
Map.addLayer(ndvi2026, ndviVis, 'NDVI 2026');

// ============================================================
// 6. HYBRID TRAINING — 2016
//    Manual visual (62 pts) + NDVI-stratified supplement (280 pts)
// ============================================================
var manual2016 = bare.map(function(f) { return f.set('landcover', 0); })
    .merge(sparse.map(function(f) { return f.set('landcover', 1); }))
    .merge(open_scrub.map(function(f) { return f.set('landcover', 2); }))
    .merge(dense_scrub.map(function(f) { return f.set('landcover', 3); }));

var auto16B = ndvi2016.lt(0.15).selfMask().stratifiedSample({
  numPoints:80, region:studyArea.geometry(), scale:30, seed:42, geometries:true
}).map(function(f){return f.set('landcover',0);});
var auto16S = ndvi2016.gte(0.15).and(ndvi2016.lt(0.20)).selfMask().stratifiedSample({
  numPoints:80, region:studyArea.geometry(), scale:30, seed:42, geometries:true
}).map(function(f){return f.set('landcover',1);});
var auto16O = ndvi2016.gte(0.20).and(ndvi2016.lt(0.30)).selfMask().stratifiedSample({
  numPoints:80, region:studyArea.geometry(), scale:30, seed:42, geometries:true
}).map(function(f){return f.set('landcover',2);});
var auto16D = ndvi2016.gte(0.30).selfMask().stratifiedSample({
  numPoints:40, region:studyArea.geometry(), scale:30, seed:42, geometries:true
}).map(function(f){return f.set('landcover',3);});

var hybrid2016 = manual2016.merge(auto16B).merge(auto16S).merge(auto16O).merge(auto16D);
print('👤 2016 Manual:', manual2016.size());
print('📊 2016 Hybrid total:', hybrid2016.size());

// ============================================================
// 7. HYBRID TRAINING — 2026
//    Manual visual (48 pts) + NDVI-stratified supplement (280 pts)
// ============================================================
var manual2026 = bare_2026.map(function(f) { return f.set('landcover', 0); })
    .merge(sparse_2026.map(function(f) { return f.set('landcover', 1); }))
    .merge(open_scrub_2026.map(function(f) { return f.set('landcover', 2); }))
    .merge(dense_scrub_2026.map(function(f) { return f.set('landcover', 3); }));

var auto26B = ndvi2026.lt(0.15).selfMask().stratifiedSample({
  numPoints:80, region:studyArea.geometry(), scale:30, seed:42, geometries:true
}).map(function(f){return f.set('landcover',0);});
var auto26S = ndvi2026.gte(0.15).and(ndvi2026.lt(0.20)).selfMask().stratifiedSample({
  numPoints:80, region:studyArea.geometry(), scale:30, seed:42, geometries:true
}).map(function(f){return f.set('landcover',1);});
var auto26O = ndvi2026.gte(0.20).and(ndvi2026.lt(0.30)).selfMask().stratifiedSample({
  numPoints:80, region:studyArea.geometry(), scale:30, seed:42, geometries:true
}).map(function(f){return f.set('landcover',2);});
var auto26D = ndvi2026.gte(0.30).selfMask().stratifiedSample({
  numPoints:40, region:studyArea.geometry(), scale:30, seed:42, geometries:true
}).map(function(f){return f.set('landcover',3);});

var hybrid2026 = manual2026.merge(auto26B).merge(auto26S).merge(auto26O).merge(auto26D);
print('👤 2026 Manual:', manual2026.size());
print('📊 2026 Hybrid total:', hybrid2026.size());

// ============================================================
// 8. CLASSIFY 2016
// ============================================================
var td2016 = composite2016.select(bands).sampleRegions({
  collection: hybrid2016, properties: ['landcover'], scale: 30});
var sp2016 = td2016.randomColumn('random', 42);
var trn2016 = sp2016.filter(ee.Filter.lt('random', 0.7));
var tst2016 = sp2016.filter(ee.Filter.gte('random', 0.7));

var rf2016 = ee.Classifier.smileRandomForest(150).train({
  features: trn2016, classProperty: 'landcover', inputProperties: bands});
var classified2016 = composite2016.select(bands).classify(rf2016);

var v2016 = tst2016.classify(rf2016);
var cm2016 = v2016.errorMatrix('landcover', 'classification');
print('');
print('===== 2016 ACCURACY =====');
print('Confusion Matrix:', cm2016);
print('Overall Accuracy:', cm2016.accuracy());
print('Kappa:', cm2016.kappa());
print('Producers Accuracy:', cm2016.producersAccuracy());
print('Consumers Accuracy:', cm2016.consumersAccuracy());

var areas2016 = ee.Image.pixelArea().addBands(classified2016).reduceRegion({
  reducer: ee.Reducer.sum().group({groupField:1, groupName:'class'}),
  geometry: studyArea.geometry(), scale: 30, maxPixels: 1e13});
print('===== 2016 AREAS =====');
print('0=Bare, 1=Sparse, 2=Open Scrub, 3=Dense Scrub');
print(areas2016);

// ============================================================
// 9. CLASSIFY 2026
// ============================================================
var td2026 = composite2026.select(bands).sampleRegions({
  collection: hybrid2026, properties: ['landcover'], scale: 30});
var sp2026 = td2026.randomColumn('random', 42);
var trn2026 = sp2026.filter(ee.Filter.lt('random', 0.7));
var tst2026 = sp2026.filter(ee.Filter.gte('random', 0.7));

var rf2026 = ee.Classifier.smileRandomForest(150).train({
  features: trn2026, classProperty: 'landcover', inputProperties: bands});
var classified2026 = composite2026.select(bands).classify(rf2026);

var v2026 = tst2026.classify(rf2026);
var cm2026 = v2026.errorMatrix('landcover', 'classification');
print('');
print('===== 2026 ACCURACY =====');
print('Confusion Matrix:', cm2026);
print('Overall Accuracy:', cm2026.accuracy());
print('Kappa:', cm2026.kappa());
print('Producers Accuracy:', cm2026.producersAccuracy());
print('Consumers Accuracy:', cm2026.consumersAccuracy());

var areas2026 = ee.Image.pixelArea().addBands(classified2026).reduceRegion({
  reducer: ee.Reducer.sum().group({groupField:1, groupName:'class'}),
  geometry: studyArea.geometry(), scale: 30, maxPixels: 1e13});
print('===== 2026 AREAS =====');
print(areas2026);

// ============================================================
// 10. CHANGE DETECTION
// ============================================================
var change = classified2026.subtract(classified2016);
var changeMap = ee.Image(0)
    .where(change.lt(0), 1).where(change.eq(0), 0).where(change.gt(0), 2)
    .clip(studyArea).rename('change_class');

var changeStats = ee.Image.pixelArea().addBands(changeMap).reduceRegion({
  reducer: ee.Reducer.sum().group({groupField:1, groupName:'change'}),
  geometry: studyArea.geometry(), scale: 30, maxPixels: 1e13});
print('');
print('===== CHANGE DETECTION =====');
print('0=No Change, 1=Degradation, 2=Improvement');
print(changeStats);

// ============================================================
// 11. ELIGIBILITY CHECKS
// ============================================================
var wetland = composite2026.select('NDWI').gt(0.3).multiply(ee.Image.pixelArea()).reduceRegion({
  reducer: ee.Reducer.sum(), geometry: studyArea.geometry(), scale: 30, maxPixels: 1e13});
print('');
print('===== ELIGIBILITY =====');
print('🌊 Wetland (sq.m):', wetland.get('NDWI'));

var clearing = classified2016.eq(3).and(classified2026.lte(1))
    .multiply(ee.Image.pixelArea()).reduceRegion({
  reducer: ee.Reducer.sum(), geometry: studyArea.geometry(), scale: 30, maxPixels: 1e13});
print('🌳 Native clearing (sq.m):', clearing);

// ============================================================
// 12. DISPLAY
// ============================================================
var lulcPalette = ['#8B4513','#D2B48C','#9ACD32','#228B22'];
Map.addLayer(classified2016, {min:0, max:3, palette:lulcPalette}, 'LULC 2016');
Map.addLayer(classified2026, {min:0, max:3, palette:lulcPalette}, 'LULC 2026');
Map.addLayer(changeMap, {min:0, max:2, palette:['white','red','green']}, 'Change Detection');
Map.addLayer(studyArea, {color:'red'}, 'Boundary');

// ============================================================
// 13. EXPORT
// ============================================================
Export.image.toDrive({image: classified2016, description: 'LULC_2016_FINAL',
  folder: 'AFOLU_Assessment', region: studyArea.geometry(), scale:30, crs:'EPSG:32644', maxPixels:1e13});
Export.image.toDrive({image: classified2026, description: 'LULC_2026_FINAL',
  folder: 'AFOLU_Assessment', region: studyArea.geometry(), scale:30, crs:'EPSG:32644', maxPixels:1e13});
Export.image.toDrive({image: changeMap, description: 'Change_Detection_FINAL',
  folder: 'AFOLU_Assessment', region: studyArea.geometry(), scale:30, crs:'EPSG:32644', maxPixels:1e13});
Export.image.toDrive({image: ndvi2016.toFloat(), description: 'NDVI_2016',
  folder: 'AFOLU_Assessment', region: studyArea.geometry(), scale:30, crs:'EPSG:32644', maxPixels:1e13});
Export.image.toDrive({image: ndvi2026.toFloat(), description: 'NDVI_2026',
  folder: 'AFOLU_Assessment', region: studyArea.geometry(), scale:30, crs:'EPSG:32644', maxPixels:1e13});

print('');
print('✅ SECTION 2 COMPLETE — Consistent Hybrid Method');
print('   2016: 62 manual + 280 auto = hybrid');
print('   2026: 48 manual + 280 auto = hybrid');
print('📦 Run 5 exports in Tasks tab');
print('💾 SAVE THIS SCRIPT!');