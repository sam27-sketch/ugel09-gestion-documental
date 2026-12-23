"""
Script para reiniciar las tablas de la base de datos de Supabase y dejarlas como nuevas (desde 0).
Ejecutar con: python limpiar_tablas.py
"""
import os
import sys
from dotenv import load_dotenv
from supabase import create_client, Client

sys.stdout.reconfigure(encoding='utf-8')

env_path = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), ".env")
if not os.path.exists(env_path):
    env_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".env")
load_dotenv(dotenv_path=env_path)

url = os.environ.get("SUPABASE_URL")
key = os.environ.get("SUPABASE_KEY")

if not url or not key:
    print("Error: No se encontraron SUPABASE_URL o SUPABASE_KEY en backend/.env")
    sys.exit(1)

supabase: Client = create_client(url, key)

print("=" * 55)
print("  REINICIANDO BASE DE DATOS DE LA UGEL 09")
print("=" * 55)

try:
    print("\n1. Vaciando tablas y reiniciando contador del ID a 1...")
    try:
        # Intenta usar la función RPC que hace RESTART IDENTITY
        supabase.rpc("reiniciar_tablas").execute()
        print("   ✓ Tablas vaciadas y contador de ID reiniciado a 1 correctamente.")
    except Exception as e_rpc:
        # Fallback estándar si aún no ejecutó la función en Supabase
        supabase.table("document_chunks").delete().neq("id", "00000000-0000-0000-0000-000000000000").execute()
        res_exp = supabase.table("expedientes").delete().neq("id", "00000000-0000-0000-0000-000000000000").execute()
        print(f"   ✓ Registros eliminados de expedientes y chunks.")
        print(f"   ℹ Para que el ID vuelva a 1, ejecuta en el SQL Editor de Supabase:")
        print(f"     TRUNCATE TABLE document_chunks, expedientes RESTART IDENTITY CASCADE;")

    print("\n3. Limpiando archivos del Storage de Supabase ('documentos')...")
    try:
        archivos = supabase.storage.from_("documentos").list()
        nombres = [a["name"] for a in archivos if a.get("name") and a["name"] != ".emptyFolderPlaceholder"]
        if nombres:
            supabase.storage.from_("documentos").remove(nombres)
            print(f"   ✓ {len(nombres)} archivo(s) eliminados del almacenamiento.")
        else:
            print("   ✓ El almacenamiento ya estaba vacío.")
    except Exception as e_st:
        print(f"   ⚠ Nota sobre el almacenamiento: {e_st}")

    print("\n" + "=" * 55)
    print("  ¡LISTO! Todas las tablas de Supabase están vacías (desde 0).")
    print("=" * 55)

except Exception as e:
    print(f"\n❌ Error al limpiar la base de datos: {e}")
