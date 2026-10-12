
import os
from pathlib import Path

import requests
from dotenv import load_dotenv
from fastapi import FastAPI, File, HTTPException, UploadFile

# Load environment variables from this folder's .env file.
load_dotenv(Path(__file__).with_name(".env"))

OCR_API_KEY = os.getenv("OCR_SPACE_API_KEY")
OCR_API_URL = "https://api.ocr.space/parse/image"

app = FastAPI(
    title="Script OCR API",
    description="Extract text from photographed stories and scripts.",
    version="1.0.0",
)


@app.get("/")
def home():
    return {
        "message": "Script OCR API is running",
        "docs": "/docs",
    }


@app.get("/health")
def health_check():
    return {"status": "ok"}


@app.post("/ocr/")
async def extract_text(
    files: list[UploadFile] = File(...)
):
    if not OCR_API_KEY:
        raise HTTPException(
            status_code=500,
            detail="OCR API key is missing. Configure OCR_SPACE_API_KEY in .env.",
        )

    if len(files) > 10:
        raise HTTPException(
            status_code=400,
            detail="Upload a maximum of 10 images per request.",
        )

    allowed_types = {
        "image/jpeg",
        "image/png",
        "image/webp",
        "image/tiff",
        "image/bmp",
    }

    results = []

    # Process images in the order they were uploaded.
    for page_number, uploaded_file in enumerate(files, start=1):
        if uploaded_file.content_type not in allowed_types:
            raise HTTPException(
                status_code=400,
                detail=f"{uploaded_file.filename}: unsupported image type.",
            )

        image_bytes = await uploaded_file.read()

        if not image_bytes:
            raise HTTPException(
                status_code=400,
                detail=f"{uploaded_file.filename}: the file is empty.",
            )

        if len(image_bytes) > 5 * 1024 * 1024:
            raise HTTPException(
                status_code=400,
                detail=f"{uploaded_file.filename}: maximum image size is 5 MB.",
            )

        try:
            response = requests.post(
                OCR_API_URL,
                data={
                    "language": "eng",
                    "isOverlayRequired": "false",
                    "OCREngine": "2",
                },
                files={
                    "file": (
                        uploaded_file.filename or f"page_{page_number}.jpg",
                        image_bytes,
                        uploaded_file.content_type,
                    )
                },
                headers={
                    "apikey": OCR_API_KEY,
                },
                timeout=60,
            )

            response.raise_for_status()
            ocr_data = response.json()

        except requests.RequestException as exc:
            raise HTTPException(
                status_code=502,
                detail="Could not connect to the OCR service.",
            ) from exc

        if ocr_data.get("IsErroredOnProcessing"):
            error_message = ocr_data.get("ErrorMessage")
            raise HTTPException(
                status_code=502,
                detail={
                    "message": "OCR processing failed.",
                    "error": error_message,
                },
            )

        parsed_results = ocr_data.get("ParsedResults") or []

        extracted_text = "\n".join(
            item.get("ParsedText", "")
            for item in parsed_results
        ).strip()

        results.append(
            {
                "page": page_number,
                "filename": uploaded_file.filename,
                "text": extracted_text,
            }
        )

    combined_text = "\n\n".join(
        f"--- Page {item['page']} ---\n{item['text']}"
        for item in results
    )

    return {
        "message": "OCR processing completed",
        "page_count": len(results),
        "pages": results,
        "combined_text": combined_text,
    }
