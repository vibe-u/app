import { useNavigate } from "react-router-dom";
import storeAuth from "../../../context/storeAuth";
import { applyTheme, DARK_THEME, getCurrentTheme, LIGHT_THEME } from "../../../utils/theme";
import clearAuthLocalStorage from "../../../utils/clearAuthLocalStorage";
import { useState } from "react";
import AccountDeletionRequest from "./AccountDeletionRequest";

const SettingsView = () => {
  const navigate = useNavigate();
  const [theme, setTheme] = useState(getCurrentTheme());

  const toggleTheme = () => {
    const nextTheme = theme === DARK_THEME ? LIGHT_THEME : DARK_THEME;
    const applied = applyTheme(nextTheme);
    setTheme(applied);
  };

  const cerrarSesion = () => {
    clearAuthLocalStorage();
    storeAuth.getState().clearToken();
    navigate("/login");
  };

  return (
    <section className="panel__dash">
      <h3>Ajustes</h3>
      <div className="settings_grid__dash">
        <button className="button__dash1" onClick={toggleTheme}>
          Modo {theme === DARK_THEME ? "claro" : "oscuro"}
        </button>
        <button className="button__dash1" onClick={() => navigate("/actualizar-info")}>Actualizar informacion</button>
        <button className="button__dash1" onClick={() => navigate("/actualizar-pass")}>Cambiar contraseña</button>
        <button className="button__dash1" onClick={cerrarSesion}>Cerrar sesion</button>
      </div>
      <AccountDeletionRequest />
    </section>
  );
};

export default SettingsView;
