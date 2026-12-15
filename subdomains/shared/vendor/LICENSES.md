# Third-party files

| File | Source | License |
|---|---|---|
| `qrcode.js` | qrcode-generator 2.0.4 (Kazuhiko Arase), `qrcode.js` + `qrcode_UTF8.js` | MIT |
| `icc/sRGB-v2-micro.icc` | Compact-ICC-Profiles (Clinton Ingram) | CC0 1.0 |
| `fonts/DejaVuSerif*.ttf` | DejaVu Fonts 2.37 | Bitstream Vera / public domain, see `fonts/LICENSE-DejaVu.txt` |

At build time `scripts/build-subdomains.js` also copies from `frontend/vendor/`:
`pdf-lib.min.js` (@cantoo/pdf-lib, MIT), `fontkit.umd.min.js` (@cantoo/fontkit, MIT),
`pdf.min.mjs` / `pdf.worker.min.mjs` (pdf.js, Apache-2.0) and `fonts/DejaVuSans*.ttf`.
