// ============================================
// SECTION 1: BOUNDARY VALIDATION & TERRAIN
// ============================================

// 1. Load your boundary
var studyArea = ee.FeatureCollection('projects/assignment-491519/assets/Project_Boundary_UTM44N');
Map.centerObject(studyArea, 13);

// 2. Print area to verify
var areaHa = studyArea.geometry().area().divide(10000);
print('✅ Area (hectares):', areaHa);

// 3. Load SRTM DEM (30m elevation data from NASA)
var dem = ee.Image('USGS/SRTMGL1_003').clip(studyArea);

// 4. Calculate slope and aspect from DEM
var slope = ee.Terrain.slope(dem);
var aspect = ee.Terrain.aspect(dem);
var hillshade = ee.Terrain.hillshade(dem);

// 5. Get elevation statistics
var demStats = dem.reduceRegion({
  reducer: ee.Reducer.min().combine(ee.Reducer.max(), '', true)
                          .combine(ee.Reducer.mean(), '', true),
  geometry: studyArea.geometry(),
  scale: 30,
  maxPixels: 1e13
});
print('📊 Elevation Stats (meters):', demStats);

// 6. Get slope statistics
var slopeStats = slope.reduceRegion({
  reducer: ee.Reducer.min().combine(ee.Reducer.max(), '', true)
                          .combine(ee.Reducer.mean(), '', true),
  geometry: studyArea.geometry(),
  scale: 30,
  maxPixels: 1e13
});
print('📊 Slope Stats (degrees):', slopeStats);

// 7. Display on map
Map.addLayer(studyArea, {color: 'red'}, 'Boundary');

Map.addLayer(dem, {
  min: 300, max: 600,
  palette: ['#2b83ba','#abdda4','#ffffbf','#fdae61','#d7191c']
}, 'DEM (elevation)');

Map.addLayer(hillshade.clip(studyArea), {min: 0, max: 255}, 'Hillshade', false);

Map.addLayer(slope.clip(studyArea), {
  min: 0, max: 30,
  palette: ['#00ff00','#ffff00','#ff8800','#ff0000','#8b0000']
}, 'Slope (degrees)');

print('✅ Section 1 Part 1 loaded — check Layers panel on map!');


// ============================================
// SECTION 1 PART 2: SLOPE CLASSES + CHECKS
// ============================================

// 8. Classify slope into categories
var slopeClass = ee.Image(1)
    .where(slope.gte(2).and(slope.lt(5)), 2)    // Gentle
    .where(slope.gte(5).and(slope.lt(10)), 3)   // Moderate
    .where(slope.gte(10), 4)                      // Moderately Steep
    .clip(studyArea)
    .rename('slope_class');
// Class 1 = Flat (0-2°), 2 = Gentle (2-5°), 3 = Moderate (5-10°), 4 = Mod. Steep (10-12°)

// Show slope classification on map
Map.addLayer(slopeClass, {
  min: 1, max: 4,
  palette: ['#2b83ba', '#abdda4', '#fdae61', '#d7191c']
}, 'Slope Classes');

// Calculate area for each slope class
var slopeAreaStats = ee.Image.pixelArea().addBands(slopeClass).reduceRegion({
  reducer: ee.Reducer.sum().group({
    groupField: 1,
    groupName: 'slope_class'
  }),
  geometry: studyArea.geometry(),
  scale: 30,
  maxPixels: 1e13
});
print('📊 Slope Class Areas (sq.m):', slopeAreaStats);
print('   1=Flat(0-2°), 2=Gentle(2-5°), 3=Moderate(5-10°), 4=Mod.Steep(10-12°)');

// ============================================
// 9. PROTECTED AREA CHECK (WDPA)
// ============================================
var wdpa = ee.FeatureCollection('WCMC/WDPA/current/polygons');
var protectedAreas = wdpa.filterBounds(studyArea.geometry());
print('🛡️ Protected Areas overlapping site:', protectedAreas.size());
print('   ✅ PASS if = 0');

// Show any nearby protected areas (within 50km buffer)
var buffer50km = studyArea.geometry().buffer(50000);
var nearbyPA = wdpa.filterBounds(buffer50km);
print('🛡️ Protected Areas within 50km:', nearbyPA.size());
Map.addLayer(nearbyPA, {color: 'FF00FF'}, 'Nearby Protected Areas (50km)', false);

// ============================================
// 10. TREE COVER CHECK (Hansen — Non-Forest Proof)
// ============================================
var hansen = ee.Image('UMD/hansen/global_forest_change_2023_v1_11');
var treecover2000 = hansen.select('treecover2000').clip(studyArea);

var meanTreeCover = treecover2000.reduceRegion({
  reducer: ee.Reducer.mean(),
  geometry: studyArea.geometry(),
  scale: 30,
  maxPixels: 1e13
});
print('🌳 Mean Tree Cover in 2000 (%):', meanTreeCover.get('treecover2000'));
print('   ✅ PASS if < 15% (Non-Forest per FSI definition)');

Map.addLayer(treecover2000, {min: 0, max: 30, palette: ['white', 'green']}, 
  'Tree Cover 2000 (Hansen)', false);

// ============================================
// 11. EXPORT TO GOOGLE DRIVE
// ============================================
// These will appear in your Tasks tab — click RUN on each

Export.image.toDrive({
  image: dem,
  description: 'DEM_SRTM_30m',
  folder: 'AFOLU_Assessment',
  region: studyArea.geometry(),
  scale: 30,
  crs: 'EPSG:32644',
  maxPixels: 1e13
});

Export.image.toDrive({
  image: slope.clip(studyArea),
  description: 'Slope_Degrees',
  folder: 'AFOLU_Assessment',
  region: studyArea.geometry(),
  scale: 30,
  crs: 'EPSG:32644',
  maxPixels: 1e13
});

Export.image.toDrive({
  image: slopeClass,
  description: 'Slope_Classification',
  folder: 'AFOLU_Assessment',
  region: studyArea.geometry(),
  scale: 30,
  crs: 'EPSG:32644',
  maxPixels: 1e13
});

Export.image.toDrive({
  image: hillshade.clip(studyArea),
  description: 'Hillshade',
  folder: 'AFOLU_Assessment',
  region: studyArea.geometry(),
  scale: 30,
  crs: 'EPSG:32644',
  maxPixels: 1e13
});

print('');
print('✅ Section 1 COMPLETE!');
print('📦 Go to TASKS tab (orange tab, top-right) and click RUN on each export');
print('   Files will save to Google Drive → AFOLU_Assessment folder');


