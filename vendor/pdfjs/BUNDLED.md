# Bundled PDF.js

PDF.js / pdfjs-dist **6.5.438**, downloaded from the official npm registry:
https://registry.npmjs.org/pdfjs-dist/-/pdfjs-dist-6.5.438.tgz

Upstream: https://github.com/mozilla/pdf.js
License: Apache-2.0. See LICENSE and each asset directory's license files.

The prebuilt **legacy** minified browser module and matching worker are renamed to
`build/pdf.mjs` and `build/pdf.worker.mjs`. No code is loaded from a CDN at runtime.
`web/text_layer.css` contains the text-layer block from upstream `web/pdf_viewer.css`.
CMaps, standard fonts, WASM decoders, and color profiles are bundled for local rendering.

The upstream legacy build supports Chrome 125+ and includes compatibility polyfills:
https://github.com/mozilla/pdf.js/wiki/Frequently-Asked-Questions
