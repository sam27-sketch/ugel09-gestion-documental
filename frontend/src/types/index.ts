export type TipoDocumento =
  | 'oficio'
  | 'informe'
  | 'resolucion'
  | 'memorando'
  | 'expediente';

export type VistaActiva = 'cargar' | 'buscar' | 'expedientes' | 'chat';

export interface EntidadDetectada {
  label: string;
  value: string;
}

export interface ExpedienteDoc {
  id: string;
  nombre: string;
  tipo: TipoDocumento;
  entidades: EntidadDetectada[];
  ocrText: string;
  fechaISO: string;
  fechaDisplay: string;
  confianza?: number | null;
  modeloMl?: string | null;
  mimeType?: string;
  blob?: Blob;
  url?: string | null;
}

export interface SesionUsuario {
  id: string;
  email: string;
  nombre: string;
  area: string;
  rol: string;
  token: string;
}

export interface FuenteDocumento {
  id: string;
  nombre: string;
  url?: string;
}

export interface ChatMensaje {
  id: string;
  autor: 'user' | 'ia';
  texto: string;
  fuentes?: FuenteDocumento[];
  esError?: boolean;
  cargando?: boolean;
}

export interface BackendClasificacion {
  tipo: TipoDocumento | null;
  etiqueta: string | null;
  entidades: EntidadDetectada[];
  fecha_iso: string | null;
  fecha_display: string | null;
  confianza?: number | null;
  modelo_ml?: string | null;
}

export interface BackendUploadResponse {
  clasificacion?: BackendClasificacion;
  texto?: string;
  mensaje?: string;
  metodo_extraccion?: string;
  archivo?: string;
  url?: string;
  fragmentos?: number;
  db_data?: Array<{ id: number | string }>;
  error?: string;
}

export interface BackendExpedienteItem {
  id: number | string;
  nombre_archivo: string;
  ruta_archivo?: string | null;
  estado?: string;
  tipo?: TipoDocumento | null;
  entidades?: EntidadDetectada[];
  fecha_iso?: string | null;
  fecha_display?: string | null;
  confianza?: number | null;
  modelo_ml?: string | null;
  fecha_subida?: string | null;
  creado_en?: string | null;
  ocr_preview?: string;
}

export interface ToastItem {
  id: string;
  tipo: 'success' | 'error' | 'info';
  mensaje: string;
}
