# PDF OCR language data

- `tur.traineddata.gz`: Tesseract OCR Turkish language model, loaded locally by the browser OCR worker.
- Source: https://tessdata.projectnaptha.com/4.0.0/tur.traineddata.gz
- The OCR model is requested only when OCR is first used. The PDF itself is never uploaded.
- Tesseract.js and its core assets have their license notices alongside the files in `vendor/tesseract/` and `vendor/tesseract-core/`.
