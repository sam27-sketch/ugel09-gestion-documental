import { FileText, Cpu, ShieldCheck, Database } from 'lucide-react';
import { TIPOS } from '../../config/api';
import type { ExpedienteDoc, TipoDocumento } from '../../types';

interface DashboardStatsProps {
  docs: ExpedienteDoc[];
}

export function DashboardStats({ docs }: DashboardStatsProps) {
  const total = docs.length;
  const conEntidades = docs.filter((d) => d.entidades && d.entidades.length > 0).length;
  const hoyDisplay = new Date().toLocaleDateString('es-PE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  const subidosHoy = docs.filter((d) => d.fechaDisplay === hoyDisplay).length;

  const conteoPorTipo = (Object.keys(TIPOS) as TipoDocumento[]).map((clave) => {
    const count = docs.filter((d) => d.tipo === clave).length;
    const pct = total > 0 ? Math.round((count / total) * 100) : 0;
    return {
      clave,
      etiqueta: TIPOS[clave].etiqueta,
      color: TIPOS[clave].color,
      count,
      pct,
    };
  });

  return (
    <section className="stats-section" aria-label="Indicadores del repositorio">
      <div className="stats-grid">
        <article className="stat-card">
          <div className="stat-head">
            <span>Total expedientes</span>
            <FileText className="stat-icon" size={17} />
          </div>
          <div className="stat-value">{total}</div>
          <span className="stat-sub">Sincronizados con Supabase</span>
        </article>

        <article className="stat-card">
          <div className="stat-head">
            <span>Clasificados con ML</span>
            <Cpu className="stat-icon" size={17} />
          </div>
          <div className="stat-value">{conEntidades}</div>
          <span className="stat-sub">TF-IDF + SVM Lineal (local)</span>
        </article>

        <article className="stat-card">
          <div className="stat-head">
            <span>Ingresados hoy</span>
            <Database className="stat-icon" size={17} />
          </div>
          <div className="stat-value">{subidosHoy}</div>
          <span className="stat-sub">Fecha actual: {hoyDisplay}</span>
        </article>

        <article className="stat-card">
          <div className="stat-head">
            <span>Límite y seguridad</span>
            <ShieldCheck className="stat-icon" size={17} />
          </div>
          <div className="stat-value">25 MB</div>
          <span className="stat-sub">PDF, JPG y PNG verificados</span>
        </article>
      </div>

      <div className="dist-card">
        <h3 className="dist-title">Distribución documental por categoría</h3>
        <div className="dist-bars">
          {conteoPorTipo.map((item) => (
            <div key={item.clave} className="dist-item">
              <div className="dist-label-row">
                <span>{item.etiqueta}</span>
                <span className="dist-count">
                  {item.count} ({item.pct}%)
                </span>
              </div>
              <div className="dist-track">
                <div
                  className="dist-fill"
                  style={{
                    width: `${item.pct}%`,
                    backgroundColor: item.color,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
