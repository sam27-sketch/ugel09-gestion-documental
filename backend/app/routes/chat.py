import traceback
from fastapi import APIRouter, Depends
from fastapi.responses import JSONResponse
from pydantic import BaseModel
import google.generativeai as genai
from app.core.config import CHAT_MODEL, supabase
from app.core.security import verificar_autenticacion
from app.services.ai_service import embed

router = APIRouter(tags=["Chat IA"])


class ChatRequest(BaseModel):
    pregunta: str


@router.post("/chat/")
async def chat_with_documents(
    req: ChatRequest,
    user=Depends(verificar_autenticacion),
):
    try:
        pregunta = req.pregunta
        query_embedding = embed(pregunta, "retrieval_query")

        res = supabase.rpc(
            "match_documentos",
            {
                "query_embedding": query_embedding,
                "match_threshold": 0.25,
                "match_count": 5,
            },
        ).execute()

        if not res.data:
            return {
                "respuesta": "No encontré información sobre eso en los expedientes registrados de la UGEL 09.",
                "fuentes": [],
            }

        exp_ids = list({row["expediente_id"] for row in res.data if row.get("expediente_id")})
        expedientes_info = []
        id_to_name = {}
        if exp_ids:
            try:
                res_exps = (
                    supabase.table("expedientes")
                    .select("id, nombre_archivo, ruta_archivo")
                    .in_("id", exp_ids)
                    .execute()
                )
                expedientes_info = res_exps.data or []
                id_to_name = {
                    e["id"]: e.get("nombre_archivo", "Documento") for e in expedientes_info
                }
            except Exception as e_info:
                print(f"[Chat] Error obteniendo info de expedientes: {e_info}")

        contexto = "\n\n".join(
            f"Fragmento (del documento '{id_to_name.get(row['expediente_id'], 'Documento')}'):\n{row['contenido']}"
            for row in res.data
        )

        prompt = f"""
Eres el Asistente Inteligente oficial de la UGEL 09 (Huaura).
Usa ÚNICAMENTE la siguiente información extraída de los expedientes oficiales para responder la pregunta de manera clara, cordial y profesional.
Si la respuesta no se encuentra en el texto, indica amablemente que no dispones de esa información en los registros actuales. No inventes datos.

Información oficial de la UGEL:
{contexto}

Pregunta del trabajador: {pregunta}
"""
        model = genai.GenerativeModel(CHAT_MODEL)
        response = model.generate_content(prompt)

        fuentes_unicas = []
        vistos = set()
        for exp in expedientes_info:
            if exp["id"] not in vistos:
                vistos.add(exp["id"])
                fuentes_unicas.append(
                    {
                        "id": str(exp["id"]),
                        "nombre": exp.get("nombre_archivo", "Documento"),
                        "url": exp.get("ruta_archivo", ""),
                    }
                )

        return {
            "respuesta": response.text,
            "fuentes": fuentes_unicas,
            "documentos_referencia": res.data,
        }
    except Exception as e:
        traceback.print_exc()
        return JSONResponse(status_code=500, content={"error": str(e)})
