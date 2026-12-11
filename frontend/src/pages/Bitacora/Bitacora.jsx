import { useEffect, useState } from "react";
import { FaDownload } from "react-icons/fa";
import AdminPagination from "../../components/AdminPagination";
import { downloadAdminAuditLog, getAdminAuditLog } from "../../Services/admin";
import "./Bitacora.css";

const getPageSize = () => {
  if (typeof window === "undefined") return 8;
  const height = window.innerHeight;
  if (window.innerWidth <= 770) return Math.max(1, Math.min(6, Math.floor((height - 360) / 155)));
  return Math.max(3, Math.min(12, Math.floor((height - 350) / 58)));
};

const formatDate = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Fecha no disponible" : date.toLocaleString();
};

export default function Bitacora() {
  const [registros, setRegistros] = useState([]);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(getPageSize);

  const cargarBitacora = async () => {
    try {
      setError("");
      setLoading(true);
      const response = await getAdminAuditLog();
      setRegistros(Array.isArray(response.data) ? response.data : []);
      setPage(1);
    } catch (err) {
      setError(err?.response?.data?.msg || "No se pudo cargar la bitácora.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    cargarBitacora();
  }, []);

  useEffect(() => {
    const updatePageSize = () => setPageSize(getPageSize());
    window.addEventListener("resize", updatePageSize);
    return () => window.removeEventListener("resize", updatePageSize);
  }, []);

  const totalPages = Math.max(1, Math.ceil(registros.length / pageSize));
  useEffect(() => setPage((current) => Math.min(current, totalPages)), [totalPages]);
  useEffect(() => setPage(1), [pageSize]);
  const registrosPagina = registros.slice((page - 1) * pageSize, page * pageSize);

  const descargarBitacora = async () => {
    try {
      setError("");
      setDownloading(true);
      const response = await downloadAdminAuditLog();
      const url = URL.createObjectURL(response.data);
      const link = document.createElement("a");
      link.href = url;
      link.download = "bitacora-administrativa.csv";
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err?.response?.data?.msg || "No se pudo descargar la bitácora.");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <section className="audit-section">
      <header className="audit-header">
        <div>
          <h2>Bitácora de actividad</h2>
          <p>Registro de las acciones realizadas por los administradores.</p>
        </div>
        <button
          type="button"
          className="audit-download-button"
          onClick={descargarBitacora}
          disabled={downloading}
          aria-label={downloading ? "Preparando descarga de bitácora" : "Descargar bitácora"}
          title={downloading ? "Preparando descarga..." : "Descargar bitácora"}
        >
          <FaDownload aria-hidden="true" />
        </button>
      </header>

      {error ? <p className="audit-error" role="alert">{error}</p> : null}
      {loading ? <p className="audit-message">Cargando registros...</p> : null}
      {!loading && !registros.length ? <p className="audit-message">Todavía no hay acciones registradas.</p> : null}
      {!loading && registros.length ? (
        <>
          <p className="audit-count">
            Se muestran hasta los 500 registros más recientes; la descarga incluye todos.
          </p>
          <div className="audit-table-wrap">
            <table className="audit-table">
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Administrador</th>
                  <th>Rol</th>
                  <th>Acción</th>
                  <th>Usuario o publicación</th>
                  <th>Detalles</th>
                </tr>
              </thead>
              <tbody>
                {registrosPagina.map((registro) => (
                  <tr key={registro._id}>
                    <td data-label="Fecha">{formatDate(registro.createdAt)}</td>
                    <td data-label="Administrador">
                      {registro.actorName}
                      <small>{registro.actorEmail}</small>
                    </td>
                    <td data-label="Rol">{registro.actorRole}</td>
                    <td data-label="Acción">{registro.action}</td>
                    <td data-label="Usuario o publicación">
                      {registro.targetName || registro.targetType}
                      {registro.targetId ? <small>ID: {registro.targetId}</small> : null}
                    </td>
                    <td data-label="Detalles">{registro.details || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <AdminPagination
            currentPage={page}
            totalItems={registros.length}
            pageSize={pageSize}
            onPageChange={setPage}
            itemLabel="registros"
            ariaLabel="Paginación de la bitácora"
          />
        </>
      ) : null}
    </section>
  );
}
