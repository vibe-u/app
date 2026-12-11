import { NavLink } from "react-router-dom";
import { useEffect, useState } from "react";
import { isMobileAccess } from "../utils/mobileAccess";
import {
  FaHome,
  FaPlusCircle,
  FaComments,
  FaCalendarAlt,
  FaUsers,
  FaHeart,
  FaUser,
  FaBell,
  FaIdBadge,
  FaChartBar,
  FaRobot,
  FaClipboardList,
  FaFlag,
  FaBars,
  FaTimes,
  FaChevronLeft,
  FaChevronRight,
} from "react-icons/fa";
import storeNotifications from "../context/storeNotifications";
import NotifBadge from "./notifications/NotifBadge";
import "./notifications/NotificationAlerts.css";

const Sidebar = () => {
  const navClass = ({ isActive }) =>
    `menu_btn__dash ${isActive ? "menu_btn_active__dash" : ""}`;
  const adminNavClass = ({ isActive }) =>
    `admin_menu_btn__dash ${isActive ? "admin_menu_btn_active__dash" : ""}`;

  const rol = localStorage.getItem("rol");
  const isAdmin = rol === "administrador";

  const [isMobileLayout, setIsMobileLayout] = useState(window.innerWidth <= 770);
  const [isMobileDevice, setIsMobileDevice] = useState(isMobileAccess());
  const [isOpen, setIsOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const unreadCount = storeNotifications((state) => state.unreadCount);
  const chatUnreadCount = storeNotifications((state) => state.chatUnreadCount);

  useEffect(() => {
    const onResize = () => {
      setIsMobileLayout(window.innerWidth <= 770);
      setIsMobileDevice(isMobileAccess());
      // Si pasa a escritorio, cerrar el menú para que no quede oculto
      if (window.innerWidth > 770) setIsOpen(false);
      else setIsCollapsed(false);
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // Cierra el menú al navegar en móvil
  const handleNavClick = () => {
    if (isMobileLayout) setIsOpen(false);
  };

  if (isAdmin) {
    return (
      <aside className={`admin_sidebar__dash ${isOpen ? "is-open" : ""} ${isCollapsed ? "is-collapsed" : ""}`}>
        <div className="admin_sidebar_header__dash">
          <div className="admin_sidebar_brand__dash">
            <h1><NavLink className="dashboard-brand-link__dash" to="/dashboard/feed" onClick={handleNavClick}>Vibe-U</NavLink></h1>
            <p>Vista de administracion</p>
          </div>

          <button
            className="admin_sidebar_toggle__dash"
            onClick={() => {
              if (window.matchMedia("(max-width: 770px)").matches) setIsOpen((prev) => !prev);
              else setIsCollapsed((prev) => !prev);
            }}
            aria-label={window.matchMedia("(max-width: 770px)").matches
              ? (isOpen ? "Cerrar menu" : "Abrir menu")
              : (isCollapsed ? "Expandir menú" : "Contraer menú")}
            aria-expanded={window.matchMedia("(max-width: 770px)").matches ? isOpen : !isCollapsed}
            title={window.matchMedia("(max-width: 770px)").matches ? "Menú" : (isCollapsed ? "Expandir menú" : "Contraer menú")}
          >
            {window.matchMedia("(max-width: 770px)").matches
              ? (isOpen ? <FaTimes /> : <FaBars />)
              : (isCollapsed ? <FaChevronRight /> : <FaChevronLeft />)}
            {window.matchMedia("(max-width: 770px)").matches && !isOpen ? <NotifBadge count={unreadCount} /> : null}
          </button>
        </div>

        <div className="admin_sidebar_body__dash">
          <nav className="admin_menu__dash">
            <NavLink className={adminNavClass} to="/gusuarios" onClick={handleNavClick} title="Gestión de usuarios" aria-label="Gestión de usuarios">
              <FaUsers /> <span className="admin-nav-label__dash">Gestión usuarios</span>
            </NavLink>
            <NavLink className={adminNavClass} to="/gautomatizacion" onClick={handleNavClick} title="Automatización" aria-label="Automatización">
              <FaChartBar /> <span className="admin-nav-label__dash">Automatización</span>
            </NavLink>
            <NavLink className={adminNavClass} to="/gmoderacion" onClick={handleNavClick} title="Moderación IA" aria-label="Moderación IA">
              <FaRobot /> <span className="admin-nav-label__dash">Moderación IA</span>
            </NavLink>
            <NavLink className={adminNavClass} to="/gbitacora" onClick={handleNavClick} title="Bitácora" aria-label="Bitácora">
              <FaClipboardList /> Bitácora
            </NavLink>
            <NavLink className={adminNavClass} to="/gsolicitudes" onClick={handleNavClick} title="Solicitudes y reportes" aria-label="Solicitudes y reportes">
              <FaFlag /> <span className="admin-nav-label__dash">Solicitudes y reportes</span>
            </NavLink>
            <NavLink className={adminNavClass} to="/dashboard/notificaciones" onClick={handleNavClick} title="Notificaciones" aria-label="Notificaciones">
              <span className="notif_icon_wrap">
                <FaBell />
                <NotifBadge count={unreadCount} />
              </span>
              <span className="admin-nav-label__dash">Notificaciones</span>
            </NavLink>
            <NavLink className={adminNavClass} to="/dashboard/micuenta" onClick={handleNavClick} title="Mi cuenta" aria-label="Mi cuenta">
              <FaIdBadge /> <span className="admin-nav-label__dash">Mi cuenta</span>
            </NavLink>
          </nav>
        </div>
      </aside>
    );
  }

  return (
    <aside className={`sidebar__dash ${isOpen ? "is-open" : ""} ${isCollapsed ? "is-collapsed" : ""}`}>

      {/* Cabecera: siempre visible */}
      <div className="sidebar_header__dash">
        <div className="sidebar_brand__dash">
          <h1><NavLink className="dashboard-brand-link__dash" to="/dashboard/feed" onClick={handleNavClick}>Vibe-U</NavLink></h1>
          <p>La app que pone a la U en modo social</p>
        </div>

        {/* Botón hamburguesa — solo visible en móvil vía CSS */}
        <button
          className="sidebar_toggle__dash"
          onClick={() => {
            if (isMobileLayout) setIsOpen((prev) => !prev);
            else setIsCollapsed((prev) => !prev);
          }}
          aria-expanded={isMobileLayout ? isOpen : !isCollapsed}
          title={isMobileLayout ? (isOpen ? "Close menu" : "Open menu") : (isCollapsed ? "Expand sidebar" : "Collapse sidebar")}
          aria-label={isMobileLayout
            ? (isOpen ? "Cerrar menú" : "Abrir menú")
            : (isCollapsed ? "Expandir menú" : "Contraer menú")}
        >
          {isMobileLayout
            ? (isOpen ? <FaTimes /> : <FaBars />)
            : (isCollapsed ? <FaChevronRight /> : <FaChevronLeft />)}
          {isMobileLayout && !isOpen ? <NotifBadge count={unreadCount} /> : null}
        </button>
      </div>

      {/* Cuerpo: oculto en móvil hasta que isOpen sea true */}
      <div className="sidebar_body__dash">
        <nav className="menu__dash">
          <span className="menu_label__dash">Dashboard</span>
          <NavLink className={navClass} to="/dashboard/feed" onClick={handleNavClick}>
            <FaHome /> Panel
          </NavLink>
          <NavLink className={navClass} to="/dashboard/publicar" onClick={handleNavClick}>
            <FaPlusCircle /> Publicar
          </NavLink>
          <NavLink className={({ isActive }) => `${navClass({ isActive })} chat-nav-link__dash`} to="/dashboard/chat" onClick={handleNavClick}>
            <span className="notif_icon_wrap">
              <FaComments />
              <NotifBadge count={chatUnreadCount} />
            </span>
            Chat
          </NavLink>
          <NavLink className={navClass} to="/dashboard/eventos" onClick={handleNavClick}>
            <FaCalendarAlt /> Eventos U
          </NavLink>
          <NavLink className={navClass} to="/dashboard/perfil" onClick={handleNavClick}>
            <FaUser /> Perfil
          </NavLink>
          <NavLink className={navClass} to="/dashboard/notificaciones" onClick={handleNavClick}>
            <span className="notif_icon_wrap">
              <FaBell />
              <NotifBadge count={unreadCount} />
            </span>
            Notificaciones
          </NavLink>
          <NavLink className={navClass} to="/dashboard/micuenta" onClick={handleNavClick}>
            <FaIdBadge /> Mi cuenta
          </NavLink>
        </nav>

        <div className="quick_links__dash">
          <span className="menu_label__dash">Comunidad</span>
          <NavLink className={navClass} to="/grupos" onClick={handleNavClick}>
            <FaUsers /> Comunidades
          </NavLink>
          {isMobileDevice ? (
            <NavLink className={navClass} to="/matches" onClick={handleNavClick}>
              <FaHeart /> Match
            </NavLink>
          ) : null}

          {isAdmin && (
            <>
              <span className="menu_label__dash">Administracion</span>
              <NavLink className={navClass} to="/gusuarios" onClick={handleNavClick}>
                <FaUsers /> Gestion usuarios
              </NavLink>
              <NavLink className={navClass} to="/gautomatizacion" onClick={handleNavClick}>
                <FaChartBar /> Automatizacion
              </NavLink>
            </>
          )}
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;
