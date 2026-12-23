import { useCallback, useEffect, useState } from 'react';
import { TIPOS, detectarTipoPorNombre } from './config/api';
import { AuthService } from './services/auth';
import { DocDB } from './services/db';
import {
  eliminarExpedienteRemoto,
  listarExpedientesRemotos,
} from './services/api';
import { LoginView } from './components/auth/LoginView';
import { Topbar } from './components/layout/Topbar';
import { UploadView } from './components/documents/UploadView';
import { SearchView } from './components/documents/SearchView';
import { ExpedientesView } from './components/documents/ExpedientesView';
import { ChatView } from './components/chat/ChatView';
import { DocumentModal } from './components/documents/DocumentModal';
import { ToastContainer } from './components/layout/ToastContainer';
import type {
  ExpedienteDoc,
  SesionUsuario,
  ToastItem,
  VistaActiva,
} from './types';

const mismoId = (a: string | number, b: string | number) => String(a) === String(b);

export function App() {
  const [sesion, setSesion] = useState<SesionUsuario | null>(() =>
    AuthService.usuarioActual()
  );
  const [vistaActiva, setVistaActiva] = useState<VistaActiva>('cargar');
  const [docs, setDocs] = useState<ExpedienteDoc[]>([]);
  const [docEnVisor, setDocEnVisor] = useState<ExpedienteDoc | null>(null);
  const [sincronizando, setSincronizando] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const notificar = useCallback(
    (tipo: 'success' | 'error' | 'info', mensaje: string) => {
      const id = `${Date.now()}-${Math.random()}`;
      setToasts((prev) => [...prev, { id, tipo, mensaje }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4000);
    },
    []
  );

  const recargarLocal = useCallback(async () => {
    try {
      const lista = await DocDB.obtenerTodos();
      setDocs(lista);
      return lista;
    } catch (err) {
      console.error('Error leyendo IndexedDB:', err);
      return [];
    }
  }, []);

  const sincronizarDesdeNube = useCallback(
    async (silencioso = false) => {
      setSincronizando(true);
      try {
        const remotos = await listarExpedientesRemotos();
        for (const exp of remotos) {
          const tipo =
            exp.tipo && TIPOS[exp.tipo]
              ? exp.tipo
              : detectarTipoPorNombre(exp.nombre_archivo);
          const fecha =
            exp.fecha_subida || exp.creado_en
              ? new Date((exp.fecha_subida || exp.creado_en) as string)
              : exp.fecha_iso
                ? new Date(exp.fecha_iso)
                : new Date();
          const fechaDisplay =
            exp.fecha_display ||
            fecha.toLocaleDateString('es-PE', {
              day: '2-digit',
              month: '2-digit',
              year: 'numeric',
            });
          const entidades =
            exp.entidades && exp.entidades.length > 0
              ? exp.entidades
              : [{ label: 'Estado', value: exp.estado || 'Procesado' }];

          await DocDB.guardar({
            id: String(exp.id),
            nombre: exp.nombre_archivo,
            url: exp.ruta_archivo || null,
            tipo,
            entidades,
            fechaISO: fecha.toISOString(),
            fechaDisplay,
            confianza: exp.confianza ?? null,
            modeloMl: exp.modelo_ml ?? null,
            ocrText:
              exp.ocr_preview ||
              `Documento registrado en UGEL 09: ${exp.nombre_archivo}`,
          });
        }
        await recargarLocal();
        if (!silencioso) {
          notificar('info', 'Expedientes sincronizados con Supabase.');
        }
      } catch {
        if (!silencioso) {
          notificar('error', 'No se pudo conectar con el backend para sincronizar.');
        }
      } finally {
        setSincronizando(false);
      }
    },
    [notificar, recargarLocal]
  );

  useEffect(() => {
    if (!sesion) return;
    void recargarLocal();
    void sincronizarDesdeNube(true);
  }, [sesion, recargarLocal, sincronizarDesdeNube]);

  useEffect(() => {
    if (sesion && vistaActiva === 'expedientes') {
      void sincronizarDesdeNube(true);
    }
  }, [sesion, vistaActiva, sincronizarDesdeNube]);

  const abrirVisor = useCallback(
    async (id: string) => {
      let lista = await DocDB.obtenerTodos();
      let encontrado = lista.find((d) => mismoId(d.id, id));

      if (!encontrado) {
        try {
          const remotos = await listarExpedientesRemotos();
          const enc = remotos.find((e) => mismoId(e.id, id));
          if (enc) {
            const fecha =
              enc.fecha_subida || enc.creado_en
                ? new Date((enc.fecha_subida || enc.creado_en) as string)
                : enc.fecha_iso
                  ? new Date(enc.fecha_iso)
                  : new Date();
            encontrado = {
              id: String(enc.id),
              nombre: enc.nombre_archivo,
              url: enc.ruta_archivo || null,
              tipo:
                enc.tipo && TIPOS[enc.tipo]
                  ? enc.tipo
                  : detectarTipoPorNombre(enc.nombre_archivo),
              entidades:
                enc.entidades && enc.entidades.length > 0
                  ? enc.entidades
                  : [{ label: 'Estado', value: enc.estado || 'Procesado' }],
              fechaISO: fecha.toISOString(),
              fechaDisplay:
                enc.fecha_display ||
                fecha.toLocaleDateString('es-PE', {
                  day: '2-digit',
                  month: '2-digit',
                  year: 'numeric',
                }),
              ocrText:
                enc.ocr_preview ||
                `Documento registrado en UGEL 09: ${enc.nombre_archivo}`,
            };
            await DocDB.guardar(encontrado);
            await recargarLocal();
          }
        } catch {
          // Ignorar error de red al abrir visor
        }
      }

      if (encontrado) {
        setDocEnVisor(encontrado);
      } else {
        notificar('error', 'No se encontró el documento solicitado.');
      }
    },
    [notificar, recargarLocal]
  );

  const descargarDoc = useCallback((doc: ExpedienteDoc) => {
    if (doc.blob) {
      const url = URL.createObjectURL(doc.blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = doc.nombre;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } else if (doc.url) {
      window.open(doc.url, '_blank', 'noopener,noreferrer');
    }
  }, []);

  const eliminarDocPorId = useCallback(
    async (id: string) => {
      const target = docs.find((d) => mismoId(d.id, id));
      const nombre = target ? target.nombre : `expediente #${id}`;
      const confirmado = window.confirm(
        `¿Eliminar "${nombre}"? Se borrará de la nube y del almacenamiento de forma permanente.`
      );
      if (!confirmado) return;

      try {
        await eliminarExpedienteRemoto(id);
      } catch (err) {
        console.warn('Aviso al eliminar en backend:', err);
      }

      await DocDB.eliminar(id);
      if (docEnVisor && mismoId(docEnVisor.id, id)) {
        setDocEnVisor(null);
      }
      await recargarLocal();
      notificar('success', `"${nombre}" eliminado correctamente.`);
    },
    [docEnVisor, docs, notificar, recargarLocal]
  );

  async function handleCerrarSesion() {
    await AuthService.cerrarSesion();
    setSesion(null);
    setDocEnVisor(null);
  }

  if (!sesion) {
    return (
      <>
        <LoginView onLoginSuccess={(s) => setSesion(s)} />
        <ToastContainer toasts={toasts} />
      </>
    );
  }

  return (
    <div className="app-page">
      <Topbar
        sesion={sesion}
        vistaActiva={vistaActiva}
        onCambiarVista={setVistaActiva}
        onCerrarSesion={() => void handleCerrarSesion()}
      />

      <main className="layout">
        {vistaActiva === 'cargar' && (
          <UploadView
            docs={docs}
            onDocGuardado={async () => {
              await recargarLocal();
            }}
            onAbrirVisor={(id) => void abrirVisor(id)}
            onEliminarDoc={(id) => void eliminarDocPorId(id)}
            onNotify={notificar}
          />
        )}

        {vistaActiva === 'buscar' && (
          <SearchView
            docs={docs}
            onAbrirVisor={(id) => void abrirVisor(id)}
            onDescargarDoc={descargarDoc}
            onEliminarDoc={(id) => void eliminarDocPorId(id)}
          />
        )}

        {vistaActiva === 'expedientes' && (
          <ExpedientesView
            docs={docs}
            sincronizando={sincronizando}
            onSincronizar={() => void sincronizarDesdeNube(false)}
            onAbrirVisor={(id) => void abrirVisor(id)}
            onDescargarDoc={descargarDoc}
            onEliminarDoc={(id) => void eliminarDocPorId(id)}
          />
        )}

        {vistaActiva === 'chat' && (
          <ChatView onAbrirVisor={(id) => void abrirVisor(id)} />
        )}

        <footer className="site-foot">
          <span>UGEL 09 — Huaura · Sistema de Gestión Documental</span>
        </footer>
      </main>

      <DocumentModal
        doc={docEnVisor}
        onCerrar={() => setDocEnVisor(null)}
        onDescargar={descargarDoc}
        onEliminar={(id) => void eliminarDocPorId(id)}
      />

      <ToastContainer toasts={toasts} />
    </div>
  );
}

export default App;
