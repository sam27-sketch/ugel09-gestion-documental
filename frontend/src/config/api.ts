import type { TipoDocumento } from '../types';

declare global {
  interface Window {
    UGEL_API_URL?: string;
  }
}

export const API_URL: string =
  import.meta.env.VITE_API_URL ||
  window.UGEL_API_URL ||
  localStorage.getItem('ugel_api_url') ||
  (['localhost', '127.0.0.1', ''].includes(window.location.hostname)
    ? 'http://127.0.0.1:8000'
    : window.location.origin.replace(/:\d+$/, ':8000'));

export const EXT_PERMITIDAS = ['pdf', 'jpg', 'jpeg', 'png'] as const;
export const MAX_BYTES = 25 * 1024 * 1024; // 25 MB

export const TIPOS: Record<
  TipoDocumento,
  { etiqueta: string; claseTab: string; color: string }
> = {
  oficio: {
    etiqueta: 'Oficio',
    claseTab: 'tray-tab--oficio',
    color: '#2457D6',
  },
  informe: {
    etiqueta: 'Informe',
    claseTab: 'tray-tab--informe',
    color: '#7C3AED',
  },
  resolucion: {
    etiqueta: 'Resolución',
    claseTab: 'tray-tab--resolucion',
    color: '#C8323C',
  },
  memorando: {
    etiqueta: 'Memorándum',
    claseTab: 'tray-tab--memorando',
    color: '#1B7F55',
  },
  expediente: {
    etiqueta: 'Expediente docente',
    claseTab: 'tray-tab--expediente',
    color: '#A86A00',
  },
};

export function detectarTipoPorNombre(nombreArchivo: string): TipoDocumento {
  const n = nombreArchivo.toLowerCase();
  if (n.includes('resoluc')) return 'resolucion';
  if (n.includes('informe')) return 'informe';
  if (n.includes('memo')) return 'memorando';
  if (n.includes('oficio')) return 'oficio';
  if (n.includes('expedient') || n.includes('docente')) return 'expediente';
  return 'oficio';
}
