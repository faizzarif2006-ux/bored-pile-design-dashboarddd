# Bored Pile Parametric & Sensitivity Analysis Dashboard

IKRAM WORKS SDN. BHD.

A static web application. It has no build step, server, API key or paid service, and it loads nothing from other sites.

## Publish on GitHub Pages

1. Create a repository and upload everything in this folder, keeping the folder structure.
2. Open Settings > Pages.
3. Under Build and deployment, choose "Deploy from a branch", then the `main` branch and `/ (root)`.
4. Open the address GitHub shows after a minute or two.

To run it on a computer, open `index.html` in a browser.

## Files

| File | Contents |
|---|---|
| `index.html` | Page structure, methodology text and references |
| `css/style.css` | All styling |
| `js/engine.js` | Calculation engine, parameter limits, flags and validation checks |
| `js/charts.js` | SVG charts |
| `js/viewer3d.js` | 3D pile view |
| `js/app.js` | Pages, insights, scenarios and CSV export |
| `js/ask.js` | Question box answered by Claude. It appears only when the dashboard is opened inside Claude |
| `vendor/three.min.js` | three.js r128 (MIT licence) |
| `assets/` | Company logo, Archivo and STIX Two Text fonts (SIL Open Font Licence) |

Starting values are in `METHODS` and input limits in `PARAMS`, both at the top of `js/engine.js`.

## Question box

The question box uses the viewer's own Claude account and works only in the version opened inside Claude. On GitHub Pages it stays hidden and everything else works as normal. Making it work on a public site needs a paid API and a private server that holds the key. Never put an API key in these files: anyone can read them.

## Validation

Reese & O'Neill worked example: Q = 1,200 kN, D = 0.8 m, Su = 100 kPa, Pa = 100 kPa, FOS = 2.5, Z = L.
Calculated: Qs = 138.23(L - 2.3) kN, Qb = 452.39 kN, required length 20.73 m.
The checks run live on the Methodology & References page.

## Disclaimer

Preliminary engineering analysis only. The starting Ks and Kb values are illustrative. All results must be verified by a professional engineer before any construction use.
