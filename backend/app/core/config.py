import os
from dotenv import load_dotenv
from supabase import create_client, Client, ClientOptions
import google.generativeai as genai
import pytesseract

# Cargar variables desde backend/.env
BASE_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
ENV_PATH = os.path.join(BASE_DIR, ".env")
load_dotenv(dotenv_path=ENV_PATH)

SUPABASE_URL = os.environ.get("SUPABASE_URL")
SUPABASE_KEY = os.environ.get("SUPABASE_KEY")
GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY")

faltantes = [
    n
    for n, v in (
        ("SUPABASE_URL", SUPABASE_URL),
        ("SUPABASE_KEY", SUPABASE_KEY),
        ("GEMINI_API_KEY", GEMINI_API_KEY),
    )
    if not v
]
if faltantes:
    raise RuntimeError(f"Faltan variables en backend/.env: {', '.join(faltantes)}")

supabase: Client = create_client(
    SUPABASE_URL,
    SUPABASE_KEY,
    options=ClientOptions(
        storage_client_timeout=300,
        postgrest_client_timeout=180,
    ),
)
genai.configure(api_key=GEMINI_API_KEY)

EMBED_MODEL = os.environ.get("EMBED_MODEL", "models/gemini-embedding-001")
CHAT_MODEL = os.environ.get("CHAT_MODEL", "gemini-3.5-flash")
EMBED_DIM = int(os.environ["EMBED_DIM"]) if os.environ.get("EMBED_DIM") else None

tess_cmd_env = os.environ.get("TESSERACT_CMD")
if tess_cmd_env and os.path.isfile(tess_cmd_env):
    pytesseract.pytesseract.tesseract_cmd = tess_cmd_env
OCR_LANG = os.environ.get("OCR_LANG", "spa")

MAX_FILE_BYTES = 25 * 1024 * 1024  # 25 MB
EXT_PERMITIDAS = {".pdf", ".jpg", ".jpeg", ".png"}
CORS_ORIGINS = os.environ.get("CORS_ORIGINS", "*").split(",")
REQUIRE_AUTH = os.environ.get("REQUIRE_AUTH", "false").lower() in ("true", "1", "yes")
