import { useMemo, useState } from 'react';
import { Search, Eye, Download, Trash2 } from 'lucide-react';
import { TIPOS } from '../../config/api';
import type { ExpedienteDoc, TipoDocumento } from '../../types';

interface SearchViewProps {
  docs: ExpedienteDoc[];
  onAbrirVisor: (id: string) => void;
  onDescargarDoc: (doc: ExpedienteDoc) => void;
  onEliminarDoc: (id: string) => void;
}

type FiltroTipo = 'todos' | TipoDocumento;

const FILTROS: Array<{ id: FiltroTipo; label: string }> = [
  { id: 'todos', label: 'Todos' },
  { id: 'oficio', label: 'Oficio' },
  { id: 'informe', label: 'Informe' },
  { id: 'resolucion', label: 'Resolución' },
  { id: 'memorando', label: 'Memorándum' },
  { id: 'expediente', label: 'Expediente docente' },
];

export function SearchView({
  docs,
  onAbrirVisor,
  onDescargarDoc,
  onEliminarDoc,
}: SearchViewProps) {
  const [termino, setTermino] = useState('');
  const [filtroTipo, setFiltroTipo] = useState<FiltroTipo>('todos');

  const filtrados = useMemo(() => {
    const q = termino.trim().toLowerCase();
    return docs.filter((doc) => {
      if (filtroTipo !== 'todos' && doc.tipo !== filtroTipo) return false;
      if (!q) return true;
      const t = TIPOS[doc.tipo] || TIPOS.oficio;
      const textoBusqueda = [
        doc.nombre,
        t.etiqueta,
        doc.ocrText,
        ...(doc.entidades || []).map((e) => e.value),
      ]
        .join(' ')
        .toLowerCase();
      return textoBusqueda.includes(q);
    });
  }, [docs, termino, filtroTipo]);

  return (
    <section className="view is-active" id="view-buscar" aria-labelledby="search-title">
      <div className="view-main view-main--wide">
        <h1 id="search-title">Buscar en el archivo</h1>
        <p className="intake-hint">
          Busca por nombre de expediente, tipo de documento, nombre o DNI extraído.
        </p>

        <div className="search-bar">
          <Search size={18} color="#55687A" />
          <input
            type="search"
            placeholder="Ej. Ramírez, Resolución, 045-2026…"
            autoComplete="off"
            value={termino}
            onChange={(e) => setTermino(e.target.value)}
          />
        </div>

        <div className="filter-row">
          {FILTROS.map((f) => (
            <button
              key={f.id}
              type="button"
              className={`filter-chip ${filtroTipo === f.id ? 'is-active' : ''}`}
              onClick={() => setFiltroTipo(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>

        {filtrados.length === 0 ? (
          <p className="search-empty">No se encontraron documentos con esos criterios.</p>
        ) : (
          <ul className="search-results">
            {filtrados.map((doc, i) => {
              const t = TIPOS[doc.tipo] || TIPOS.oficio;
              return (
                <li
                  key={doc.id}
                  className="search-result"
                  style={{ animationDelay: `${i * 30}ms` }}
                >
                  <span className={`tray-tab ${t.claseTab}`} />
                  <div className="tray-body">
                    <span className="tray-name">{doc.nombre}</span>
                    <span className="tray-meta">
                      {t.etiqueta} · {doc.fechaDisplay}
                    </span>
                  </div>
                  <div className="search-result-actions">
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => onAbrirVisor(doc.id)}
                    >
                      <Eye size={14} />
                      <span>Ver</span>
                    </button>
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => onDescargarDoc(doc)}
                    >
                      <Download size={14} />
                      <span>Descargar</span>
                    </button>
                    <button
                      type="button"
                      className="btn-danger"
                      onClick={() => onEliminarDoc(doc.id)}
                    >
                      <Trash2 size={14} />
                      <span>Eliminar</span>
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
