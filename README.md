# slicer-no-supports

A **printer-independent, experimental 3D slicer** with a 90° overhang demo, non-planar wave visualization and basic planar G-code export.

## Run

- **[Standalone HTML](slicer-no-supports.html):** Download and open in a modern browser. Works offline.
- **[Windows x64 EXE](slicer-no-supports.exe):** Portable launcher. It extracts the same embedded HTML to a unique temporary file and opens it in your default browser. No installation or server. This unsigned prototype is not a native GUI and has not been run on a Windows machine in this development environment.
- Development: open `index.html` with `engine.js` in the same folder.

## Features

- ASCII / binary STL import, processed locally.
- Interactive 3D and top-view layer preview, supported/unanchored classification, adjustable wave height and wavelength.
- Adjustable print speed, travel speed, nozzle and bed temperature, layer height, line width, filament diameter, infill, top/bottom layers and **manual bed X/Y and build Z dimensions**.
- Full-model generic Marlin-style **planar** G-code: perimeter loops, alternating rectilinear infill, global top/bottom skin layers, relative extrusion, travel lifts, volume checks, temperature commands and rough motion stats.
- Experimental non-planar paths export to JSON for analysis. They are **not included in executable G-code**.

## Limitations

This is a geometry prototype, not a fully validated printer slicer or proven 90° support-free process. Generic G-code requires review and adaptation to the actual printer; it is not guaranteed compatible with proprietary firmware. No physical printer tests have been performed. There is no support generation, advanced path ordering, proper polygon offsetting, extrusion calibration, retraction, purge, acceleration management, local shell classification, collision checking or material/adhesion model. The output has one perimeter; simple skin is global rather than per-surface. Do not send wave JSON to a printer. Overhang warnings are approximate. Open, broken or overlapping mesh geometry may fail. STL units are assumed to be mm. Preview is limited to 50,000 triangles, 180 scanline rows, and one selected layer; G-code export processes the full model up to 2,000 layers and 250,000 paths.

## Development

```sh
node --test engine.test.js
python build_windows.py
```

The Python builder uses GNU binutils (`as`, `objcopy`, `nm`) on Linux and creates the standalone HTML and self-contained x64 Windows launcher from the inspectable `windows-launcher.s` source. The EXE has no network code and requires no administrator privileges.
