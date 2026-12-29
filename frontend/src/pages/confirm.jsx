import logo from "../assets/logo-vibe-u.webp";
import { Link, useParams } from "react-router-dom";
import { useEffect, useState } from "react";
import axios from "axios";

const Confirm = () => {
  const { token } = useParams();
  const [status, setStatus] = useState("checking");
  const [message, setMessage] = useState("Verificando el enlace de confirmación...");

  useEffect(() => {
    let cancelled = false;
    axios.get(`${import.meta.env.VITE_BACKEND_URL}/api/usuarios/confirmar/${token}`)
      .then((response) => {
        if (!cancelled) {
          setMessage(response.data?.msg || "Enlace válido. Confirma tu correo para activar la cuenta.");
          setStatus("ready");
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setMessage(error?.response?.data?.msg || "El enlace no es válido o ya venció. Solicita uno nuevo desde Iniciar sesión.");
          setStatus("invalid");
        }
      });
    return () => { cancelled = true; };
  }, [token]);

  const confirmEmail = async () => {
    setStatus("submitting");
    try {
      const response = await axios.post(`${import.meta.env.VITE_BACKEND_URL}/api/usuarios/confirmar/${token}`);
      setMessage(response.data?.msg || "Cuenta confirmada correctamente.");
      setStatus("confirmed");
    } catch (error) {
      setMessage(error?.response?.data?.msg || "No se pudo confirmar la cuenta. Solicita un nuevo enlace.");
      setStatus("invalid");
    }
  };

  const isChecking = status === "checking";
  const isConfirmed = status === "confirmed";

  return (
    <div style={{
      minHeight: "100vh",
      display: "flex",
      justifyContent: "center",
      alignItems: "center",
      padding: "20px",
      background: "linear-gradient(135deg,#ffb07c,#9f6bff)",
    }}>
      <div style={{
        width: "min(100%, 480px)",
        background: "white",
        padding: "clamp(24px, 6vw, 50px)",
        borderRadius: "20px",
        textAlign: "center",
        boxShadow: "0 18px 50px rgba(35, 15, 55, .18)",
      }}>
        <img src={logo} alt="Logo Vibe-U" style={{ width: "130px", marginBottom: "20px" }} />
        <h2 style={{ color: "#24152f", marginBottom: "12px" }}>
          {isConfirmed ? "Correo confirmado" : isChecking ? "Confirmar correo" : "Confirma tu cuenta"}
        </h2>
        <p role="status" style={{ color: "#4b3d53", lineHeight: 1.6 }}>{message}</p>

        {status === "ready" || status === "submitting" ? (
          <button
            type="button"
            onClick={confirmEmail}
            disabled={status === "submitting"}
            style={{
              padding: "13px 20px",
              marginTop: "12px",
              border: 0,
              borderRadius: "10px",
              background: "linear-gradient(135deg,#6c0063,#d6006d)",
              color: "white",
              fontWeight: 700,
              cursor: status === "submitting" ? "wait" : "pointer",
            }}
          >
            {status === "submitting" ? "Confirmando..." : "Confirmar mi correo"}
          </button>
        ) : null}

        {isConfirmed || status === "invalid" ? (
          <div style={{ marginTop: "16px" }}>
            {status === "invalid" ? (
              <p style={{ color: "#665c6d", fontSize: "0.92rem" }}>
                Puedes solicitar otro enlace desde la pantalla de inicio de sesión.
              </p>
            ) : null}
            <Link to="/login" style={{ color: "#6c0063", fontWeight: 700 }}>Ir a iniciar sesión</Link>
          </div>
        ) : null}
      </div>
    </div>
  );
};

export { Confirm };
