import { useEffect, useState } from 'react';
import { Upload, Search, FolderOpen, MessageSquareText, LogOut } from 'lucide-react';
import type { SesionUsuario, VistaActiva } from '../../types';

interface TopbarProps {
  sesion: SesionUsuario;
  vistaActiva: VistaActiva;
  onCambiarVista: (vista: VistaActiva) => void;
  onCerrarSesion: () => void;
}

const NAV_ITEMS: Array<{ id: VistaActiva; label: string; Icon: typeof Upload }> = [
  { id: 'cargar', label: 'Cargar', Icon: Upload },
  { id: 'buscar', label: 'Buscar', Icon: Search },
  { id: 'expedientes', label: 'Expedientes', Icon: FolderOpen },
  { id: 'chat', label: 'IA Chat', Icon: MessageSquareText },
];

export function Topbar({
  sesion,
  vistaActiva,
  onCambiarVista,
  onCerrarSesion,
}: TopbarProps) {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 24);
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      const progress = maxScroll > 0 ? Math.min(1, y / maxScroll) : 0;
      document.documentElement.style.setProperty('--progress', progress.toFixed(3));
      document.documentElement.style.setProperty('--sy', String(y));
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header className={`topbar ${scrolled ? 'is-scrolled' : ''}`}>
      <div className="brand">
        <img
          src="/img/logo-ugel09.png"
          alt="Logo de la UGEL 09"
          className="brand-logo"
          height={45}
          width={45}
        />
        <div className="brand-text">
          <span className="brand-title">Gestión Documental</span>
          <span className="brand-sub">UGEL 09 · React + TypeScript</span>
        </div>
      </div>

      <nav className="topnav" aria-label="Secciones">
        {NAV_ITEMS.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            className={`nav-link ${vistaActiva === id ? 'is-active' : ''}`}
            onClick={() => onCambiarVista(id)}
          >
            <Icon size={15} />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      <div className="user-menu">
        <span className="user-chip">
          {sesion.nombre} · {sesion.area}
        </span>
        <button
          type="button"
          className="btn-logout"
          onClick={onCerrarSesion}
          title="Cerrar sesión"
        >
          <LogOut size={14} />
          <span>Salir</span>
        </button>
      </div>
    </header>
  );
}
