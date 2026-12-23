import { useEffect, useRef, useState } from 'react';
import { Send, FileText } from 'lucide-react';
import { consultarChatIA } from '../../services/api';
import type { ChatMensaje } from '../../types';

interface ChatViewProps {
  onAbrirVisor: (id: string) => void;
}

const MENSAJE_BIENVENIDA: ChatMensaje = {
  id: 'welcome',
  autor: 'ia',
  texto:
    '¡Hola! Soy el asistente inteligente de la UGEL 09. Puedo leer todos los anexos, oficios y resoluciones que hayas subido. ¿Qué deseas buscar o consultar hoy?',
};

export function ChatView({ onAbrirVisor }: ChatViewProps) {
  const [mensajes, setMensajes] = useState<ChatMensaje[]>([MENSAJE_BIENVENIDA]);
  const [pregunta, setPregunta] = useState('');
  const [enviando, setEnviando] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [mensajes]);

  async function enviar() {
    const texto = pregunta.trim();
    if (!texto || enviando) return;

    const userMsg: ChatMensaje = {
      id: `user-${Date.now()}`,
      autor: 'user',
      texto,
    };
    const loadingId = `loading-${Date.now()}`;
    const loadingMsg: ChatMensaje = {
      id: loadingId,
      autor: 'ia',
      texto: 'Analizando expedientes de la UGEL...',
      cargando: true,
    };

    setMensajes((prev) => [...prev, userMsg, loadingMsg]);
    setPregunta('');
    setEnviando(true);

    try {
      const data = await consultarChatIA(texto);
      setMensajes((prev) =>
        prev
          .filter((m) => m.id !== loadingId)
          .concat({
            id: `ia-${Date.now()}`,
            autor: 'ia',
            texto: data.respuesta,
            fuentes: data.fuentes,
          })
      );
    } catch (err) {
      const sinConexion = err instanceof TypeError;
      const errMsg = sinConexion
        ? 'Hubo un error de conexión con el servidor. ¿Está el backend encendido?'
        : `El servidor devolvió un error: ${err instanceof Error ? err.message : String(err)}`;

      setMensajes((prev) =>
        prev
          .filter((m) => m.id !== loadingId)
          .concat({
            id: `err-${Date.now()}`,
            autor: 'ia',
            texto: errMsg,
            esError: true,
          })
      );
    } finally {
      setEnviando(false);
      inputRef.current?.focus();
    }
  }

  return (
    <section className="view is-active" id="view-chat" aria-labelledby="chat-title">
      <div className="view-main view-main--wide">
        <h1 id="chat-title">Asistente IA de la UGEL 09</h1>
        <p className="intake-hint">
          Hazle preguntas al sistema sobre el contenido de todos los documentos y expedientes escaneados.
        </p>

        <div className="chat-container">
          <div className="chat-messages">
            {mensajes.map((m) => (
              <div
                key={m.id}
                className={`chat-message ${m.autor} ${m.cargando ? 'is-loading' : ''} ${
                  m.esError ? 'is-error' : ''
                }`.trim()}
              >
                <div className="chat-text">{m.texto}</div>

                {m.fuentes && m.fuentes.length > 0 && (
                  <div className="chat-sources">
                    <span className="chat-sources-title">📌 Expedientes de referencia:</span>
                    <div className="chat-sources-chips">
                      {m.fuentes.map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          className="source-chip"
                          title={`Ver ${f.nombre}`}
                          onClick={() => onAbrirVisor(f.id)}
                        >
                          <FileText size={13} />
                          <span>{f.nombre}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>

          <div className="chat-input-area">
            <input
              ref={inputRef}
              type="text"
              placeholder="Ej. ¿Qué resoluciones hablan sobre el presupuesto de mayo?"
              value={pregunta}
              onChange={(e) => setPregunta(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void enviar();
              }}
            />
            <button
              type="button"
              className="btn-primary"
              disabled={enviando}
              onClick={() => void enviar()}
            >
              <Send size={15} />
              <span>Enviar</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
