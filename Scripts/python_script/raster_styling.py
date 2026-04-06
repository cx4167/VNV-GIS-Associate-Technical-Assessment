from qgis.core import (QgsRasterLayer, QgsPalettedRasterRenderer,
                        QgsProject, QgsColorRampShader, QgsSingleBandPseudoColorRenderer,
                        QgsRasterShader)
from PyQt5.QtGui import QColor

folder = "D:/VNV GIS Associate Technical Assessment/clipped/"

# ============================================
# STYLING DEFINITIONS
# ============================================

styles = {
    "clipped_LULC_2016_FINAL": {
        "type": "paletted",
        "classes": [
            (0, QColor("#8B4513"), "Bare/Barren — 199 ha (12.5%)"),
            (1, QColor("#D2B48C"), "Sparse Vegetation — 881 ha (55.2%)"),
            (2, QColor("#9ACD32"), "Open Scrubland — 485 ha (30.4%)"),
            (3, QColor("#228B22"), "Dense Scrubland — 29 ha (1.8%)"),
        ]
    },
    "clipped_LULC_2026_FINAL": {
        "type": "paletted",
        "classes": [
            (0, QColor("#8B4513"), "Bare/Barren — 38 ha (2.4%)"),
            (1, QColor("#D2B48C"), "Sparse Vegetation — 905 ha (56.8%)"),
            (2, QColor("#9ACD32"), "Open Scrubland — 611 ha (38.3%)"),
            (3, QColor("#228B22"), "Dense Scrubland — 39 ha (2.5%)"),
        ]
    },
    "clipped_Change_Detection_FINAL": {
        "type": "paletted",
        "classes": [
            (0, QColor("#FFFFFF"), "No Change — 1,228 ha (77.1%)"),
            (1, QColor("#FF0000"), "Degradation — 30 ha (1.9%)"),
            (2, QColor("#00CC00"), "Improvement — 336 ha (21.1%)"),
        ]
    },
    "clipped_NDVI_Trend_Classification": {
        "type": "paletted",
        "classes": [
            (1, QColor("#FF0000"), "Degradation — 0.2 ha (0.01%)"),
            (2, QColor("#FFFF00"), "Stable — 1,573 ha (98.6%)"),
            (3, QColor("#00CC00"), "Improvement — 21 ha (1.3%)"),
        ]
    },
    "clipped_Stratification_Map_FINAL": {
        "type": "paletted",
        "classes": [
            (1, QColor("#8B0000"), "Priority Restoration — 928 ha (58.2%)"),
            (4, QColor("#90EE90"), "Enhancement Zone — 624 ha (39.2%)"),
            (5, QColor("#006400"), "Protection Zone — 41 ha (2.6%)"),
        ]
    },
    "clipped_Slope_Classification": {
        "type": "paletted",
        "classes": [
            (1, QColor("#2b83ba"), "Flat (0–2°) — 702 ha (43.9%)"),
            (2, QColor("#abdda4"), "Gentle (2–5°) — 843 ha (52.7%)"),
            (3, QColor("#fdae61"), "Moderate (5–10°) — 48 ha (3.0%)"),
            (4, QColor("#d7191c"), "Mod. Steep (10–12°) — 0.3 ha (0.02%)"),
        ]
    },
    "clipped_DEM_SRTM_30m": {
        "type": "continuous",
        "min": 327,
        "max": 474,
        "colors": [
            (327, QColor("#2b83ba"), "327 m"),
            (364, QColor("#abdda4"), "364 m"),
            (400, QColor("#ffffbf"), "400 m"),
            (437, QColor("#fdae61"), "437 m"),
            (474, QColor("#d7191c"), "474 m"),
        ]
    },
    "clipped_Slope_Degrees": {
        "type": "continuous",
        "min": 0,
        "max": 12,
        "colors": [
            (0, QColor("#00ff00"), "0°"),
            (3, QColor("#ffff00"), "3°"),
            (6, QColor("#ff8800"), "6°"),
            (9, QColor("#ff0000"), "9°"),
            (12, QColor("#8b0000"), "12°"),
        ]
    },
}

# ============================================
# APPLY STYLES
# ============================================

layers = QgsProject.instance().mapLayers().values()

for layer in layers:
    name = layer.name()
    if name not in styles:
        continue
    
    style = styles[name]
    
    if style["type"] == "paletted":
        classes = []
        for value, color, label in style["classes"]:
            classes.append(QgsPalettedRasterRenderer.Class(value, color, label))
        renderer = QgsPalettedRasterRenderer(layer.dataProvider(), 1, classes)
        layer.setRenderer(renderer)
    
    elif style["type"] == "continuous":
        shader = QgsRasterShader()
        color_ramp = QgsColorRampShader()
        color_ramp.setColorRampType(QgsColorRampShader.Interpolated)
        items = []
        for value, color, label in style["colors"]:
            items.append(QgsColorRampShader.ColorRampItem(value, color, label))
        color_ramp.setColorRampItemList(items)
        shader.setRasterShaderFunction(color_ramp)
        renderer = QgsSingleBandPseudoColorRenderer(layer.dataProvider(), 1, shader)
        layer.setRenderer(renderer)
    
    layer.triggerRepaint()
    print(f"✅ Styled: {name}")

iface.mapCanvas().refresh()
print("")
print("🎉 ALL LAYERS STYLED!")
print("Check your map — all colors and legends should be correct")