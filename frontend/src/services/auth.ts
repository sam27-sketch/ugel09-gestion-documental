import { createClient } from '@supabase/supabase-js';
import type { SesionUsuario } from '../types';

const SUPABASE_URL = 'https://mzsuyuqtjcbqcafgwlyd.supabase.co';
const SUPABASE_ANON =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im16c3V5dXF0amNicWNhZmd3bHlkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODk1NzE2NzIsImV4cCI6MjEwNTE0NzY3Mn0.OidXNws3ABZFVnpJFlGm6dlJjoBx7WI-3YATULiCTyo';

const sb = createClient(SUPABASE_URL, SUPABASE_ANON);
const SESSION_KEY = 'ugel09_sesion';

export const AuthService = {
  usuarioActual(): SesionUsuario | null {
    try {
      const raw =
        localStorage.getItem(SESSION_KEY) ||
        sessionStorage.getItem(SESSION_KEY);
      return raw ? (JSON.parse(raw) as SesionUsuario) : null;
    } catch {
      return null;
    }
  },

  async intentarIngreso(
    email: string,
    clave: string,
    recordar = false
  ): Promise<{ ok: true; sesion: SesionUsuario } | { ok: false; error: string }> {
    if (!email.includes('@')) {
      return {
        ok: false,
        error: 'Ingresa el correo completo (ej. director@ugel09.gob.pe).',
      };
    }

    try {
      const { data, error } = await sb.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password: clave,
      });

      if (error || !data?.user) {
        return { ok: false, error: 'Correo o contraseña incorrectos.' };
      }

      const meta = (data.user.user_metadata || {}) as Record<string, string>;
      const sesion: SesionUsuario = {
        id: data.user.id,
        email: data.user.email || email,
        nombre: meta.nombre || email.split('@')[0],
        area: meta.area || 'Órgano de Dirección',
        rol: meta.rol || 'usuario',
        token: data.session?.access_token || '',
      };

      localStorage.removeItem(SESSION_KEY);
      sessionStorage.removeItem(SESSION_KEY);
      (recordar ? localStorage : sessionStorage).setItem(
        SESSION_KEY,
        JSON.stringify(sesion)
      );

      return { ok: true, sesion };
    } catch (err) {
      const msg = String(err instanceof Error ? err.message : err);
      if (
        msg.includes('Failed to fetch') ||
        msg.includes('NetworkError') ||
        msg.includes('Load failed')
      ) {
        return {
          ok: false,
          error: 'Sin conexión a internet. Verifica tu red e intenta de nuevo.',
        };
      }
      return { ok: false, error: 'Correo o contraseña incorrectos.' };
    }
  },

  async cerrarSesion(): Promise<void> {
    localStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(SESSION_KEY);
    try {
      await sb.auth.signOut();
    } catch {
      // Ignorar si no hay red al cerrar sesión
    }
  },
};

export function authHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const s = AuthService.usuarioActual();
  const headers: Record<string, string> = { ...extra };
  if (s?.token) {
    headers['Authorization'] = `Bearer ${s.token}`;
  }
  return headers;
}
