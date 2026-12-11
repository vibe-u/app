import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { toast, ToastContainer } from "react-toastify";
import { FaCamera, FaChevronRight, FaLock, FaMoon, FaSignOutAlt, FaSun, FaUser } from "react-icons/fa";
import "react-toastify/dist/ReactToastify.css";
import "./Micuenta.css";
import { resolveAvatarUrl } from "../../utils/mediaUrl";
import { applyTheme, DARK_THEME, getCurrentTheme, LIGHT_THEME } from "../../utils/theme";
import storeAuth from "../../context/storeAuth";
import AccountDeletionRequest from "../dashboard/views/AccountDeletionRequest";
import clearAuthLocalStorage from "../../utils/clearAuthLocalStorage";
import ActualizarInfo from "../../Actualizacion/ActualizarInfo";

const MUsuario = () => {
  const fileInputRef = useRef(null);
  const navigate = useNavigate();
  const [userName, setUserName] = useState("Usuario");
  const [userRole, setUserRole] = useState("");
  const [avatar, setAvatar] = useState(null);
  const [userPhone, setUserPhone] = useState("");
  const [userAddress, setUserAddress] = useState("");
  const [userCedula, setUserCedula] = useState("");
  const [userDescription, setUserDescription] = useState("");
  const [userUniversity, setUserUniversity] = useState("");
  const [userCareer, setUserCareer] = useState("");
  const [theme, setTheme] = useState(getCurrentTheme());
  const [isEditingProfile, setIsEditingProfile] = useState(false);

  const getAvatarUrl = (url) => {
    const resolved = resolveAvatarUrl(url);
    return resolved ? `${resolved}${resolved.includes("?") ? "&" : "?"}t=${Date.now()}` : null;
  };

  useEffect(() => {
    const fetchUserInfo = async () => {
      try {
        const token = localStorage.getItem("token");
        if (!token) return;

        const response = await axios.get(
          `${import.meta.env.VITE_BACKEND_URL}/api/usuarios/perfil`,
          { headers: { Authorization: `Bearer ${token}` } }
        );

        setUserName(response.data?.nombre || "Usuario");
        setUserRole(response.data?.rol || "");
        setAvatar(response.data?.avatar || null);
        setUserPhone(response.data?.telefono || "");
        setUserAddress(response.data?.direccion || "");
        setUserCedula(response.data?.cedula || "");
        setUserDescription(response.data?.descripcion || "");
        setUserUniversity(response.data?.universidad || "");
        setUserCareer(response.data?.carrera || "");
      } catch (error) {
        console.error("Error al obtener el usuario:", error);
      }
    };

    fetchUserInfo();
  }, []);

  const handleFileChange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const token = localStorage.getItem("token");
    if (!token) {
      toast.error("Sesion expirada. Inicia sesion.");
      return;
    }

    try {
      const newAvatarDataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });

      setAvatar(newAvatarDataUrl);

      await axios.put(
        `${import.meta.env.VITE_BACKEND_URL}/api/usuarios/actualizar-perfil`,
        { avatar: newAvatarDataUrl },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      toast.success("Avatar actualizado correctamente.");
    } catch (err) {
      console.error("Error al actualizar el avatar:", err.response?.data || err);
      toast.error("Error al actualizar el avatar.");
    }
  };

  const toggleTheme = () => {
    const nextTheme = theme === DARK_THEME ? LIGHT_THEME : DARK_THEME;
    setTheme(applyTheme(nextTheme));
  };

  const cerrarSesion = () => {
    clearAuthLocalStorage();
    storeAuth.getState().clearToken();
    navigate("/login");
  };

  const profileFields = [
    ["Universidad", userUniversity],
    ["Carrera", userCareer],
    ["Teléfono", userPhone],
    ["Cédula", userCedula],
    ["Dirección", userAddress],
    ["Descripción", userDescription],
  ];

  return (
    <section className="micuenta-page panel__dash">
      <ToastContainer />
      <header className="micuenta-hero">
        <button
          type="button"
          className="micuenta-avatar"
          onClick={() => fileInputRef.current?.click()}
          aria-label="Cambiar foto de perfil"
        >
          {avatar ? <img src={getAvatarUrl(avatar)} alt="Avatar" /> : <FaUser aria-hidden="true" />}
          <span className="micuenta-camera"><FaCamera aria-hidden="true" /></span>
        </button>
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileChange}
          className="micuenta-file-input"
          accept="image/*"
          aria-label="Seleccionar imagen de perfil"
        />
        <div className="micuenta-identity">
          <h2>{userName}</h2>
          <div className="micuenta-tags">
            <span>{userRole || "estudiante"}</span>
            <span>{userUniversity || "Universidad sin completar"}</span>
          </div>
        </div>
        <button type="button" className="micuenta-edit" onClick={() => setIsEditingProfile(true)}>
          Editar información
        </button>
      </header>

      <div className="micuenta-columns">
        <section className="micuenta-card micuenta-personal" aria-labelledby="micuenta-personal-title">
          <h3 id="micuenta-personal-title">Información personal</h3>
          <div className="micuenta-info-grid">
            {profileFields.map(([label, value]) => (
              <div className="micuenta-info-item" key={label}>
                <strong>{label}</strong>
                <span className={!value ? "is-empty" : ""}>{value || "Sin completar"}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="micuenta-card micuenta-settings" aria-labelledby="micuenta-settings-title">
          <h3 id="micuenta-settings-title">Ajustes</h3>
          <button
            type="button"
            role="switch"
            aria-checked={theme === DARK_THEME}
            className="micuenta-setting-row micuenta-theme-toggle"
            onClick={toggleTheme}
          >
            <span className="micuenta-setting-icon">{theme === DARK_THEME ? <FaMoon /> : <FaSun />}</span>
            <span className="micuenta-setting-copy">
              <strong>Modo {theme === DARK_THEME ? "oscuro" : "claro"}</strong>
              <small>Cambia la apariencia de la app</small>
            </span>
            <span className="micuenta-switch" aria-hidden="true"><span /></span>
          </button>
          <button type="button" className="micuenta-setting-row" onClick={() => navigate("/actualizar-pass")}>
            <span className="micuenta-setting-icon"><FaLock /></span>
            <span className="micuenta-setting-copy"><strong>Cambiar contraseña</strong><small>Actualiza tu clave de acceso</small></span>
            <FaChevronRight className="micuenta-chevron" aria-hidden="true" />
          </button>
          <button type="button" className="micuenta-setting-row" onClick={cerrarSesion}>
            <span className="micuenta-setting-icon"><FaSignOutAlt /></span>
            <span className="micuenta-setting-copy"><strong>Cerrar sesión</strong><small>Salir de tu cuenta en este dispositivo</small></span>
            <FaChevronRight className="micuenta-chevron" aria-hidden="true" />
          </button>
          <AccountDeletionRequest />
        </section>
      </div>
      {isEditingProfile ? (
        <ActualizarInfo
          showToastContainer={false}
          onClose={() => setIsEditingProfile(false)}
          onSuccess={() => toast.success("Información actualizada.")}
          onSaved={(profile) => {
            setUserName(profile.nombre || "Usuario");
            setAvatar(profile.avatar || null);
            setUserPhone(profile.telefono || "");
            setUserAddress(profile.direccion || "");
            setUserCedula(profile.cedula || "");
            setUserDescription(profile.descripcion || "");
            setUserUniversity(profile.universidad || "");
            setUserCareer(profile.carrera || "");
          }}
        />
      ) : null}
    </section>
  );
};

export default MUsuario;
