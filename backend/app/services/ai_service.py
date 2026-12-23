import google.generativeai as genai
from app.core.config import EMBED_DIM, EMBED_MODEL


def embed(texto: str, task_type: str) -> list:
    """Genera vector de embedding usando Gemini exclusivamente para la búsqueda RAG del Chat."""
    kwargs = {
        "model": EMBED_MODEL,
        "content": texto,
        "task_type": task_type,
        "request_options": {"timeout": 120},
    }
    if EMBED_DIM:
        kwargs["output_dimensionality"] = EMBED_DIM
    return genai.embed_content(**kwargs)["embedding"]
