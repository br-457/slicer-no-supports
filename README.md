# slicer-no-supports

A **printer-independent, experimental 3D slicer** with a 90° overhang demo, non-planar wave visualization and basic planar G-code export.

## Run

- **[Windows desktop EXE](https://github.com/br-457/slicer-no-supports/releases):** Download the newest Windows x64 release asset once the Windows build completes. It opens the complete slicer in its own application window, not in an external browser. The UI is embedded in the EXE; the .NET runtime is bundled. Microsoft's Edge WebView2 Runtime must be installed (normally present on Windows 11). The executable is unsigned.
- **[Standalone HTML](slicer-no-supports.html):** Download and open in a modern browser. Works offline.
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
dotnet publish desktop/SlicerDesktop.csproj -c Release -r win-x64 -o publish
```

The desktop app uses .NET 8 WinForms and Microsoft WebView2 to render the identical embedded standalone HTML. File export uses a native Save As dialog. GitHub Actions compiles the Windows x64 EXE, runs an actual startup smoke test and publishes the release on success. No server, printer connection, administrator privileges or external browser window is required. The Windows build is not yet a physical printer test.
