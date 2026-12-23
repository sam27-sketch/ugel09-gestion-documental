import json
import os
import re
import unicodedata
from datetime import datetime
import joblib

from app.core.config import BASE_DIR

ML_DIR = os.path.join(BASE_DIR, "ml")
MODEL_PATH = os.path.join(ML_DIR, "modelo_ugel09.joblib")
METRICS_PATH = os.path.join(ML_DIR, "metrics.json")

TIPOS_DOC = {
    "resolucion": {"etiqueta": "Resolución"},
    "informe": {"etiqueta": "Informe"},
    "memorando": {"etiqueta": "Memorándum"},
    "oficio": {"etiqueta": "Oficio"},
    "expediente": {"etiqueta": "Expediente docente"},
}

MESES = {
    "enero": 1, "febrero": 2, "marzo": 3, "abril": 4, "mayo": 5, "junio": 6,
    "julio": 7, "agosto": 8, "setiembre": 9, "septiembre": 9, "octubre": 10,
    "noviembre": 11, "diciembre": 12,
}

_modelo_cache = None
_metrics_cache = None


def limpiar_texto_ml(texto: str) -> str:
    """Normaliza texto en español para el vectorizador TF-IDF."""
    t = unicodedata.normalize("NFKD", texto or "")
    t = "".join(c for c in t if not unicodedata.combining(c))
    t = t.lower()
    t = re.sub(r"[^a-z0-9\s]", " ", t)
    return re.sub(r"\s+", " ", t).strip()


def _cargar_modelo():
    global _modelo_cache, _metrics_cache
    if _modelo_cache is None:
        if not os.path.isfile(MODEL_PATH):
            from ml.train_model import entrenar_y_guardar
            entrenar_y_guardar()
        _modelo_cache = joblib.load(MODEL_PATH)

    if _metrics_cache is None and os.path.isfile(METRICS_PATH):
        with open(METRICS_PATH, "r", encoding="utf-8") as f:
            _metrics_cache = json.load(f)

    return _modelo_cache, _metrics_cache or {}


def obtener_metricas_ml() -> dict:
    """Retorna las métricas del modelo entrenado."""
    _, metrics = _cargar_modelo()
    return metrics


def clasificar_documento_ml(texto: str):
    """
    Clasifica un documento usando el modelo local de Machine Learning (TF-IDF + SVM).
    Retorna (tipo | None, confianza_float, algoritmo_nombre).
    """
    if not texto or len(texto.strip()) < 20:
        return None, 0.0, "Sin texto suficiente"

    modelo, metrics = _cargar_modelo()
    texto_limpio = limpiar_texto_ml(texto[:8000])
    if len(texto_limpio) < 10:
        return None, 0.0, "Sin texto suficiente"

    probas = modelo.predict_proba([texto_limpio])[0]
    clases = list(modelo.classes_)
    mejor_idx = int(probas.argmax())
    tipo_pred = str(clases[mejor_idx])
    confianza = round(float(probas[mejor_idx]), 4)
    algoritmo = metrics.get("algoritmo_legible", "TF-IDF + SVM Lineal (scikit-learn)")

    # Umbral mínimo de confianza para evitar falsas clasificaciones en documentos ajenos
    if confianza < 0.30 or tipo_pred not in TIPOS_DOC:
        return None, confianza, algoritmo

    return tipo_pred, confianza, algoritmo


def extraer_fecha_local(texto: str):
    """Extrae la primera fecha válida ('27 de mayo de 2026' o '27/05/2026') sin usar API."""
    m = re.search(
        r"\b(\d{1,2})\s+de\s+([a-záéíóú]+)\s+(?:de|del)\s+(\d{4})\b",
        texto,
        re.IGNORECASE,
    )
    if m:
        mes_txt = m.group(2).lower()
        if mes_txt in MESES:
            try:
                return datetime(int(m.group(3)), MESES[mes_txt], int(m.group(1)))
            except ValueError:
                pass

    m = re.search(r"\b(\d{1,2})[/-](\d{1,2})[/-](\d{4})\b", texto)
    if m:
        try:
            return datetime(int(m.group(3)), int(m.group(2)), int(m.group(1)))
        except ValueError:
            pass
    return None


def _limpiar_campo(valor: str) -> str:
    valor = re.sub(r"\s+", " ", valor).strip(" :-–.\t\r\n")
    return valor[:90] if len(valor) > 90 else valor


def extraer_entidades_nlp(texto: str, tipo: str | None):
    """Extracción local de entidades (Número, Remitente, Destinatario, Docente, DNI, Folios, Fecha)."""
    entidades = []
    if not texto:
        return entidades, None

    # 1. Número oficial de documento
    m_num = re.search(
        r"\b((?:RESOLUCI[ÓO]N(?:\s+(?:DIRECTORAL|ADMINISTRATIVA|JEFATURAL|REGIONAL))?"
        r"|INFORME(?:\s+(?:T[ÉE]CNICO|LEGAL|DE\s+CONFORMIDAD))?"
        r"|MEMOR[ÁA]NDUM(?:\s+M[ÚU]LTIPLE)?|MEMORANDO(?:\s+M[ÚU]LTIPLE)?"
        r"|OFICIO(?:\s+(?:M[ÚU]LTIPLE|CIRCULAR))?"
        r"|EXPEDIENTE(?:\s+(?:ADMINISTRATIVO|DOCENTE|ESCALAFONARIO))?)"
        r"\s*N[°º.o]{0,2}\s*[0-9]{1,6}\s*[-–]\s*\d{4}(?:\s*[-–/]\s*[A-Za-z0-9°º-]+)*)",
        texto,
        re.IGNORECASE,
    )
    if m_num:
        entidades.append({"label": "Número", "value": _limpiar_campo(m_num.group(1))})

    # 2. Remitente ("DE:") y Destinatario ("A:" / "PARA:")
    m_de = re.search(r"(?im)^\s*DE\s*[:\-]\s*(.+)$", texto)
    if m_de:
        val = _limpiar_campo(m_de.group(1))
        if val:
            entidades.append({"label": "Remitente", "value": val})

    m_para = re.search(r"(?im)^\s*(?:A|PARA)\s*[:\-]\s*(.+)$", texto)
    if m_para:
        val = _limpiar_campo(m_para.group(1))
        if val:
            entidades.append({"label": "Destinatario", "value": val})

    # 3. Nombre de docente / persona natural si aplica
    if tipo == "expediente" or not m_de:
        m_persona = re.search(
            r"(?i:\bYo\b,?|\bdon\b|\bdo[ñn]a\b|docente|profesor(?:a)?|\bSr\.?|\bSra\.?|\bIng\.?|\bLic\.?)\s+"
            r"([A-ZÁÉÍÓÚÑ][A-Za-zÁÉÍÓÚÑáéíóúñ]+(?:\s+(?!DNI\b|N[°º.o]\b|identificad[oa]\b|con\b)[A-ZÁÉÍÓÚÑ][A-Za-zÁÉÍÓÚÑáéíóúñ]+){1,3})",
            texto,
        )
        if m_persona:
            etiqueta = "Docente" if tipo == "expediente" else "Nombre detectado"
            entidades.append({"label": etiqueta, "value": _limpiar_campo(m_persona.group(1))})

    # 4. DNI
    m_dni = re.search(r"(?:\bD\.?\s*N\.?\s*I\.?)[^\d]{0,18}(\d{8})\b", texto, re.IGNORECASE)
    if m_dni:
        entidades.append({"label": "DNI", "value": m_dni.group(1)})

    # 5. Folios
    m_folios = re.search(r"\b(\d{1,3})\s+folios?\b", texto, re.IGNORECASE)
    if m_folios:
        entidades.append({"label": "Folios", "value": f"{m_folios.group(1)} folios"})

    # 6. Fecha detectada
    fecha = extraer_fecha_local(texto)
    if fecha:
        entidades.append({"label": "Fecha detectada", "value": fecha.strftime("%d/%m/%Y")})

    return entidades, fecha


def analizar_documento_ml(texto: str):
    """Pipeline completo local (Machine Learning + NLP) sin consumir API externa."""
    tipo, confianza, algoritmo = clasificar_documento_ml(texto)
    entidades, fecha = extraer_entidades_nlp(texto, tipo)
    return tipo, entidades, fecha, confianza, algoritmo
