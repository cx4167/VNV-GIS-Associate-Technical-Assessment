// ============================================================
// SECTION 3: NDVI TIME-SERIES TREND ANALYSIS (2016-2025)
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

// 3. COMPUTE ANNUAL NDVI (post-monsoon Oct-Mar, 10 years)
var years = ee.List.sequence(2016, 2025);

var annualNDVI = years.map(function(year) {
  year = ee.Number(year);
  var start = ee.Date.fromYMD(year, 10, 1);
  var end = ee.Date.fromYMD(year.add(1), 3, 31);
  
  var l8 = ee.ImageCollection('LANDSAT/LC08/C02/T1_L2')
      .filterBounds(studyArea.geometry()).filterDate(start, end)
      .filter(ee.Filter.lt('CLOUD_COVER', 20)).map(prepLandsat);
  var l9 = ee.ImageCollection('LANDSAT/LC09/C02/T1_L2')
      .filterBounds(studyArea.geometry()).filterDate(start, end)
      .filter(ee.Filter.lt('CLOUD_COVER', 20)).map(prepLandsat);
  
  var merged = l8.merge(l9);
  var ndvi = merged.median().clip(studyArea)
      .normalizedDifference(['SR_B5','SR_B4']).rename('NDVI');
  
  var stats = ndvi.reduceRegion({
    reducer: ee.Reducer.mean().combine(ee.Reducer.min(), '', true)
                              .combine(ee.Reducer.max(), '', true),
    geometry: studyArea.geometry(), scale: 30, maxPixels: 1e13
  });
  
  return ee.Feature(null, {
    'year': year,
    'mean_ndvi': stats.get('NDVI_mean'),
    'min_ndvi': stats.get('NDVI_min'),
    'max_ndvi': stats.get('NDVI_max'),
    'scenes': merged.size()
  });
});

var ndviFC = ee.FeatureCollection(annualNDVI);
print('===== NDVI TIME SERIES DATA =====');
print(ndviFC);

// 4. CHARTS
var meanChart = ui.Chart.feature.byFeature(ndviFC, 'year', 'mean_ndvi')
    .setChartType('LineChart')
    .setOptions({
      title: 'Mean NDVI Time Series (2016-2025) — Kunukuntla AFOLU Site',
      hAxis: {title: 'Year', format: '####'},
      vAxis: {title: 'Mean NDVI', minValue: 0.1, maxValue: 0.3},
      lineWidth: 3, pointSize: 7, colors: ['#228B22'],
      legend: {position: 'none'},
      trendlines: {0: {type:'linear', color:'#FF0000', lineWidth:2, opacity:0.6, showR2:true, visibleInLegend:true}}
    });
print(meanChart);

var rangeChart = ui.Chart.feature.byFeature(ndviFC, 'year', ['min_ndvi','mean_ndvi','max_ndvi'])
    .setChartType('LineChart')
    .setOptions({
      title: 'NDVI Range (Min / Mean / Max) — 2016-2025',
      hAxis: {title: 'Year', format: '####'},
      vAxis: {title: 'NDVI'},
      lineWidth: 2, pointSize: 4,
      colors: ['#FF6347','#228B22','#1E90FF'],
      legend: {position: 'bottom'}
    });
print(rangeChart);

// 5. OVERALL LINEAR TREND
var trend = ndviFC.reduceColumns({
  reducer: ee.Reducer.linearFit(),
  selectors: ['year', 'mean_ndvi']
});
print('');
print('===== OVERALL NDVI TREND =====');
print('Slope (NDVI/year):', trend.get('scale'));
print('Intercept:', trend.get('offset'));
print('Positive = improvement | Negative = degradation');

// 6. PIXEL-WISE NDVI TREND MAP
var ndviStack = ee.ImageCollection(years.map(function(year) {
  year = ee.Number(year);
  var start = ee.Date.fromYMD(year, 10, 1);
  var end = ee.Date.fromYMD(year.add(1), 3, 31);
  var l8 = ee.ImageCollection('LANDSAT/LC08/C02/T1_L2')
      .filterBounds(studyArea.geometry()).filterDate(start, end)
      .filter(ee.Filter.lt('CLOUD_COVER', 20)).map(prepLandsat);
  var l9 = ee.ImageCollection('LANDSAT/LC09/C02/T1_L2')
      .filterBounds(studyArea.geometry()).filterDate(start, end)
      .filter(ee.Filter.lt('CLOUD_COVER', 20)).map(prepLandsat);
  var ndvi = l8.merge(l9).median().clip(studyArea)
      .normalizedDifference(['SR_B5','SR_B4']).rename('NDVI');
  return ndvi.addBands(ee.Image.constant(year).rename('year').toFloat());
}));

var linearFit = ndviStack.select(['year','NDVI']).reduce(ee.Reducer.linearFit());
var ndviSlope = linearFit.select('scale').rename('ndvi_slope');

// 7. CLASSIFY TREND
var ndviTrend = ee.Image(0)
    .where(ndviSlope.lt(-0.005), 1)
    .where(ndviSlope.gte(-0.005).and(ndviSlope.lte(0.005)), 2)
    .where(ndviSlope.gt(0.005), 3)
    .clip(studyArea).rename('ndvi_trend');

// 8. TREND AREA STATISTICS
var trendStats = ee.Image.pixelArea().addBands(ndviTrend).reduceRegion({
  reducer: ee.Reducer.sum().group({groupField:1, groupName:'trend'}),
  geometry: studyArea.geometry(), scale: 30, maxPixels: 1e13
});
print('');
print('===== NDVI TREND AREAS =====');
print('1=Degradation (<-0.005/yr), 2=Stable, 3=Improvement (>+0.005/yr)');
print(trendStats);

// 9. DISPLAY
Map.addLayer(ndviSlope, {min:-0.015, max:0.015,
  palette:['#d73027','#f46d43','#ffffbf','#a6d96a','#1a9850']}, 'NDVI Slope (per year)');
Map.addLayer(ndviTrend, {min:1, max:3,
  palette:['#FF0000','#FFFF00','#00CC00']}, 'NDVI Trend (Deg/Stable/Imp)');
Map.addLayer(studyArea, {color:'red'}, 'Boundary');

// 10. EXPORT
Export.image.toDrive({image: ndviSlope.toFloat(), description: 'NDVI_Slope_PerYear',
  folder: 'AFOLU_Assessment', region: studyArea.geometry(), scale:30, crs:'EPSG:32644', maxPixels:1e13});
Export.image.toDrive({image: ndviTrend, description: 'NDVI_Trend_Classification',
  folder: 'AFOLU_Assessment', region: studyArea.geometry(), scale:30, crs:'EPSG:32644', maxPixels:1e13});
Export.table.toDrive({collection: ndviFC, description: 'NDVI_TimeSeries_CSV',
  folder: 'AFOLU_Assessment', fileFormat: 'CSV'});

print('');
print('✅ SECTION 3 COMPLETE');
print('📦 Run 3 exports in Tasks tab');
print('📊 Right-click charts → Save as PNG');
print('💾 SAVE THIS SCRIPT');