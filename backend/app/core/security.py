from fastapi import Header, HTTPException
from app.core.config import REQUIRE_AUTH, supabase


def verificar_autenticacion(authorization: str = Header(None)):
    """Valida el token JWT de Supabase Auth para proteger los endpoints institucionales."""
    if not authorization:
        if REQUIRE_AUTH:
            raise HTTPException(
                status_code=401,
                detail="Acceso denegado: Se requiere sesión activa en el sistema.",
            )
        return None

    try:
        token = authorization.replace("Bearer ", "").strip()
        user_res = supabase.auth.get_user(token)
        if not user_res or not user_res.user:
            raise HTTPException(
                status_code=401,
                detail="Sesión expirada o token inválido. Inicia sesión nuevamente.",
            )
        return user_res.user
    except HTTPException:
        raise
    except Exception:
        if REQUIRE_AUTH:
            raise HTTPException(
                status_code=401,
                detail="Error de validación de credenciales.",
            )
        return None
