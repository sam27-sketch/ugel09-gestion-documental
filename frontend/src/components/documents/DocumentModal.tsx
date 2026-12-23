import { useEffect, useState } from 'react';
import { X, Download, Trash2 } from 'lucide-react';
import { TIPOS } from '../../config/api';
import type { ExpedienteDoc } from '../../types';

interface DocumentModalProps {
  doc: ExpedienteDoc | null;
  onCerrar: () => void;
  onDescargar: (doc: ExpedienteDoc) => void;
  onEliminar: (id: string) => void;
}

export function DocumentModal({
  doc,
  onCerrar,
  onDescargar,
  onEliminar,
}: DocumentModalProps) {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!doc) {
      setObjectUrl(null);
      return;
    }

    if (doc.blob) {
      const url = URL.createObjectURL(doc.blob);
      setObjectUrl(url);
      return () => URL.revokeObjectURL(url);
    }

    setObjectUrl(doc.url || null);
  }, [doc]);

  useEffect(() => {
    if (!doc) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCerrar();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [doc, onCerrar]);

  if (!doc) return null;

  const t = TIPOS[doc.tipo] || TIPOS.oficio;
  const isImg =
    (doc.mimeType && doc.mimeType.startsWith('image/')) ||
    /\.(jpg|jpeg|png|webp)$/i.test(doc.nombre);
  const isPdf = doc.mimeType === 'application/pdf' || /\.pdf$/i.test(doc.nombre);

  return (
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCerrar();
      }}
    >
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="modalTitle">
        <header className="modal-header">
          <div>
            <span className="result-eyebrow">{t.etiqueta}</span>
            <h2 id="modalTitle">{doc.nombre}</h2>
          </div>
          <button
            type="button"
            className="modal-close"
            onClick={onCerrar}
            aria-label="Cerrar"
          >
            <X size={16} />
          </button>
        </header>

        <div className="modal-body">
          <div className="modal-preview">
            {objectUrl && isImg ? (
              <img src={objectUrl} alt={`Vista previa de ${doc.nombre}`} />
            ) : objectUrl && isPdf ? (
              <iframe src={objectUrl} title={`Vista previa de ${doc.nombre}`} />
            ) : (
              <p className="modal-preview-fallback">
                No hay vista previa disponible para este formato. Usa &quot;Descargar documento&quot;
                para abrirlo.
              </p>
            )}
          </div>

          <div className="modal-meta">
            <h3>Entidades extraídas</h3>
            <ul className="result-entities">
              {(doc.entidades || []).map((ent, idx) => (
                <li key={`${ent.label}-${idx}`}>
                  <span>{ent.label}</span>
                  <strong>{ent.value}</strong>
                </li>
              ))}
            </ul>
            <h3>Texto reconocido (OCR)</h3>
            <p className="modal-ocr-text">{doc.ocrText || ''}</p>
          </div>
        </div>

        <footer className="modal-footer">
          <button
            type="button"
            className="btn-danger"
            onClick={() => onEliminar(doc.id)}
          >
            <Trash2 size={14} />
            <span>Eliminar documento</span>
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={() => onDescargar(doc)}
          >
            <Download size={14} />
            <span>Descargar documento</span>
          </button>
        </footer>
      </div>
    </div>
  );
}
