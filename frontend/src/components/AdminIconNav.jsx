import { NavLink } from "react-router-dom";
import {
  FaBell,
  FaChartBar,
  FaClipboardList,
  FaFlag,
  FaIdBadge,
  FaRobot,
  FaUsers,
} from "react-icons/fa";
import storeNotifications from "../context/storeNotifications";
import NotifBadge from "./notifications/NotifBadge";
import "./AdminIconNav.css";

const adminLinks = [
  { to: "/gusuarios", label: "Gestión de usuarios", icon: FaUsers },
  { to: "/gautomatizacion", label: "Automatización", icon: FaChartBar },
  { to: "/gmoderacion", label: "Moderación IA", icon: FaRobot },
  { to: "/gbitacora", label: "Bitácora", icon: FaClipboardList },
  { to: "/gsolicitudes", label: "Solicitudes y reportes", icon: FaFlag },
  { to: "/dashboard/notificaciones", label: "Notificaciones", icon: FaBell, notifications: true },
  { to: "/dashboard/micuenta", label: "Mi cuenta", icon: FaIdBadge },
];

export default function AdminIconNav({ className = "" }) {
  const unreadCount = storeNotifications((state) => state.unreadCount);

  return (
    <nav className={`admin-icon-nav ${className}`.trim()} aria-label="Navegación de administración">
      {adminLinks.map(({ to, label, icon: Icon, notifications }) => (
        <NavLink
          key={to}
          to={to}
          className={({ isActive }) => `admin-icon-nav-link${isActive ? " is-active" : ""}`}
          aria-label={label}
          title={label}
        >
          {notifications ? (
            <span className="admin-icon-nav-notification">
              <Icon aria-hidden="true" />
              <NotifBadge count={unreadCount} />
            </span>
          ) : <Icon aria-hidden="true" />}
        </NavLink>
      ))}
    </nav>
  );
}
