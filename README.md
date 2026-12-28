# slicer-no-supports

[English](#english) · [Slovenščina](#slovenščina)

## English

A **printer-independent, experimental 3D slicer** with a 90° overhang demo, non-planar wave visualization and basic planar G-code export.

## Run

- **[Windows desktop EXE (64-bit)](https://github.com/br-457/slicer-no-supports/releases/download/v0.3.0-2/slicer-no-supports.exe):** Download the verified Windows x64 desktop build. It opens the complete slicer in its own application window, not in an external browser. The UI is embedded in the EXE; the .NET runtime is bundled. Microsoft's Edge WebView2 Runtime must be installed (normally present on Windows 11). The executable is unsigned.
- **[Standalone HTML](https://github.com/br-457/slicer-no-supports/releases/download/v0.3.0-2/slicer-no-supports.html):** Download and open in a modern browser. Works offline.
- [All releases](https://github.com/br-457/slicer-no-supports/releases) · [Report a bug](https://github.com/br-457/slicer-no-supports/issues)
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

The desktop app uses .NET 8 WinForms and Microsoft WebView2 to render the identical embedded standalone HTML. File export uses a native Save As dialog. GitHub Actions compiles the Windows x64 EXE, runs an actual startup smoke test and publishes the release on success. No server, printer connection, administrator privileges or external browser window is required. Version v0.3.0-2 passed the Windows desktop startup smoke test, but has not been tested on a physical printer.

---

## Slovenščina

**Univerzalen eksperimentalni slicer za 3D-tiskanje**, s primerom 90-stopinjskega previsa, predogledom neravnih valovitih poti in osnovnim izvozom ravninske G-kode.

### Prenos in zagon

- [**Windows EXE (64-bitni)**](https://github.com/br-457/slicer-no-supports/releases/download/v0.3.0-2/slicer-no-supports.exe): slicer se odpre v lastnem oknu, ne v zunanjem brskalniku. EXE vsebuje vmesnik in okolje .NET. Potrebuje Microsoft Edge WebView2 Runtime, ki je običajno že nameščen v Windows 11. Izvršljiva datoteka ni digitalno podpisana.
- [**Samostojni HTML**](https://github.com/br-457/slicer-no-supports/releases/download/v0.3.0-2/slicer-no-supports.html): prenesi in odpri v sodobnem brskalniku. Deluje brez interneta.
- [Vse izdaje](https://github.com/br-457/slicer-no-supports/releases) · [Prijava napake](https://github.com/br-457/slicer-no-supports/issues)
- Za razvoj odpri `index.html` in poskrbi, da je `engine.js` v isti mapi.

### Funkcije

- Uvoz ASCII in binarnih modelov STL, z lokalno obdelavo.
- Interaktiven 3D-predogled in pogled od zgoraj, prepoznavanje podprtih in nepodprtih območij ter prilagodljiva višina in dolžina vala.
- Nastavljiva hitrost tiskanja in premikov (travel), temperatura šobe in podlage, višina plasti, širina črte, premer filamenta, infill, število zgornjih in spodnjih plasti ter **ročni vnos dimenzij delovne površine X/Y in višine Z**.
- Osnovni izvoz **ravninske G-kode** za celoten model v generičnem slogu Marlin: obrisne poti, izmenično pravokotno polnilo, globalne zgornje in spodnje plasti, relativno iztiskanje, dvig osi Z med premiki, preverjanje prostora, temperaturni ukazi in približne ocene premikov.
- Eksperimentalne neravninske poti je mogoče izvoziti v JSON za analizo. **Niso vključene v izvršljivo G-kodo.**

### Omejitve

To je geometrijski prototip, ne popolnoma preverjen slicer ali dokazana metoda tiskanja 90-stopinjskih previsov brez podpor. Generično G-kodo je treba pregledati in prilagoditi dejanskemu tiskalniku; združljivost z lastniško strojno programsko opremo ni zagotovljena. Testi na fizičnem tiskalniku še niso bili izvedeni.

Program ne vključuje ustvarjanja podpor, naprednega urejanja vrstnega reda poti, ustreznih odmikov poligonov, kalibracije iztiskanja, retrakcije, čiščenja šobe, upravljanja pospeškov, lokalnega prepoznavanja zunanjih plasti, preverjanja trkov ali modela materiala in oprijema. Izhod vsebuje en obris, preproste polne plasti pa se uporabljajo globalno in ne po posameznih površinah. Valovitih poti JSON ne pošiljaj tiskalniku. Opozorila o previsih so približna. Odprti, poškodovani ali prekrivajoči se modeli lahko odpovejo.

Enote STL so interpretirane kot milimetri. Predogled je omejen na 50.000 trikotnikov, 180 vrstic vzorčenja in eno izbrano plast; izvoz G-kode obdeluje celoten model do 2.000 plasti in 250.000 poti.

### Razvoj

```sh
node --test engine.test.js
dotnet publish desktop/SlicerDesktop.csproj -c Release -r win-x64 -o publish
```

Namizna aplikacija uporablja .NET 8 WinForms in Microsoft WebView2 za prikaz enakega vgrajenega samostojnega HTML vmesnika. Izvoz datotek uporablja sistemsko okno Shrani kot. GitHub Actions sestavi Windows x64 EXE, opravi dejanski test zagona in po uspešnem testu objavi izdajo.

Strežnik, povezava s tiskalnikom, skrbniške pravice ali zunanje okno brskalnika niso potrebni. Različica v0.3.0-2 je prestala test zagona v Windows okolju, vendar še ni bila preizkušena na fizičnem tiskalniku.
