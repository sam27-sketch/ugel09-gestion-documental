import { API_URL } from '../config/api';
import { authHeaders } from './auth';
import type {
  BackendExpedienteItem,
  BackendUploadResponse,
  FuenteDocumento,
} from '../types';

export async function subirDocumento(file: File): Promise<BackendUploadResponse> {
  const formData = new FormData();
  formData.append('file', file);

  const res = await fetch(`${API_URL}/upload/`, {
    method: 'POST',
    headers: authHeaders(),
    body: formData,
  });

  const data = (await res.json().catch(() => ({}))) as BackendUploadResponse;
  if (!res.ok) {
    throw new Error(data.error || `El servidor respondió con error ${res.status}`);
  }
  return data;
}

export async function listarExpedientesRemotos(): Promise<BackendExpedienteItem[]> {
  const res = await fetch(`${API_URL}/expedientes/`, {
    headers: authHeaders(),
  });
  if (!res.ok) {
    throw new Error(`Error ${res.status} al sincronizar expedientes`);
  }
  const data = (await res.json()) as {
    ok?: boolean;
    expedientes?: BackendExpedienteItem[];
  };
  return data.ok && Array.isArray(data.expedientes) ? data.expedientes : [];
}

export async function eliminarExpedienteRemoto(id: string): Promise<void> {
  const res = await fetch(`${API_URL}/expedientes/${id}`, {
    method: 'DELETE',
    headers: authHeaders(),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || `Error ${res.status} al eliminar en la nube`);
  }
}

export async function consultarChatIA(pregunta: string): Promise<{
  respuesta: string;
  fuentes: FuenteDocumento[];
}> {
  const res = await fetch(`${API_URL}/chat/`, {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ pregunta }),
  });

  const data = (await res.json().catch(() => ({}))) as {
    respuesta?: string;
    fuentes?: FuenteDocumento[];
    error?: string;
  };

  if (!res.ok) {
    throw new Error(data.error || `Error ${res.status}`);
  }

  return {
    respuesta: data.respuesta || 'El servidor no devolvió una respuesta.',
    fuentes: Array.isArray(data.fuentes) ? data.fuentes : [],
  };
}
