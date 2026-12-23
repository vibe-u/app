import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { getRecommendations } from "../../Services/recommendations";
import "./Recommendations.css";

const formatDate = (value) => {
  if (!value) return "Fecha por confirmar";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Fecha por confirmar";
  return date.toLocaleString();
};

const Recommendations = ({
  variant = "hub",
  reloadToken = 0,
  onSelectGroup,
  onSelectEvent,
}) => {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [assistantRequested, setAssistantRequested] = useState(false);
  const assistantTriggerRef = useRef(null);
  const assistantCloseRef = useRef(null);

  useEffect(() => {
    if (variant === "hub" && !assistantRequested) return undefined;
    let cancelled = false;
    const load = async () => {
      try {
        setLoading(true);
        setLoadError("");
        const res = await getRecommendations();
        if (!cancelled) setData(res?.data || null);
      } catch (error) {
        if (!cancelled) {
          setData(null);
          setLoadError(error?.response?.data?.msg || "No se pudieron cargar las recomendaciones.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [assistantRequested, reloadToken, variant]);

  useEffect(() => {
    if (variant !== "hub" || !assistantOpen) return undefined;
    const previousFocus = document.activeElement;
    assistantCloseRef.current?.focus();
    const onKeyDown = (event) => {
      if (event.key === "Escape") setAssistantOpen(false);
      if (event.key === "Tab") {
        const dialog = document.querySelector(".recs-assistant-dialog");
        const focusable = dialog?.querySelectorAll('button:not([disabled]), a[href]');
        if (!focusable?.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, [assistantOpen, variant]);

  const grupos = Array.isArray(data?.grupos) ? data.grupos : [];
  const eventos = Array.isArray(data?.eventos) ? data.eventos : [];
  const publicaciones = variant === "hub" && Array.isArray(data?.publicaciones)
    ? data.publicaciones.slice(0, 2)
    : [];
  const showGrupos = variant === "hub" || variant === "grupos";
  const showEventos = variant === "hub" || variant === "eventos";
  const visibleGrupos = showGrupos ? grupos.slice(0, variant === "hub" ? 2 : 6) : [];
  const visibleEventos = showEventos ? eventos.slice(0, variant === "hub" ? 2 : 6) : [];

  const openGroup = (grupo) => {
    if (onSelectGroup) {
      onSelectGroup(grupo);
      return;
    }
    try {
      localStorage.setItem("ultimoGrupoVisitado", JSON.stringify(grupo));
    } catch {
      /* ignore */
    }
    navigate("/grupos");
  };

  const openEvent = (evento) => {
    if (onSelectEvent) {
      onSelectEvent(evento);
      return;
    }
    try {
      sessionStorage.setItem("vibeSelectedEventId", evento._id);
    } catch {
      /* ignore */
    }
    navigate("/dashboard/eventos");
  };

  if (variant === "hub") {
    const hasRecommendations = grupos.length || eventos.length || publicaciones.length;
    return (
      <>
        <button
          ref={assistantTriggerRef}
          type="button"
          className="recs-assistant-trigger"
          aria-label="Abrir sugerencias para ti"
          aria-haspopup="dialog"
          aria-expanded={assistantOpen}
          onClick={() => {
            setAssistantRequested(true);
            setAssistantOpen(true);
          }}
        >
          <span className="recs-assistant-tooltip" role="tooltip">Sugerencias para ti</span>
          <AssistantMascot />
          {hasRecommendations ? <span className="recs-assistant-indicator" aria-label="Hay recomendaciones nuevas" /> : null}
        </button>
        {assistantOpen ? (
          <div className="recs-assistant-backdrop" onMouseDown={(event) => {
            if (event.target === event.currentTarget) setAssistantOpen(false);
          }}>
            <section
              className="recs-assistant-dialog"
              role="dialog"
              aria-modal="true"
              aria-labelledby="recs-assistant-title"
            >
              <header className="recs-assistant-header">
                <AssistantMascot />
                <div>
                  <p className="recs-kicker">Para ti</p>
                  <h2 id="recs-assistant-title">¡Hola! Soy Vibi 👋</h2>
                  <p>Encontré algunas cosas que podrían interesarte.</p>
                </div>
                <button ref={assistantCloseRef} type="button" className="recs-assistant-close" aria-label="Cerrar sugerencias" onClick={() => setAssistantOpen(false)}>×</button>
              </header>
              <div className="recs-assistant-content" aria-live="polite">
                {loading ? <p className="recs-assistant-state">Estoy buscando sugerencias para ti…</p> : null}
                {!loading && loadError ? <p className="recs-assistant-state" role="alert">{loadError}</p> : null}
                {!loading && !loadError && !hasRecommendations ? (
                  <div className="recs-assistant-state">
                    <p>{data?.needsUniversity ? "Añade tu universidad para ver eventos de tu campus." : "Aún no hay sugerencias. Añade intereses a tu perfil para personalizarlas."}</p>
                    <Link className="recs-cta" to="/actualizar-info" onClick={() => setAssistantOpen(false)}>Añadir intereses</Link>
                  </div>
                ) : null}
                {!loading && !loadError && hasRecommendations ? (
                  <>
                    {visibleGrupos.length ? <RecommendationCards title="Comunidades" items={visibleGrupos} type="group" onSelect={openGroup} /> : null}
                    {visibleEventos.length ? <RecommendationCards title="Eventos" items={visibleEventos} type="event" onSelect={openEvent} /> : null}
                    {publicaciones.length ? <RecommendationCards title="Publicaciones" items={publicaciones} type="post" onSelect={(post) => {
                      setAssistantOpen(false);
                      navigate("/dashboard/feed", { state: { focusPostId: post._id, openPostComments: true } });
                    }} /> : null}
                  </>
                ) : null}
              </div>
            </section>
          </div>
        ) : null}
      </>
    );
  }

  if (loading) {
    return (
      <section className={`recs-block recs-block--${variant}`}>
        <p className="recs-hint">Buscando recomendaciones para ti...</p>
      </section>
    );
  }

  if (loadError) {
    return (
      <section className={`recs-block recs-block--${variant}`}>
        <p className="recs-hint" role="alert">{loadError}</p>
      </section>
    );
  }

  if (!visibleGrupos.length && !visibleEventos.length && !publicaciones.length) {
    return (
      <section className={`recs-block recs-block--${variant}`}>
        <div className="recs-head">
          <div>
            <p className="recs-kicker">Para ti</p>
            <h3>Sugerencias para ti</h3>
          </div>
        </div>
        <p className="recs-hint">
          {data?.needsUniversity && showEventos
            ? "Completa tu universidad para recibir eventos de tu campus."
            : "Aún no hay coincidencias claras. Elige intereses o participa en publicaciones para personalizar sugerencias."}
        </p>
        <Link className="recs-cta" to="/actualizar-info">
          Elegir intereses
        </Link>
      </section>
    );
  }

  return (
    <section className={`recs-block recs-block--${variant}`}>
      <div className="recs-head">
        <div>
          <p className="recs-kicker">Para ti</p>
          <h3>
            {variant === "grupos"
              ? "Comunidades recomendadas"
              : variant === "eventos"
                ? "Eventos recomendados"
                : "Sugerencias para ti"}
          </h3>
          <p className="recs-hint">
            Cada sugerencia indica si coincide con tus intereses, perfil o publicaciones y comentarios.
          </p>
        </div>
        {!data?.hasInterests ? (
          <Link className="recs-cta recs-cta--ghost" to="/actualizar-info">
            Elegir intereses
          </Link>
        ) : null}
      </div>

      {visibleGrupos.length ? (
        <div className="recs-section">
          {variant === "hub" ? <h4>Comunidades</h4> : null}
          <div className="recs-scroller">
            {visibleGrupos.map((grupo) => (
              <article key={grupo._id} className="recs-card">
                <button type="button" className="recs-card-main" onClick={() => openGroup(grupo)}>
                  {grupo.imagen ? (
                    <img src={grupo.imagen} alt="" className="recs-cover" />
                  ) : (
                    <div className="recs-cover recs-cover--empty">Comunidad</div>
                  )}
                  <div className="recs-card-body">
                    <strong>{grupo.nombre}</strong>
                    <span>{grupo.miembrosCount || 0} miembros</span>
                    <div className="recs-reasons">
                      {(grupo.reasons || []).slice(0, 1).map((reason) => (
                        <em key={reason}>{reason}</em>
                      ))}
                    </div>
                  </div>
                </button>
              </article>
            ))}
          </div>
        </div>
      ) : null}

      {publicaciones.length ? (
        <div className="recs-section recs-publications">
          <h4>Publicaciones que pueden interesarte</h4>
          <div className="recs-publication-list">
            {publicaciones.map((post) => (
              <article className="recs-publication-card" key={post._id}>
                <button
                  type="button"
                  className="recs-publication-main"
                  onClick={() => navigate("/dashboard/feed", {
                    state: { focusPostId: post._id, openPostComments: true },
                  })}
                  aria-label={`Abrir publicación de ${post.autor} y sus comentarios`}
                >
                  {post.imagen ? (
                    <img src={post.imagen} alt="" />
                  ) : (
                    <div className="recs-publication-cover" aria-hidden="true" />
                  )}
                  <div className="recs-publication-content">
                    <strong>{post.autor}</strong>
                    <p>{post.texto || "Publicación con conversación activa."}</p>
                    <span className="recs-publication-meta">{post.comentariosCount} comentarios</span>
                    <span className="recs-match-reason">
                      {(post.reasons || [])[0] || "Publicación reciente para descubrir"}
                    </span>
                  </div>
                </button>
              </article>
            ))}
          </div>
        </div>
      ) : null}

      {visibleEventos.length ? (
        <div className="recs-section">
          {variant === "hub" ? <h4>Eventos</h4> : null}
          <div className="recs-scroller">
            {visibleEventos.map((evento) => (
              <article key={evento._id} className="recs-card">
                <button type="button" className="recs-card-main" onClick={() => openEvent(evento)}>
                  {evento.portada ? (
                    <img src={evento.portada} alt="" className="recs-cover" />
                  ) : (
                    <div className="recs-cover recs-cover--empty">Evento</div>
                  )}
                  <div className="recs-card-body">
                    <strong>{evento.nombreEvento}</strong>
                    <span>{formatDate(evento.fechaHora)}</span>
                    <span>{evento.lugar}</span>
                    <div className="recs-reasons">
                      {(evento.reasons || []).slice(0, 1).map((reason) => (
                        <em key={reason}>{reason}</em>
                      ))}
                    </div>
                  </div>
                </button>
              </article>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
};

function AssistantMascot() {
  return (
    <svg className="recs-mascot" viewBox="0 0 96 96" role="img" aria-label="Vibi, asistente de Vibe-U">
      <defs>
        <linearGradient id="vibi-body" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#f8c4ec" /><stop offset="1" stopColor="#c8a5f5" /></linearGradient>
        <linearGradient id="vibi-ear" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#ed72bf" /><stop offset="1" stopColor="#8c54d8" /></linearGradient>
      </defs>
      <g transform="translate(0 -7)">
      <path d="M18 47a30 30 0 0 1 60 0v8H18z" fill="#7545a7" />
      <rect x="13" y="43" width="14" height="28" rx="7" fill="url(#vibi-ear)" />
      <rect x="69" y="43" width="14" height="28" rx="7" fill="url(#vibi-ear)" />
      <path d="M22 52c0-17 11-28 26-28s26 11 26 28v14c0 16-11 25-26 25S22 82 22 66z" fill="url(#vibi-body)" stroke="#915dc1" strokeWidth="2" />
      <path d="M30 52a18 18 0 0 1 36 0" fill="none" stroke="#fff" strokeOpacity=".8" strokeWidth="3" />
      <ellipse cx="39" cy="62" rx="3" ry="4" fill="#4a285f" /><ellipse cx="57" cy="62" rx="3" ry="4" fill="#4a285f" />
      <path d="M43 72q5 5 10 0" fill="none" stroke="#9a477f" strokeLinecap="round" strokeWidth="2" />
      <circle cx="32" cy="69" r="4" fill="#f18aba" opacity=".7" /><circle cx="64" cy="69" r="4" fill="#f18aba" opacity=".7" />
      <circle cx="69" cy="31" r="5" fill="#f8d86c" /><path d="M69 23v-4m0 24v-4m8-8h4m-24 0h4" stroke="#f8d86c" strokeLinecap="round" strokeWidth="2" />
      </g>
    </svg>
  );
}

function RecommendationCards({ title, items, type, onSelect }) {
  return (
    <section className="recs-assistant-section">
      <h3>{title}</h3>
      <div className="recs-assistant-list">
        {items.map((item) => {
          const image = type === "group" ? item.imagen : type === "event" ? item.portada : item.imagen;
          const name = type === "group" ? item.nombre : type === "event" ? item.nombreEvento : item.autor;
          const detail = type === "group" ? `${item.miembrosCount || 0} miembros` : type === "event" ? `${formatDate(item.fechaHora)} · ${item.lugar || ""}` : item.texto;
          return (
            <article className="recs-assistant-card" key={item._id}>
              {image ? <img src={image} alt="" /> : <span className="recs-assistant-card-placeholder" aria-hidden="true">{type === "group" ? "✦" : type === "event" ? "♫" : "💬"}</span>}
              <div className="recs-assistant-card-copy">
                <strong>{name}</strong>
                <p>{detail}</p>
                {(item.reasons || []).slice(0, 1).map((reason) => <span className="recs-assistant-reason" key={reason}>{reason}</span>)}
              </div>
              <button type="button" className="recs-assistant-open" onClick={() => onSelect(item)} aria-label={`Abrir ${name}`}>Ver</button>
            </article>
          );
        })}
      </div>
    </section>
  );
}

export default Recommendations;
