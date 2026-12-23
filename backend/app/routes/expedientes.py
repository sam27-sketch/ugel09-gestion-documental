import io
import json
import os
import time
import traceback
from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, File, UploadFile
from fastapi.responses import JSONResponse
from PIL import Image
from app.core.config import EXT_PERMITIDAS, MAX_FILE_BYTES, supabase
from app.core.security import verificar_autenticacion
from app.services.ai_service import embed
from app.services.ml_service import (
    TIPOS_DOC,
    analizar_documento_ml,
    obtener_metricas_ml,
)
from app.services.ocr_service import (
    chunk_text,
    extract_text_from_pdf,
    ocr_image,
    ocr_pdf,
    safe_storage_name,
)

router = APIRouter(tags=["Expedientes"])


@router.post("/upload/")
async def upload_document(
    file: UploadFile = File(...),
    user=Depends(verificar_autenticacion),
):
    try:
        original_name = file.filename or "documento"
        ext = os.path.splitext(original_name)[1].lower()

        if ext not in EXT_PERMITIDAS:
            return JSONResponse(
                status_code=400,
                content={
                    "error": f"Formato no permitido ({ext}). Solo se admiten archivos PDF, JPG o PNG."
                },
            )

        file_bytes = await file.read()

        if len(file_bytes) > MAX_FILE_BYTES:
            peso_mb = len(file_bytes) / (1024 * 1024)
            return JSONResponse(
                status_code=400,
                content={
                    "error": f"El archivo supera el tamaño máximo permitido de 25 MB ({peso_mb:.1f} MB detectados)."
                },
            )

        is_pdf = ext == ".pdf" or file.content_type == "application/pdf"
        storage_name = safe_storage_name(original_name)

        # 1. Extraer texto (directo para PDF digital o con OCR para escaneados/imágenes)
        metodo = "texto"
        if is_pdf:
            extracted_text = extract_text_from_pdf(file_bytes)
            if len(extracted_text.strip()) < 30:
                extracted_text = ocr_pdf(file_bytes)
                metodo = "OCR"
        else:
            extracted_text = ocr_image(Image.open(io.BytesIO(file_bytes)))
            metodo = "OCR"
        if not extracted_text.strip():
            extracted_text = ""

        # 2. Subir archivo a Supabase Storage con reintentos
        for intento in range(3):
            try:
                supabase.storage.from_("documentos").upload(
                    path=storage_name,
                    file=file_bytes,
                    file_options={"content-type": file.content_type or "application/octet-stream"},
                )
                break
            except Exception as e_upload:
                print(f"[Storage] Reintento {intento + 1}/3 tras fallo al subir archivo: {e_upload}")
                if intento == 2:
                    raise e_upload
                time.sleep(2)
        public_url = supabase.storage.from_("documentos").get_public_url(storage_name)

        # 3. Clasificar y extraer entidades localmente con Machine Learning + NLP (sin API)
        tipo, entidades, _fecha_texto, confianza, algoritmo = analizar_documento_ml(extracted_text)

        # Fecha oficial del registro: siempre la fecha real de subida (hora de Perú UTC-5)
        tz_peru = timezone(timedelta(hours=-5))
        ahora_peru = datetime.now(tz_peru)
        fecha_subida_iso = ahora_peru.isoformat()
        fecha_subida_display = ahora_peru.strftime("%d/%m/%Y")

        clasificacion = {
            "tipo": tipo,
            "etiqueta": TIPOS_DOC[tipo]["etiqueta"] if tipo else None,
            "entidades": entidades,
            "fecha_iso": fecha_subida_iso,
            "fecha_display": fecha_subida_display,
            "confianza": confianza,
            "modelo_ml": algoritmo,
        }

        meta_estado = {
            "mensaje": "Clasificado con Machine Learning local"
            if extracted_text
            else "Sin texto legible (revisar calidad del escaneo)",
            "tipo": tipo,
            "entidades": entidades,
            "confianza": confianza,
            "modelo_ml": algoritmo,
            "ocr_preview": extracted_text[:1000] if extracted_text else "",
        }
        data = {
            "nombre_archivo": original_name,
            "ruta_archivo": public_url,
            "estado": json.dumps(meta_estado, ensure_ascii=False),
        }
        res_db = supabase.table("expedientes").insert(data).execute()
        expediente_id = res_db.data[0]["id"]

        # 4. RAG: fragmentar texto y generar embeddings vectoriales
        chunks = chunk_text(extracted_text) if extracted_text else []
        if chunks:
            batch_chunks = []
            for chunk in chunks[:40]:
                if not chunk.strip():
                    continue
                try:
                    emb = embed(chunk, "retrieval_document")
                    batch_chunks.append(
                        {
                            "expediente_id": expediente_id,
                            "contenido": chunk,
                            "embedding": emb,
                        }
                    )
                except Exception as e_emb:
                    print(f"[RAG] Error generando embedding para fragmento: {e_emb}")

            for i in range(0, len(batch_chunks), 10):
                try:
                    supabase.table("document_chunks").insert(batch_chunks[i : i + 10]).execute()
                except Exception as e_ins:
                    print(f"[RAG] Error guardando lote de chunks: {e_ins}")

        return {
            "clasificacion": clasificacion,
            "texto": extracted_text[:6000],
            "mensaje": "¡Éxito! Documento guardado."
            if chunks
            else "Documento guardado, pero no se pudo leer texto del archivo.",
            "metodo_extraccion": metodo,
            "archivo": original_name,
            "url": public_url,
            "fragmentos": len(chunks),
            "db_data": res_db.data,
        }
    except Exception as e:
        traceback.print_exc()
        return JSONResponse(status_code=500, content={"error": str(e)})


@router.get("/expedientes/")
def listar_expedientes(user=Depends(verificar_autenticacion)):
    """Retorna la lista de expedientes registrados en Supabase con sus metadatos."""
    try:
        tz_peru = timezone(timedelta(hours=-5))
        res = supabase.table("expedientes").select("*").order("id", desc=True).execute()
        lista = []
        for row in res.data or []:
            item = dict(row)

            # Usar siempre la fecha real en que se subió el archivo (fecha_subida)
            fecha_subida_raw = row.get("fecha_subida") or row.get("creado_en")
            if fecha_subida_raw:
                try:
                    dt = datetime.fromisoformat(str(fecha_subida_raw).replace("Z", "+00:00"))
                    dt_local = dt.astimezone(tz_peru)
                    item["fecha_iso"] = dt_local.isoformat()
                    item["fecha_display"] = dt_local.strftime("%d/%m/%Y")
                except Exception:
                    pass

            estado_raw = row.get("estado") or ""
            if estado_raw.startswith("{"):
                try:
                    meta = json.loads(estado_raw)
                    item["tipo"] = meta.get("tipo")
                    item["entidades"] = meta.get("entidades", [])
                    item["confianza"] = meta.get("confianza")
                    item["modelo_ml"] = meta.get("modelo_ml")
                    item["estado"] = meta.get("mensaje", "Clasificado con ML")
                    item["ocr_preview"] = meta.get("ocr_preview", "")
                except Exception:
                    pass
            lista.append(item)
        return {"ok": True, "expedientes": lista}
    except Exception as e:
        traceback.print_exc()
        return JSONResponse(status_code=500, content={"ok": False, "error": str(e)})


@router.get("/ml/metrics")
def ml_metrics():
    """Devuelve las métricas de evaluación del modelo Machine Learning local."""
    return {"ok": True, "metrics": obtener_metricas_ml()}


@router.delete("/expedientes/{expediente_id}")
async def eliminar_expediente(
    expediente_id: int,
    user=Depends(verificar_autenticacion),
):
    """Elimina un expediente: registro, vectores RAG y archivo de Storage."""
    try:
        res = supabase.table("expedientes").select("*").eq("id", expediente_id).execute()
        if not res.data:
            return JSONResponse(
                status_code=404,
                content={"ok": False, "error": "Expediente no encontrado en la base de datos."},
            )

        exp = res.data[0]
        ruta = exp.get("ruta_archivo") or ""

        try:
            supabase.table("document_chunks").delete().eq("expediente_id", expediente_id).execute()
        except Exception as e_chunks:
            print(f"[Delete] Error al borrar chunks: {e_chunks}")

        if ruta and "documentos/" in ruta:
            try:
                nombre_archivo_storage = ruta.split("documentos/")[-1]
                supabase.storage.from_("documentos").remove([nombre_archivo_storage])
            except Exception as e_st:
                print(f"[Delete] Error al borrar de storage: {e_st}")

        supabase.table("expedientes").delete().eq("id", expediente_id).execute()

        return {
            "ok": True,
            "mensaje": f"Expediente #{expediente_id} y sus archivos asociados fueron eliminados correctamente.",
        }
    except Exception as e:
        traceback.print_exc()
        return JSONResponse(status_code=500, content={"ok": False, "error": str(e)})


@router.post("/limpiar-base-datos/")
def limpiar_base_datos():
    """Elimina todos los datos de expedientes, chunks y storage para empezar desde cero."""
    try:
        supabase.table("document_chunks").delete().neq(
            "id", "00000000-0000-0000-0000-000000000000"
        ).execute()
        res_exp = (
            supabase.table("expedientes")
            .delete()
            .neq("id", "00000000-0000-0000-0000-000000000000")
            .execute()
        )

        try:
            archivos = supabase.storage.from_("documentos").list()
            nombres = [
                a["name"]
                for a in archivos
                if a.get("name") and a["name"] != ".emptyFolderPlaceholder"
            ]
            if nombres:
                supabase.storage.from_("documentos").remove(nombres)
        except Exception:
            pass

        return {
            "ok": True,
            "mensaje": "Base de datos y almacenamiento de Supabase reiniciados desde cero con éxito.",
            "expedientes_eliminados": len(res_exp.data) if res_exp.data else 0,
        }
    except Exception as e:
        traceback.print_exc()
        return JSONResponse(status_code=500, content={"ok": False, "error": str(e)})
