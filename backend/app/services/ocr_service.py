import io
import os
import re
import shutil
from datetime import datetime
import pymupdf
import pytesseract
import google.generativeai as genai
from PIL import Image
from app.core.config import CHAT_MODEL, OCR_LANG


def extract_text_from_pdf(pdf_bytes: bytes) -> str:
    """Extrae todo el texto de un PDF usando PyMuPDF."""
    with pymupdf.open(stream=pdf_bytes, filetype="pdf") as pdf_document:
        return "".join(page.get_text() for page in pdf_document)


def ocr_image(img: Image.Image) -> str:
    """OCR de una imagen PIL: primero Tesseract; si no está disponible, usa Gemini Vision."""
    tess_path = getattr(pytesseract.pytesseract, "tesseract_cmd", "tesseract")
    tesseract_disponible = os.path.isfile(tess_path) or bool(shutil.which(tess_path))

    if tesseract_disponible:
        try:
            installed_langs = pytesseract.get_languages()
            lang = OCR_LANG if OCR_LANG in installed_langs else ("eng" if "eng" in installed_langs else None)
            gray = img.convert("L")
            texto = (
                pytesseract.image_to_string(gray, lang=lang)
                if lang
                else pytesseract.image_to_string(gray)
            )
            if texto and texto.strip():
                return texto
        except Exception as e:
            print(f"[OCR] Tesseract no pudo procesar ({e}). Usando Gemini como respaldo...")

    try:
        model = genai.GenerativeModel(CHAT_MODEL)
        response = model.generate_content([
            "Transcribe con total fidelidad todo el texto visible en esta imagen o documento escaneado. "
            "Devuelve únicamente el texto extraído sin añadir comentarios, explicaciones ni saludos.",
            img,
        ])
        return (response.text or "").strip()
    except Exception as e:
        print(f"[OCR] Error en extracción con Gemini: {e}")
        return ""


def ocr_pdf(pdf_bytes: bytes, max_pages: int = 15) -> str:
    """OCR de un PDF escaneado: renderiza cada página como imagen y la lee."""
    textos = []
    with pymupdf.open(stream=pdf_bytes, filetype="pdf") as pdf_document:
        for i, page in enumerate(pdf_document):
            if i >= max_pages:
                break
            pix = page.get_pixmap(dpi=150)
            img = Image.open(io.BytesIO(pix.tobytes("png")))
            txt = ocr_image(img)
            if txt and txt.strip():
                textos.append(txt)
    return "\n".join(textos)


def chunk_text(text: str, chunk_size: int = 1500) -> list[str]:
    """Divide el texto largo en fragmentos pequeños para la IA."""
    words = text.split()
    chunks, current_chunk, current_len = [], [], 0
    for word in words:
        current_chunk.append(word)
        current_len += len(word) + 1
        if current_len >= chunk_size:
            chunks.append(" ".join(current_chunk))
            current_chunk, current_len = [], 0
    if current_chunk:
        chunks.append(" ".join(current_chunk))
    return chunks


def safe_storage_name(original: str) -> str:
    """Genera un nombre de archivo seguro para Supabase Storage."""
    base, ext = os.path.splitext(original)
    base = re.sub(r"[^A-Za-z0-9_-]+", "_", base).strip("_") or "documento"
    ext = re.sub(r"[^A-Za-z0-9.]", "", ext).lower()
    return f"{int(datetime.now().timestamp())}_{base}{ext}"
