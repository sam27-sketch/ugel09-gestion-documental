from fastapi import APIRouter
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from app.core.config import supabase

router = APIRouter(tags=["Autenticación"])


class LoginRequest(BaseModel):
    usuario: str
    clave: str


@router.post("/login/")
async def login_user(req: LoginRequest):
    try:
        email = req.usuario.strip().lower()
        if "@" not in email:
            return JSONResponse(
                status_code=400,
                content={
                    "ok": False,
                    "error": "Debes ingresar tu correo institucional completo (ej. director@ugel09.gob.pe).",
                },
            )

        res = supabase.auth.sign_in_with_password({"email": email, "password": req.clave})

        if res.user:
            metadata = res.user.user_metadata or {}
            nombre = metadata.get("nombre") or email.split("@")[0].capitalize()
            area = metadata.get("area") or "Órgano de Dirección"
            rol = metadata.get("rol") or "usuario"
            token = res.session.access_token if res.session else ""

            return {
                "ok": True,
                "sesion": {
                    "id": res.user.id,
                    "email": res.user.email,
                    "nombre": nombre,
                    "area": area,
                    "rol": rol,
                    "token": token,
                },
            }
        return JSONResponse(
            status_code=401,
            content={"ok": False, "error": "Correo o contraseña incorrectos."},
        )
    except Exception as e:
        msg = str(e)
        if "Invalid login credentials" in msg:
            msg = "Correo o contraseña incorrectos."
        return JSONResponse(status_code=401, content={"ok": False, "error": msg})
