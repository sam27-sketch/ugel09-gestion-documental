import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { Sparkles, X } from 'lucide-react';
import {
  EXT_PERMITIDAS,
  MAX_BYTES,
  TIPOS,
  detectarTipoPorNombre,
} from '../../config/api';
import { subirDocumento } from '../../services/api';
import { DocDB } from '../../services/db';
import type { ExpedienteDoc } from '../../types';

interface UploadViewProps {
  docs: ExpedienteDoc[];
  onDocGuardado: (doc: ExpedienteDoc) => Promise<void>;
  onAbrirVisor: (id: string) => void;
  onEliminarDoc: (id: string) => void;
  onNotify: (tipo: 'success' | 'error' | 'info', mensaje: string) => void;
}

export function UploadView({
  docs,
  onDocGuardado,
  onAbrirVisor,
  onEliminarDoc,
  onNotify,
}: UploadViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [procesando, setProcesando] = useState(false);
  const [nombreArchivo, setNombreArchivo] = useState('');
  const [estadoProceso, setEstadoProceso] = useState('');
  const [progreso, setProgreso] = useState(0);
  const [esErrorProceso, setEsErrorProceso] = useState(false);
  const [ultimoResultado, setUltimoResultado] = useState<ExpedienteDoc | null>(null);

  function resetInput() {
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  function mostrarError(msg: string) {
    setProcesando(true);
    setEsErrorProceso(true);
    setEstadoProceso(msg);
    setProgreso(100);
    onNotify('error', msg);
    resetInput();
  }

  async function handleFile(file: File) {
    setUltimoResultado(null);
    setProcesando(true);
    setEsErrorProceso(false);
    setNombreArchivo(file.name);
    setProgreso(0);

    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (!(EXT_PERMITIDAS as readonly string[]).includes(ext)) {
      mostrarError('Formato no permitido. Usa PDF, JPG o PNG.');
      return;
    }
    if (file.size > MAX_BYTES) {
      mostrarError('El archivo supera los 25 MB permitidos.');
      return;
    }

    const etapas = [
      { label: 'Subiendo a Supabase (Storage)...', pct: 25 },
      { label: 'Extrayendo texto (OCR + IA)...', pct: 55 },
      { label: 'Generando vectores y guardando registro...', pct: 85 },
    ];
    let paso = 0;
    let terminado = false;

    const timer = window.setInterval(() => {
      if (terminado || paso >= etapas.length) {
        clearInterval(timer);
        return;
      }
      setEstadoProceso(etapas[paso].label);
      setProgreso(etapas[paso].pct);
      paso += 1;
    }, 750);

    setEstadoProceso(etapas[0].label);
    setProgreso(etapas[0].pct);
    paso = 1;

    try {
      const backendData = await subirDocumento(file);
      terminado = true;
      clearInterval(timer);
      setEstadoProceso('Listo');
      setProgreso(100);

      const cl = backendData.clasificacion;
      const hoy = new Date();
      const tipo = cl?.tipo && TIPOS[cl.tipo] ? cl.tipo : detectarTipoPorNombre(file.name);
      // Usar siempre la fecha del día en que se sube el documento
      const fechaDisplay = hoy.toLocaleDateString('es-PE', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      });
      const entidades =
        cl?.entidades && cl.entidades.length > 0
          ? cl.entidades
          : [{ label: 'Fecha de subida', value: fechaDisplay }];
      const fechaISO = hoy.toISOString();
      const ocrText = backendData.texto?.trim()
        ? backendData.texto
        : `No se pudo extraer texto del archivo ${file.name}.`;

      const nuevoDoc: ExpedienteDoc = {
        id:
          backendData.db_data?.[0]?.id != null
            ? String(backendData.db_data[0].id)
            : `${Date.now()}`,
        nombre: file.name,
        tipo,
        entidades,
        ocrText,
        fechaISO,
        fechaDisplay,
        confianza: cl?.confianza ?? null,
        modeloMl: cl?.modelo_ml ?? null,
        mimeType: file.type,
        blob: file,
        url: backendData.url || null,
      };

      try {
        await DocDB.guardar(nuevoDoc);
      } catch (err) {
        console.error('No se pudo guardar la copia local:', err);
      }

      await onDocGuardado(nuevoDoc);

      window.setTimeout(() => {
        setProcesando(false);
        setUltimoResultado(nuevoDoc);
        resetInput();
        onNotify('success', `"${file.name}" procesado como ${TIPOS[tipo].etiqueta}.`);
      }, 450);
    } catch (err) {
      terminado = true;
      clearInterval(timer);
      const sinConexion = err instanceof TypeError;
      const msg = sinConexion
        ? 'No se pudo conectar con el backend. ¿Está encendido en el puerto 8000?'
        : `Error del servidor: ${err instanceof Error ? err.message : String(err)}`;
      mostrarError(msg);
    }
  }

  function onFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) void handleFile(file);
  }

  function onDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void handleFile(file);
  }

  const tipoResult = ultimoResultado ? TIPOS[ultimoResultado.tipo] : null;

  return (
    <section className="view is-active" id="view-cargar" aria-labelledby="intake-title">
      <div className="hero">
        <div className="hero-copy">
          <div className="hero-badge">
            <Sparkles size={14} />
            <span>OCR + IA RAG · React & TypeScript</span>
          </div>
          <h1 id="intake-title">Sube un documento escaneado</h1>
          <p className="intake-hint">
            El sistema extrae el texto, identifica el tipo de documento y lo deja listo
            para buscar en segundos.
          </p>
        </div>
        <div className="hero-sheets" aria-hidden="true">
          <span className="sheet sheet--1" />
          <span className="sheet sheet--2" />
          <span className="sheet sheet--3" />
        </div>
      </div>

      <div className="view-main view-main--pull">
        <div
          className={`dropzone ${dragOver ? 'is-dragover' : ''}`}
          tabIndex={0}
          role="button"
          aria-label="Arrastra un archivo o haz clic para seleccionarlo"
          onClick={() => fileInputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          onDragEnter={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            setDragOver(false);
          }}
          onDrop={onDrop}
        >
          <span className="dropzone-beam" aria-hidden="true" />
          <div className="dropzone-tab">Expediente nuevo</div>
          <svg
            className="dropzone-icon"
            width="44"
            height="52"
            viewBox="0 0 40 48"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <path
              d="M4 4C4 1.79086 5.79086 0 8 0H24L36 12V44C36 46.2091 34.2091 48 32 48H8C5.79086 48 4 46.2091 4 44V4Z"
              fill="#FFFFFF"
              stroke="#0B1F33"
              strokeWidth="1.8"
            />
            <path d="M24 0V8C24 10.2091 25.7909 12 28 12H36" stroke="#0B1F33" strokeWidth="1.8" />
            <path
              d="M20 20V34M20 20L14 26M20 20L26 26"
              stroke="#0E7C86"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <p className="dropzone-label">Arrastra el PDF o la imagen aquí</p>
          <p className="dropzone-or">o</p>
          <button
            type="button"
            className="btn-primary"
            onClick={(e) => {
              e.stopPropagation();
              fileInputRef.current?.click();
            }}
          >
            Elegir archivo
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.jpg,.jpeg,.png"
            hidden
            onChange={onFileChange}
          />
          <p className="dropzone-formats">PDF, JPG o PNG · hasta 25&nbsp;MB</p>
        </div>

        {procesando && (
          <div className="processing">
            <div className="processing-row">
              <span className="processing-name">{nombreArchivo}</span>
              <span className={`processing-status ${esErrorProceso ? 'is-error' : ''}`}>
                {estadoProceso}
              </span>
            </div>
            <div className="processing-bar">
              <div
                className={`processing-fill ${esErrorProceso ? 'is-error' : ''}`}
                style={{ width: `${progreso}%` }}
              />
            </div>
          </div>
        )}

        {ultimoResultado && tipoResult && (
          <div className="result-card">
            <span className={`result-tab ${tipoResult.claseTab}`} />
            <div className="result-body">
              <div className="result-header-line">
                <span className="result-eyebrow">Clasificado con Machine Learning</span>
                {typeof ultimoResultado.confianza === 'number' && ultimoResultado.confianza > 0 && (
                  <span className="ml-badge" title={ultimoResultado.modeloMl || 'Modelo scikit-learn'}>
                    {Math.round(ultimoResultado.confianza * 100)}% confianza
                  </span>
                )}
              </div>
              <span className="result-tipo">{tipoResult.etiqueta}</span>
              <ul className="result-entities">
                {ultimoResultado.entidades.map((ent, idx) => (
                  <li key={`${ent.label}-${idx}`}>
                    <span>{ent.label}</span>
                    <strong>{ent.value}</strong>
                  </li>
                ))}
              </ul>
            </div>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => onAbrirVisor(ultimoResultado.id)}
            >
              Ver documento
            </button>
          </div>
        )}
      </div>

      <aside className="tray tray--pull" aria-labelledby="tray-title">
        <h2 id="tray-title">Bandeja reciente</h2>
        {docs.length === 0 ? (
          <p className="tray-empty">Aún no subes ningún documento.</p>
        ) : (
          <ul className="tray-list">
            {docs.slice(0, 6).map((doc, i) => {
              const t = TIPOS[doc.tipo] || TIPOS.oficio;
              return (
                <li
                  key={doc.id}
                  className="tray-item"
                  style={{ animationDelay: `${i * 40}ms` }}
                >
                  <span className={`tray-tab ${t.claseTab}`} />
                  <div className="tray-body">
                    <span className="tray-name">{doc.nombre}</span>
                    <span className="tray-meta">
                      Clasificado como {t.etiqueta} · {doc.fechaDisplay}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="btn-tray-ver"
                    onClick={() => onAbrirVisor(doc.id)}
                  >
                    Ver
                  </button>
                  <button
                    type="button"
                    className="btn-tray-eliminar"
                    title="Eliminar"
                    onClick={() => onEliminarDoc(doc.id)}
                  >
                    <X size={13} />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </aside>

      <section className="how" aria-label="Flujo inteligente de procesamiento">
        <h2>De la hoja al expediente en cuatro pasos</h2>
        <p className="how-lead">
          Arquitectura modular con extracción óptica, clasificación automática con IA y búsqueda semántica.
        </p>
        <ol className="how-list">
          <li>
            <span className="how-num">1</span>
            <h3>Carga segura</h3>
            <p>Validación estricta de formato y peso hasta 25 MB hacia Supabase Storage.</p>
          </li>
          <li>
            <span className="how-num">2</span>
            <h3>Lectura OCR + Visión</h3>
            <p>PyMuPDF, Tesseract OCR y Gemini Vision leen tanto PDFs digitales como escaneos.</p>
          </li>
          <li>
            <span className="how-num">3</span>
            <h3>Clasificación ML</h3>
            <p>Modelo local TF-IDF + SVM (scikit-learn) predice la categoría sin depender de APIs externas.</p>
          </li>
          <li>
            <span className="how-num">4</span>
            <h3>Búsqueda RAG</h3>
            <p>Genera embeddings vectoriales en pgvector para responder consultas en el chat.</p>
          </li>
        </ol>
      </section>
    </section>
  );
}
