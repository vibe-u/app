import { useEffect, useMemo, useState } from "react";
import { FaFilter, FaSearch } from "react-icons/fa";
import storeAuth from "../../context/storeAuth";
import { setUserSuspension } from "../../Services/admin";
import AdminPagination from "../../components/AdminPagination";
import ConfirmActionModal from "../../components/ConfirmActionModal";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import "./Gusuarios.css";

const API_URL = `${import.meta.env.VITE_BACKEND_URL}/api/admins/usuarios`;
const USERS_PER_PAGE = 6;

const getInitials = (user) => {
  const names = `${user?.nombre || ""} ${user?.apellido || ""}`.trim().split(/\s+/).filter(Boolean);
  return names.slice(0, 2).map((part) => part[0].toLocaleUpperCase("es")).join("") || "VU";
};

const parseResponse = async (response, fallback) => {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data?.msg || data?.message || fallback);
  }
  return data;
};

export default function Gusuario() {
  const [usuarios, setUsuarios] = useState([]);
  const [busqueda, setBusqueda] = useState("");
  const [filtro, setFiltro] = useState("todos");
  const [pagina, setPagina] = useState(1);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState("");
  const [currentUser, setCurrentUser] = useState(null);

  // Estado para el Modal de confirmación
  const [modal, setModal] = useState({ show: false, user: null, type: "", reason: "" });

  const token = storeAuth.getState().token;

  const getUsuarios = async () => {
    try {
      setLoading(true);
      const res = await fetch(API_URL, {
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      });
      const data = await parseResponse(res, "No se pudo cargar la lista de usuarios.");
      setUsuarios(Array.isArray(data) ? data : data.users || []);
    } catch (err) {
      console.error("Error al obtener usuarios:", err);
      setPageError(err.message || "No se pudo cargar la lista de usuarios.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    getUsuarios();
  }, []);

  useEffect(() => {
    const getPerfilActual = async () => {
      if (!token) return;
      try {
        const res = await fetch(`${import.meta.env.VITE_BACKEND_URL}/api/usuarios/perfil`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await parseResponse(res, "No se pudo verificar tu cuenta.");
        setCurrentUser(data);
      } catch (err) {
        console.error("Error al obtener perfil actual:", err);
        setPageError(err.message || "No se pudo confirmar la identidad del administrador.");
      }
    };

    getPerfilActual();
  }, [token]);

  // LÓGICA CENTRAL DE CONFIRMACIÓN
  const confirmarAccion = async () => {
    const { user, type } = modal;
    if (!user) return;

    // --- GUARDIA DE SEGURIDAD CRÍTICA ---
    // Incluso si por un error de render apareces, esta función bloquea la petición
    if (String(user._id) === String(currentUser?._id)) {
      toast.error("Acción rechazada: no puedes modificar tu propio perfil de administrador.");
      setModal({ show: false, user: null, type: "", reason: "" });
      return;
    }

    try {
      if (type === "ROL") {
        const nuevoRol = user.rol === "administrador" ? "estudiante" : "administrador";

        const res = await fetch(`${API_URL}/${user._id}`, {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ rol: nuevoRol }),
        });

        await parseResponse(res, "No se pudo cambiar el rol. Revisa los datos e inténtalo de nuevo.");
        setUsuarios((prev) => prev.map((u) => (u._id === user._id ? { ...u, rol: nuevoRol } : u)));
        toast.success(`Rol actualizado a ${nuevoRol}.`);
      } else if (type === "DELETE") {
        const res = await fetch(`${API_URL}/${user._id}`, {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` },
        });

        const result = await parseResponse(res, "No se pudo eliminar la cuenta. Inténtalo de nuevo.");
        setUsuarios((prev) => prev.filter((u) => u._id !== user._id));
        toast.success(result.msg || "Cuenta eliminada.");
      } else if (type === "SUSPEND" || type === "UNSUSPEND") {
        const suspendido = type === "SUSPEND";
        const res = await setUserSuspension(user._id, suspendido, modal.reason);
        setUsuarios((prev) =>
          prev.map((u) =>
            u._id === user._id
              ? {
                  ...u,
                  suspendido: res.data.suspendido,
                  motivoSuspension: res.data.motivoSuspension,
                }
              : u
          )
        );
        toast.success(res.data?.msg || (suspendido ? "Cuenta suspendida." : "Cuenta reactivada."));
      }
    } catch (err) {
      console.error("Error en la petición:", err);
      toast.error(
        err?.response?.data?.msg ||
          err.message ||
          "No se pudo completar la acción. Verifica tu conexión e inténtalo de nuevo."
      );
    } finally {
      setModal({ show: false, user: null, type: "", reason: "" });
    }
  };

  // 🔹 FILTRADO INTELIGENTE: Búsqueda + Exclusión del usuario actual
  const query = busqueda.trim().toLocaleLowerCase("es");
  const usuariosVisibles = useMemo(
    () =>
      usuarios.filter((user) => {
        const text = `${user.nombre || ""} ${user.apellido || ""} ${user.correoInstitucional || ""}`.toLocaleLowerCase(
          "es"
        );
        const matchesFilter =
          filtro === "todos" ||
          (filtro === "estudiante" && user.rol === "estudiante") ||
          (filtro === "administrador" && user.rol === "administrador") ||
          (filtro === "suspendido" && user.suspendido) ||
          (filtro === "activo" && !user.suspendido);
        return String(user._id) !== String(currentUser?._id) && matchesFilter && (!query || text.includes(query));
      }),
    [usuarios, currentUser?._id, filtro, query]
  );

  const totalPaginas = Math.max(1, Math.ceil(usuariosVisibles.length / USERS_PER_PAGE));
  useEffect(() => setPagina(1), [busqueda, filtro]);
  useEffect(() => setPagina((current) => Math.min(current, totalPaginas)), [totalPaginas]);
  const startIndex = (pagina - 1) * USERS_PER_PAGE;
  const usuariosPagina = usuariosVisibles.slice(startIndex, startIndex + USERS_PER_PAGE);

  if (loading) return <div className="gestion-usuarios-seccion"><h3>Cargando sistema de gestión...</h3></div>;

  return (
    <div className="gestion-usuarios-seccion">
      <ToastContainer position="top-right" />
      {pageError ? <p className="gestion-page-error" role="alert">{pageError}</p> : null}

      <section className="gestion-users-panel" aria-label="Lista de usuarios">
        <div className="gestion-panel-heading">
          <div>
            <h3>Usuarios registrados</h3>
            <p>Administra roles y acceso a las cuentas de Vibe-U.</p>
          </div>
          <span className="gestion-total-badge">{usuariosVisibles.length} usuarios</span>
        </div>

        <div className="gestion-search-container">
          <label className="gestion-search-field">
            <FaSearch aria-hidden="true" />
            <input
              type="search"
              className="gestion-input-search"
              placeholder="Buscar por nombre o correo..."
              value={busqueda}
              onChange={(event) => setBusqueda(event.target.value)}
            />
          </label>
          <label className="gestion-filter-field">
            <FaFilter aria-hidden="true" />
            <span>Filtrar por</span>
            <select value={filtro} onChange={(event) => setFiltro(event.target.value)} aria-label="Filtrar usuarios">
              <option value="todos">Todos</option>
              <option value="estudiante">Estudiantes</option>
              <option value="administrador">Administradores</option>
              <option value="activo">Activos</option>
              <option value="suspendido">Suspendidos</option>
            </select>
          </label>
        </div>

        <div className="gestion-tabla-wrapper">
          <table className="gestion-table">
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Email institucional</th>
                <th>Rol</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {usuariosPagina.length === 0 ? (
                <tr>
                  <td colSpan="5" className="gestion-empty-state">
                    {busqueda || filtro !== "todos"
                      ? "No se encontraron usuarios con esos filtros."
                      : "No hay otros usuarios para gestionar."}
                  </td>
                </tr>
              ) : (
                usuariosPagina.map((usuario) => (
                  <tr key={usuario._id}>
                    <td className="gestion-name-cell" data-label="Nombre">
                      <div className="gestion-name-info">
                        <span className="gestion-avatar" aria-hidden="true">{getInitials(usuario)}</span>
                        <strong>{usuario.nombre} {usuario.apellido || ""}</strong>
                      </div>
                    </td>
                    <td className="gestion-email-cell" data-label="Email institucional">{usuario.correoInstitucional}</td>
                    <td data-label="Rol">
                      <span className={`gestion-badge ${usuario.rol === "administrador" ? "admin" : "usuario"}`}>
                        {usuario.rol}
                      </span>
                    </td>
                    <td data-label="Estado">
                      <span className={`gestion-badge ${usuario.suspendido ? "suspendido" : "activo"}`}>
                        {usuario.suspendido ? "Suspendido" : "Activo"}
                      </span>
                    </td>
                    <td className="actions-cell" data-label="Acciones">
                      <button
                        className={usuario.rol === "administrador" ? "btn-downgrade" : "btn-promote"}
                        onClick={() => setModal({ show: true, user: usuario, type: "ROL" })}
                      >
                        {usuario.rol === "administrador" ? "Quitar admin" : "Hacer admin"}
                      </button>
                      {usuario.rol === "estudiante" ? (
                        <button
                          className={usuario.suspendido ? "btn-unsuspend" : "btn-suspend"}
                          onClick={() =>
                            setModal({
                              show: true,
                              user: usuario,
                              type: usuario.suspendido ? "UNSUSPEND" : "SUSPEND",
                              reason: "",
                            })
                          }
                        >
                          {usuario.suspendido ? "Reactivar" : "Suspender"}
                        </button>
                      ) : null}
                      <button className="btn-delete" onClick={() => setModal({ show: true, user: usuario, type: "DELETE" })}>
                        Eliminar
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <AdminPagination
          currentPage={pagina}
          totalItems={usuariosVisibles.length}
          pageSize={USERS_PER_PAGE}
          onPageChange={setPagina}
          itemLabel="usuarios"
          ariaLabel="Paginación de usuarios"
        />
      </section>

      {modal.show ? (
        <ConfirmActionModal
          title={
            modal.type === "DELETE"
              ? "Confirmar Eliminación"
              : modal.type === "SUSPEND"
                ? "Suspender usuario"
                : modal.type === "UNSUSPEND"
                  ? "Reactivar usuario"
                  : "Cambiar Privilegios"
          }
          description={
            <>
              ¿Estás seguro de que deseas{" "}
              {modal.type === "DELETE"
                ? "eliminar a"
                : modal.type === "SUSPEND"
                  ? "suspender a"
                  : modal.type === "UNSUSPEND"
                    ? "reactivar a"
                    : "cambiar el rol de"}
              <strong> {modal.user?.nombre}</strong>?
            </>
          }
          icon={modal.type === "DELETE" || modal.type === "SUSPEND" ? "⚠️" : "👤"}
          destructive={modal.type === "DELETE" || modal.type === "SUSPEND"}
          onCancel={() => setModal({ show: false, user: null, type: "", reason: "" })}
          onConfirm={confirmarAccion}
        >
          {modal.type === "SUSPEND" ? (
            <textarea
              className="suspension-reason"
              aria-label="Motivo de suspensión"
              placeholder="Motivo de suspensión (opcional)"
              value={modal.reason}
              onChange={(event) => setModal((prev) => ({ ...prev, reason: event.target.value }))}
              maxLength={500}
              rows={3}
            />
          ) : null}
        </ConfirmActionModal>
      ) : null}
    </div>
  );
}
