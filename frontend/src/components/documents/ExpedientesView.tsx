import { RefreshCw, Eye, Download, Trash2 } from 'lucide-react';
import { TIPOS } from '../../config/api';
import { DashboardStats } from './DashboardStats';
import type { ExpedienteDoc } from '../../types';

interface ExpedientesViewProps {
  docs: ExpedienteDoc[];
  sincronizando: boolean;
  onSincronizar: () => void;
  onAbrirVisor: (id: string) => void;
  onDescargarDoc: (doc: ExpedienteDoc) => void;
  onEliminarDoc: (id: string) => void;
}

export function ExpedientesView({
  docs,
  sincronizando,
  onSincronizar,
  onAbrirVisor,
  onDescargarDoc,
  onEliminarDoc,
}: ExpedientesViewProps) {
  return (
    <section
      className="view is-active"
      id="view-expedientes"
      aria-labelledby="exp-title"
    >
      <div className="view-main view-main--wide">
        <div className="exp-header-row">
          <div>
            <h1 id="exp-title">Todos los expedientes</h1>
            <p className="intake-hint">
              Panel de analítica e historial completo de documentos procesados por el sistema.
            </p>
          </div>
          <button
            type="button"
            className="btn-secondary"
            onClick={onSincronizar}
            disabled={sincronizando}
          >
            <RefreshCw size={14} />
            <span>{sincronizando ? 'Sincronizando…' : 'Actualizar desde nube'}</span>
          </button>
        </div>

        <DashboardStats docs={docs} />

        {docs.length === 0 ? (
          <p className="search-empty">Todavía no hay expedientes registrados.</p>
        ) : (
          <table className="doc-table">
            <thead>
              <tr>
                <th>Documento</th>
                <th>Tipo</th>
                <th>Fecha</th>
                <th className="doc-table-actions">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {docs.map((doc, i) => {
                const t = TIPOS[doc.tipo] || TIPOS.oficio;
                return (
                  <tr key={doc.id} style={{ animationDelay: `${i * 25}ms` }}>
                    <td>{doc.nombre}</td>
                    <td>
                      <span className={`type-pill type-pill--${doc.tipo || 'oficio'}`}>
                        {t.etiqueta}
                      </span>
                    </td>
                    <td>{doc.fechaDisplay}</td>
                    <td className="doc-table-actions">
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
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
