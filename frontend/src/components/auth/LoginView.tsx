import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  AlertCircle,
  ArrowRight,
  Zap,
} from 'lucide-react';
import { AuthService } from '../../services/auth';
import type { SesionUsuario } from '../../types';

interface LoginViewProps {
  onLoginSuccess: (sesion: SesionUsuario) => void;
}

export function LoginView({ onLoginSuccess }: LoginViewProps) {
  const [usuario, setUsuario] = useState('');
  const [clave, setClave] = useState('');
  const [recordar, setRecordar] = useState(true);
  const [mostrarClave, setMostrarClave] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [sellando, setSellando] = useState(false);
  const [sacudiendo, setSacudiendo] = useState(false);
  const [error, setError] = useState('');
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const [lineasResaltadas, setLineasResaltadas] = useState<number[]>([]);

  const scanBeamRef = useRef<HTMLDivElement | null>(null);
  const lineRefs = useRef<Record<number, HTMLSpanElement | null>>({});

  // Efecto Tilt 3D con el puntero en pantallas grandes
  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      if (window.innerWidth < 1024) return;
      const xVal = (e.clientX - window.innerWidth / 2) / 50;
      const yVal = (e.clientY - window.innerHeight / 2) / 50;
      setTilt({ rx: -yVal, ry: xVal });
    };
    window.addEventListener('mousemove', onMouseMove, { passive: true });
    return () => window.removeEventListener('mousemove', onMouseMove);
  }, []);

  // Sincronización visual del rayo láser con las líneas OCR
  useEffect(() => {
    let rafId = 0;
    const markedLines = [2, 6, 10];

    const checkLaser = () => {
      const beam = scanBeamRef.current;
      if (beam) {
        const beamRect = beam.getBoundingClientRect();
        const hit: number[] = [];
        markedLines.forEach((id) => {
          const el = lineRefs.current[id];
          if (!el) return;
          const r = el.getBoundingClientRect();
          if (beamRect.top >= r.top - 12 && beamRect.top <= r.bottom + 12) {
            hit.push(id);
          }
        });
        if (hit.length > 0) {
          setLineasResaltadas((prev) => Array.from(new Set([...prev, ...hit])));
        }
      }
      rafId = requestAnimationFrame(checkLaser);
    };

    rafId = requestAnimationFrame(checkLaser);
    const resetTimer = window.setInterval(() => setLineasResaltadas([]), 6000);

    return () => {
      cancelAnimationFrame(rafId);
      clearInterval(resetTimer);
    };
  }, []);

  function dispararError(msg: string) {
    setError(msg);
    setSacudiendo(false);
    requestAnimationFrame(() => setSacudiendo(true));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSacudiendo(false);

    const email = usuario.trim();
    if (!email || !clave) {
      dispararError('Por favor ingresa tu correo institucional y contraseña.');
      return;
    }
    if (!email.includes('@')) {
      dispararError('Por favor ingresa el correo institucional completo (ej. director@ugel09.gob.pe).');
      return;
    }

    setCargando(true);
    const resultado = await AuthService.intentarIngreso(email, clave, recordar);

    if (!resultado.ok) {
      setCargando(false);
      setClave('');
      dispararError(resultado.error || 'Correo o contraseña incorrectos.');
      return;
    }

    setCargando(false);
    setSellando(true);
    window.setTimeout(() => {
      onLoginSuccess(resultado.sesion);
    }, 900);
  }

  return (
    <div className="login-page">
      <div className="ambient-glow glow-1" />
      <div className="ambient-glow glow-2" />
      <div className="bg-grid-pattern" />

      <main className="login-stage">
        <section className="login-showcase">
          <header className="brand">
            <div className="brand-logo-wrapper">
              <img
                src="/img/logo-ugel09.png"
                alt="Logo de la UGEL 09"
                className="brand-logo"
                height={50}
                width={50}
              />
            </div>
            <div className="brand-text">
              <div className="brand-header-inline">
                <span className="brand-title">Gestión Documental</span>
                <span className="brand-tag">React + TS AI</span>
              </div>
              <span className="brand-sub">UGEL 09 — Huaura</span>
            </div>
          </header>

          <div className="scan-stage">
            <div className="paper-stack stack-bottom" />
            <div className="paper-stack stack-middle" />

            <div
              className="scan-sheet"
              style={{
                transform: `rotateY(${tilt.ry}deg) rotateX(${tilt.rx}deg)`,
              }}
            >
              <div className="scan-beam" ref={scanBeamRef} />

              <div className="sheet-head">
                <div className="sheet-head-left">
                  <span className="sheet-crest">09</span>
                  <div className="sheet-title-group">
                    <span className="sheet-title-main">Oficio N.° 045-2026</span>
                    <span className="sheet-title-sub">Órgano de Dirección</span>
                  </div>
                </div>
                <span className="badge-status">RECIBIDO</span>
              </div>

              <div className="sheet-body">
                <span className="ln w100" />
                <span
                  ref={(el) => {
                    lineRefs.current[2] = el;
                  }}
                  className={`ln ln--mark w70 ${lineasResaltadas.includes(2) ? 'is-highlighted' : ''}`}
                />
                <span className="ln w92" />
                <span className="ln w84" />
                <span className="ln w56" />
                <span
                  ref={(el) => {
                    lineRefs.current[6] = el;
                  }}
                  className={`ln ln--mark w84 ${lineasResaltadas.includes(6) ? 'is-highlighted' : ''}`}
                />
                <span className="ln w100" />
                <span className="ln w92" />
                <span className="ln w40" />
                <span
                  ref={(el) => {
                    lineRefs.current[10] = el;
                  }}
                  className={`ln ln--mark w70 ${lineasResaltadas.includes(10) ? 'is-highlighted' : ''}`}
                />
                <span className="ln w84" />
              </div>

              <div className="sheet-foot">
                <span>HASH: 8F92-UGEL09</span>
                <span>2026 · IA ACTIVA</span>
              </div>
            </div>

            <div className="scan-chip chip-1">
              <span className="chip-pulse" />
              <span className="chip-label">Tipo:</span>
              <span className="chip-val">Oficio Múltiple</span>
            </div>

            <div className="scan-chip chip-2">
              <Zap className="chip-icon" size={16} />
              <span className="chip-label">Precisión OCR:</span>
              <span className="chip-val highlight">99.8%</span>
            </div>

            <div className="scan-chip chip-3">
              <span className="chip-dot" />
              <span className="chip-label">Estado:</span>
              <span className="chip-val success">Prioridad Alta</span>
            </div>
          </div>

          <div className="showcase-copy">
            <h2>Inteligencia documental que acelera la gestión educativa.</h2>
            <p>
              Escanear, indexar y clasificar expedientes de la UGEL 09 en segundos.
              Accede al sistema unificado con máxima seguridad.
            </p>
          </div>
        </section>

        <section className="login-panel">
          <div className={`login-card ${sacudiendo ? 'is-shaking' : ''}`}>
            <div className={`seal-container ${sellando ? 'is-stamping' : ''}`}>
              <div className="seal-ring">
                <svg viewBox="0 0 120 120" className="seal-svg">
                  <circle cx="60" cy="60" r="54" fill="none" stroke="currentColor" strokeWidth="3" />
                  <circle
                    cx="60"
                    cy="60"
                    r="44"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeDasharray="4 3"
                  />
                  <path
                    d="M42 60l12 12 24-24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <text
                    x="60"
                    y="38"
                    textAnchor="middle"
                    fontFamily="Bricolage Grotesque, sans-serif"
                    fontSize="12"
                    fontWeight="800"
                    fill="currentColor"
                  >
                    UGEL 09
                  </text>
                  <text
                    x="60"
                    y="92"
                    textAnchor="middle"
                    fontFamily="Instrument Sans, sans-serif"
                    fontSize="8"
                    fontWeight="700"
                    letterSpacing="1.5"
                    fill="currentColor"
                  >
                    VERIFICADO
                  </text>
                </svg>
              </div>
            </div>

            <div className="card-header">
              <h1 className="login-title">Acceso Institucional</h1>
              <p className="login-hint">
                Ingresa con tu correo institucional y contraseña del Órgano de Dirección.
              </p>
            </div>

            <form className="login-form" onSubmit={handleSubmit} noValidate>
              <div className="field">
                <label className="field-label" htmlFor="usuario">
                  Correo Institucional
                </label>
                <div className="input-wrapper">
                  <Mail className="input-icon" size={20} />
                  <input
                    type="email"
                    id="usuario"
                    name="usuario"
                    autoComplete="email"
                    placeholder="director@ugel09.gob.pe"
                    value={usuario}
                    onChange={(e) => setUsuario(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="field">
                <div className="field-header">
                  <label className="field-label" htmlFor="clave">
                    Contraseña
                  </label>
                  <button
                    type="button"
                    className="forgot-link"
                    onClick={() =>
                      alert('Contacte al área de Soporte TI de la UGEL 09 para restablecer su clave.')
                    }
                  >
                    ¿Olvidaste tu clave?
                  </button>
                </div>
                <div className="input-wrapper">
                  <Lock className="input-icon" size={20} />
                  <input
                    type={mostrarClave ? 'text' : 'password'}
                    id="clave"
                    name="clave"
                    autoComplete="current-password"
                    placeholder="••••••••"
                    value={clave}
                    onChange={(e) => setClave(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    className="toggle-pass"
                    onClick={() => setMostrarClave((v) => !v)}
                    aria-label="Mostrar u ocultar contraseña"
                  >
                    {mostrarClave ? <EyeOff className="eye-icon" /> : <Eye className="eye-icon" />}
                  </button>
                </div>
              </div>

              <div className="remember-row">
                <label className="checkbox-container">
                  <input
                    type="checkbox"
                    checked={recordar}
                    onChange={(e) => setRecordar(e.target.checked)}
                  />
                  <span className="checkmark" />
                  <span className="checkbox-text">Recordar sesión en este equipo</span>
                </label>
              </div>

              {error && (
                <div className="login-error" role="alert">
                  <AlertCircle className="error-icon" size={18} />
                  <span>{error}</span>
                </div>
              )}

              <button type="submit" className="btn-primary" disabled={cargando || sellando}>
                <span>
                  {sellando
                    ? '¡Acceso Concedido!'
                    : cargando
                      ? 'Verificando con UGEL 09…'
                      : 'Ingresar al Sistema'}
                </span>
                {cargando ? (
                  <div className="spinner" />
                ) : (
                  <ArrowRight className="btn-arrow" size={18} />
                )}
              </button>
            </form>

            <footer className="card-footer">
              Gobierno Regional de Lima — Dirección Regional de Educación
            </footer>
          </div>
        </section>
      </main>
    </div>
  );
}
