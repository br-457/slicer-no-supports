# slicer-no-supports

A **printer-independent, experimental slicer mockup** for exploring 90° overhangs and non-planar wave toolpaths. It runs locally in a browser; no libraries, drivers, accounts or printer are necessary.

## Run

Clone or download the repository and open `index.html` in a modern browser. Start with the included 90° cantilever model, or open a binary/ASCII STL. Files are processed locally. The controls select a cross-section, nominal layer height, scanline spacing, wave height and wavelength. Switch between 3D/top views and planar/wave paths. Export the selected preview as JSON.

## How it works

- Intersects triangles with the selected Z plane and the preceding layer's plane.
- Constructs horizontal scanline intervals with an even-odd rule.
- Compares the intervals to identify supported areas, adjacent candidate overhangs and entirely unanchored intervals.
- Generates illustrative rising and falling Z paths from candidate edges. Unanchored regions remain flagged rather than being presented as solved.
- Reports approximate sampled areas, not predicted support material or real printability.

This is a geometry experiment, **not an implementation of any proprietary slicer or a proven 90° printing process**. There is no executable G-code, extrusion calculation, nozzle model, collision avoidance, adhesion model, path ordering or printer integration. Do not use the JSON as machine instructions. The wave candidates may lie outside the requested solid, sag, or collide in a real print. Open/overlapping/broken meshes may produce inaccurate scanlines. STL coordinates are interpreted as millimeters; the model is translated to the origin. Preview is limited to 50,000 triangles, 180 scanline rows, and one selected layer.

## Test

```sh
node --test engine.test.js
```

Future work: robust polygon reconstruction, physical deposition constraints, progressive anchoring, validated collision checking, full multi-layer planning and machine-specific profiles.
