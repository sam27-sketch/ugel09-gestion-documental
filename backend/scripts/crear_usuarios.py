"""
crear_usuarios.py — Crea los 5 usuarios oficiales del Órgano de Dirección
de la UGEL 09 directamente en Supabase Authentication.

Ejecuta UNA SOLA VEZ:  python crear_usuarios.py
"""

import os
import sys
sys.stdout.reconfigure(encoding='utf-8')

from dotenv import load_dotenv
from supabase import create_client

env_path = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), ".env")
if not os.path.exists(env_path):
    env_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".env")
load_dotenv(dotenv_path=env_path)

url = os.environ["SUPABASE_URL"]
key = os.environ["SUPABASE_KEY"]               
admin = create_client(url, key)

USUARIOS = [
    {
        "email": "director@ugel09.gob.pe",
        "password": "Director#Ugel09!",
        "nombre": "Director",
        "area": "Dirección General",
        "rol": "director",          
    },
    {
        "email": "secretaria@ugel09.gob.pe",
        "password": "Secretaria#09!",
        "nombre": "Secretaria",
        "area": "Secretaría de Dirección",
        "rol": "secretaria",
    },
    {
        "email": "asistente1@ugel09.gob.pe",
        "password": "Asistente1#09!",
        "nombre": "Asistente Administrativo",
        "area": "Órgano de Dirección",
        "rol": "asistente",
    },
    {
        "email": "asistente2@ugel09.gob.pe",
        "password": "Asistente2#09!",
        "nombre": "Asistente de Gestión",
        "area": "Órgano de Dirección",
        "rol": "asistente",
    },
    {
        "email": "abogada@ugel09.gob.pe",
        "password": "Abogada#Ugel09!",
        "nombre": "Asesora Legal",
        "area": "Asesoría Jurídica",
        "rol": "asesora_legal",
    },
]

print("=" * 55)
print("  Creando usuarios del Órgano de Dirección UGEL 09")
print("=" * 55)

for u in USUARIOS:
    try:
        res = admin.auth.admin.create_user({
            "email": u["email"],
            "password": u["password"],
            "email_confirm": True,   # No necesita verificar correo
            "user_metadata": {
                "nombre": u["nombre"],
                "area": u["area"],
                "rol": u["rol"],
            }
        })
        print(f"  ✅  {u['rol'].upper():15}  →  {u['email']}")
    except Exception as e:
        msg = str(e)
        if "already been registered" in msg or "already exists" in msg:
            print(f"  ⚠️   {u['rol'].upper():15}  →  {u['email']}  (ya existía)")
        else:
            print(f"  ❌  {u['rol'].upper():15}  →  {u['email']}  ERROR: {msg}")

print()
print("Credenciales para comunicar al personal:")
print("-" * 55)
for u in USUARIOS:
    print(f"  {u['nombre']}")
    print(f"    Correo:     {u['email']}")
    print(f"    Contraseña: {u['password']}")
    print()
print("IMPORTANTE: Pide a cada usuario que cambie su contraseña")
print("al ingresar por primera vez.")
