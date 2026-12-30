import { copyFileSync, mkdirSync } from "node:fs"
import { basename } from "node:path"

// Serve the engine and English model from this origin. Images never go to an OCR provider.
mkdirSync("public/ocr", { recursive: true })
for (const file of [
  "tesseract.js/dist/worker.min.js",
  "tesseract.js/dist/worker.min.js.LICENSE.txt",
  "tesseract.js-core/tesseract-core-lstm.wasm.js",
  "tesseract.js-core/tesseract-core-simd-lstm.wasm.js",
  "tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm.js",
  "@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz",
]) {
  copyFileSync("node_modules/" + file, "public/ocr/" + basename(file))
}
copyFileSync("node_modules/tesseract.js/LICENSE.md", "public/ocr/LICENSE.md")
copyFileSync("node_modules/tesseract.js-core/LICENSE", "public/ocr/CORE-LICENSE.txt")
