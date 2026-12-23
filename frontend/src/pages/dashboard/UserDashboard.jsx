import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { FaBell, FaHeart, FaPlus, FaSearch, FaUsers } from "react-icons/fa";
import Sidebar from "../../components/Sidebar";
import AdminIconNav from "../../components/AdminIconNav";
import CreatePostView from "./views/CreatePostView";
import storeNotifications from "../../context/storeNotifications";
import NotifBadge from "../../components/notifications/NotifBadge";
import "../../components/notifications/NotificationAlerts.css";
import {
  comentarPost,
  eliminarComentarioPost,
  obtenerComentariosPost,
  obtenerFeedPosts,
  eliminarPost,
  obtenerPosts,
  toggleLikePost,
} from "../../Services/posts";
import { searchRegisteredUsers } from "../../Services/users";
import { getTokenPayload } from "../../utils/authToken";
import { resolveAvatarUrl, resolveUploadUrl } from "../../utils/mediaUrl";
import { reportPost } from "../../Services/posts";
import ReportContentButton from "../../components/reports/ReportContentButton";
import "../../components/reports/ReportContentButton.css";
import "./Dashboard.css";

const titleMap = {
  "/dashboard/feed": "Panel",
  "/dashboard/chat": "Chat",
  "/dashboard/eventos": "Eventos U",
  "/dashboard/perfil": "Perfil",
  "/dashboard/notificaciones": "Notificaciones",
  "/dashboard/micuenta": "Mi cuenta",
};

const subtitleMap = {
  "/dashboard/feed": "Publicaciones recientes de la comunidad",
  "/dashboard/chat": "Tus conversaciones activas",
  "/dashboard/eventos": "Eventos y actividades del campus",
  "/dashboard/perfil": "Informacion visible de tu cuenta",
  "/dashboard/notificaciones": "Actividad y avisos",
  "/dashboard/micuenta": "Tu información y ajustes en un solo lugar",
};

const UserDashboard = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const currentPath = location.pathname;
  const title = currentPath.startsWith("/dashboard/usuario/")
    ? "Perfil publico"
    : (titleMap[currentPath] || "Dashboard");
  const subtitle = currentPath.startsWith("/dashboard/usuario/")
    ? "Revisa su perfil y gestiona amistad"
    : (subtitleMap[currentPath] || "Panel principal");
  const role = localStorage.getItem("rol");
  const isAdmin = role === "administrador";
  const [search, setSearch] = useState("");
  const [searchUsers, setSearchUsers] = useState([]);
  const [searchGroups, setSearchGroups] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [isCroppingPost, setIsCroppingPost] = useState(false);
  const [isMobileLayout, setIsMobileLayout] = useState(
    typeof window !== "undefined" ? window.innerWidth <= 770 : false
  );
  const [showMobileSearch, setShowMobileSearch] = useState(false);
  const unreadCount = storeNotifications((state) => state.unreadCount);
  const isAdminAccountOrNotifications = isAdmin
    && ["/dashboard/notificaciones", "/dashboard/micuenta"].includes(currentPath);

  useEffect(() => {
    const onResize = () => {
      const mobile = window.innerWidth <= 770;
      setIsMobileLayout(mobile);
      if (!mobile) setShowMobileSearch(false);
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    setShowSuggestions(false);
    setSearchUsers([]);
    setSearchGroups([]);
    setSearch("");
    setShowMobileSearch(false);
  }, [location.pathname]);

  useEffect(() => {
    if (isAdmin) {
      setSearchUsers([]);
      setSearchGroups([]);
      setShowSuggestions(false);
      return undefined;
    }
    const term = search.trim();
    if (!term) {
      setSearchUsers([]);
      setSearchGroups([]);
      setShowSuggestions(false);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const [usersRes, groupsRes] = await Promise.all([
          searchRegisteredUsers(term),
          fetch(`${import.meta.env.VITE_BACKEND_URL}/api/grupos/listar`),
        ]);
        if (cancelled) return;

        const users = Array.isArray(usersRes?.data) ? usersRes.data : [];
        const groupsData = await groupsRes.json();
        const groups = Array.isArray(groupsData) ? groupsData : [];
        const normalizedTerm = term.toLowerCase();
        const similarityRank = (value = "") => {
          const v = value.toLowerCase();
          if (!v) return 99;
          if (v === normalizedTerm) return 0;
          if (v.startsWith(normalizedTerm)) return 1;
          if (v.includes(normalizedTerm)) return 2;
          return 99;
        };

        const similarUsers = users
          .map((u) => ({ ...u, __rank: similarityRank(u.nombre || "") }))
          .filter((u) => u.__rank < 99)
          .sort((a, b) => a.__rank - b.__rank || (a.nombre || "").localeCompare(b.nombre || ""));

        const similarGroups = groups
          .map((g) => ({ ...g, __rank: similarityRank(g.nombre || "") }))
          .filter((g) => g.__rank < 99)
          .sort((a, b) => a.__rank - b.__rank || (a.nombre || "").localeCompare(b.nombre || ""));

        setSearchUsers(similarUsers.slice(0, 7));
        setSearchGroups(similarGroups.slice(0, 5));
        setShowSuggestions(true);
      } catch {
        if (cancelled) return;
        setSearchUsers([]);
        setSearchGroups([]);
        setShowSuggestions(false);
      }
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [search, isAdmin]);

  const hasSuggestions = useMemo(
    () => searchUsers.length > 0 || searchGroups.length > 0,
    [searchUsers, searchGroups]
  );

  const renderSearchBox = (isMobile = false) => (
    <div className={`search_box__dash ${isMobile ? "mobile_search_panel__dash" : ""}`}>
      <input
        className="input__dash"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        onFocus={() => {
          if (search.trim()) setShowSuggestions(true);
        }}
        onBlur={() => {
          setTimeout(() => setShowSuggestions(false), 240);
        }}
        placeholder="Buscar personas, grupos o eventos..."
      />
      {showSuggestions && hasSuggestions ? (
        <div className="search_suggestions__dash">
          {searchUsers.map((user) => (
            <button
              type="button"
              key={user._id}
              className="suggestion_item__dash"
              onPointerDown={(event) => event.preventDefault()}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                if (!user._id) return;
                setSearch("");
                setShowSuggestions(false);
                setSearchUsers([]);
                setSearchGroups([]);
                if (isMobile) setShowMobileSearch(false);
                navigate(`/dashboard/usuario/${user._id}`);
              }}
            >
              <div className="suggestion_profile_row__dash">
                <img
                  src={resolveAvatarUrl(user.avatar)}
                  alt={user.nombre}
                  className="suggestion_avatar__dash"
                />
                <div className="suggestion_profile_meta__dash">
                  <strong>{user.nombre}</strong>
                  <span>
                    {user.perfilPublico === false
                      ? "Perfil privado"
                      : `${user.carrera || "Perfil"}${user.universidad ? ` • ${user.universidad}` : ""}`}
                  </span>
                </div>
              </div>
            </button>
          ))}
          {searchGroups.map((group) => (
            <button
              type="button"
              key={group._id}
              className="suggestion_item__dash"
              onClick={() => {
                setSearch(group.nombre);
                setShowSuggestions(false);
                if (isMobile) setShowMobileSearch(false);
                navigate("/grupos");
              }}
            >
              <strong>{group.nombre}</strong>
              <span>Grupo</span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );

  return (
    <div className="shell__dash">
      <Sidebar />

      <main className="content__dash">
        {(!isAdminAccountOrNotifications || isMobileLayout) ? (
          <header className="topbar__dash">
            {!isAdminAccountOrNotifications ? (
            <div>
              <h2>{title}</h2>
              {!isMobileLayout ? <p>{subtitle}</p> : null}
            </div>
          ) : null}
            <div className="actions__dash">
            {isAdmin ? (
              <AdminIconNav className="admin-dashboard-nav" />
            ) : isMobileLayout ? (
              <>
                <div className="mobile_actions__dash">
                  <button
                    type="button"
                    className="mobile_action_btn__dash"
                    onClick={() => navigate("/dashboard/notificaciones")}
                    aria-label="Notificaciones"
                    title="Notificaciones"
                  >
                    <FaBell />
                    <NotifBadge count={unreadCount} />
                  </button>
                  <button
                    type="button"
                    className="mobile_action_btn__dash"
                    onClick={() => setShowMobileSearch((prev) => !prev)}
                    aria-label="Buscar personas y grupos"
                    title="Buscar"
                  >
                    <FaSearch />
                  </button>
                  <button type="button" className="mobile_action_btn__dash" onClick={() => navigate("/grupos")} aria-label="Ir a grupos" title="Grupos">
                    <FaUsers />
                  </button>
                  <button type="button" className="mobile_action_btn__dash" onClick={() => navigate("/matches")} aria-label="Ir a match" title="Match">
                    <FaHeart />
                  </button>
                  <button type="button" className="mobile_action_btn__dash" onClick={() => setShowCreateModal(true)} aria-label="Nueva publicación" title="Nueva publicación">
                    <FaPlus />
                  </button>
                </div>
                {showMobileSearch ? renderSearchBox(true) : null}
              </>
            ) : (
              <>
                {renderSearchBox()}
                <button
                  type="button"
                  className="topbar_bell__dash"
                  onClick={() => navigate("/dashboard/notificaciones")}
                  aria-label="Notificaciones"
                  title="Notificaciones"
                >
                  <FaBell />
                  <NotifBadge count={unreadCount} />
                </button>
                <button
                  className="button__dash new-post-trigger__dash"
                  type="button"
                  onClick={() => setShowCreateModal(true)}
                  aria-label="Nueva publicación"
                  title="Nueva publicación"
                >
                  <FaPlus aria-hidden="true" />
                </button>
              </>
            )}
            </div>
          </header>
        ) : null}

        <Outlet />
      </main>

      {!isAdmin && showCreateModal ? (
        <div
          className="create_modal_overlay__dash"
          role="dialog"
          aria-modal="true"
          inert={isCroppingPost}
          style={isCroppingPost ? { visibility: "hidden" } : undefined}
        >
          <div className="create_modal__dash">
            <button
              type="button"
              className="create_modal_close__dash"
              onClick={() => setShowCreateModal(false)}
              aria-label="Cerrar modal"
            >
              x
            </button>
            <CreatePostView
              asModal
              onClose={() => setShowCreateModal(false)}
              onPublished={() => navigate("/dashboard/feed")}
              onCropStateChange={setIsCroppingPost}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
};

export const PostCard = ({
  post,
  onLike,
  onComment,
  onDeletePost,
  onDeleteComment,
  currentUserId,
  focusPost = false,
  openPostComments = false,
  focusRequestKey,
}) => {
  const usuario = post?.usuario || {};
  const postOwnerId = usuario?._id?.toString?.() || "";
  const nombre = usuario.nombre || "Usuario";
  const avatar = resolveAvatarUrl(usuario.avatar);
  const postImage = resolveUploadUrl(post.imagen, "posts");
  const postVideo = resolveUploadUrl(post.video, "posts");
  const comentarios = Number.isFinite(post.comentariosCount)
    ? post.comentariosCount
    : (Array.isArray(post.comentarios) ? post.comentarios.length : 0);
  const postTextRef = useRef(null);
  const [commentText, setCommentText] = useState("");
  const [showComments, setShowComments] = useState(openPostComments);
  const [allComments, setAllComments] = useState(null);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [postTextExpanded, setPostTextExpanded] = useState(false);
  const [postTextOverflows, setPostTextOverflows] = useState(false);

  useEffect(() => {
    setPostTextExpanded(false);
    setPostTextOverflows(false);
  }, [post.texto]);

  useEffect(() => {
    const textElement = postTextRef.current;
    if (!textElement || postTextExpanded) return undefined;

    const measureOverflow = () => {
      setPostTextOverflows(textElement.scrollHeight > textElement.clientHeight + 1);
    };
    measureOverflow();
    if (typeof ResizeObserver !== "undefined") {
      const resizeObserver = new ResizeObserver(measureOverflow);
      resizeObserver.observe(textElement);
      return () => resizeObserver.disconnect();
    }

    window.addEventListener("resize", measureOverflow);
    return () => {
      window.removeEventListener("resize", measureOverflow);
    };
  }, [post.texto, postTextExpanded]);

  useEffect(() => {
    if (focusPost && openPostComments) {
      setShowComments(true);
      loadAllComments();
    }
  }, [focusPost, openPostComments, focusRequestKey]);

  useEffect(() => {
    if (allComments !== null && Array.isArray(post.comentarios)) setAllComments(post.comentarios);
  }, [post]);

  const loadAllComments = async () => {
    if (!Number.isFinite(post.comentariosCount) || allComments) return;
    setCommentsLoading(true);
    try {
      const response = await obtenerComentariosPost(post._id);
      setAllComments(Array.isArray(response.data) ? response.data : []);
    } catch (error) {
      console.error(error);
    } finally {
      setCommentsLoading(false);
    }
  };

  const visibleComments = allComments || post.comentarios || [];

  return (
    <article
      id={`feed-post-${post._id}`}
      className={`post_card__dash ${focusPost ? "post_card_recommended__dash" : ""}`}
    >
      <div className="post_meta__dash">
        <span style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <img src={avatar} alt={nombre} style={{ width: "28px", height: "28px", borderRadius: "50%" }} />
          <strong>@{nombre}</strong>
        </span>
        <span>Publicacion</span>
      </div>

      {post.texto ? (
        <>
          <p
            ref={postTextRef}
            className={`post_text__dash${postTextExpanded ? "" : " is-collapsed"}`}
          >
            {post.texto}
          </p>
          {postTextOverflows || postTextExpanded ? (
            <button
              type="button"
              className="post_text_toggle__dash"
              onClick={() => setPostTextExpanded((expanded) => !expanded)}
              aria-expanded={postTextExpanded}
              aria-label={postTextExpanded ? "Mostrar menos texto de la publicación" : "Mostrar publicación completa"}
            >
              {postTextExpanded ? "Ver menos" : "..."}
            </button>
          ) : null}
        </>
      ) : null}
      {postImage ? (
        <div className="post_image_frame__dash">
          <img
            src={postImage}
            alt="Imagen de la publicación"
            className="post_image__dash"
            loading="lazy"
            decoding="async"
          />
        </div>
      ) : null}
      {postVideo ? (
        <video controls preload="none" className="post_video__dash">
          <source src={postVideo} />
          Tu navegador no soporta video.
        </video>
      ) : null}

      <div className="post_meta__dash post_stats__dash">
        <span>{post.likes || 0} likes</span>
        <span>{comentarios} comentarios</span>
      </div>

      <div className="post_actions__dash">
        <button type="button" className="post_like_btn__dash" onClick={() => onLike?.(post._id)}>
          ❤️ Me gusta
        </button>
        {currentUserId && postOwnerId === currentUserId ? (
          <button type="button" className="post_delete_btn__dash" onClick={() => onDeletePost?.(post._id)}>
            🗑️ Eliminar post
          </button>
        ) : null}
        <button
          type="button"
          className="post_comment_btn__dash"
          onClick={() => {
            if (!showComments) loadAllComments();
            setShowComments(!showComments);
          }}
        >
          💬 Comentarios ({comentarios})
        </button>
        {currentUserId && postOwnerId !== currentUserId ? (
          <ReportContentButton
            className="feed-report-control"
            onReport={(reason) => reportPost(post._id, reason)}
          />
        ) : null}
      </div>

      {showComments ? (
        <>
          <div className="post_comments__dash">
            {commentsLoading ? <p className="chat_hint__dash">Cargando comentarios...</p> : null}
            {visibleComments.map((comment, index) => {
              const commentOwnerId = comment?.usuarioId?.toString?.() || "";
              const canDelete = Boolean(currentUserId && (commentOwnerId === currentUserId || postOwnerId === currentUserId));
              return (
                <div key={comment?._id || `${post._id}-c-${index}`} className="post_comment_item__dash">
                  <p>
                    <strong>{comment.usuario || "Usuario"}:</strong> {comment.texto}
                  </p>
                  {canDelete && comment?._id ? (
                    <button
                      type="button"
                      className="comment_delete_btn__dash"
                      onClick={() => onDeleteComment?.(post._id, comment._id)}
                    >
                      🗑️ Eliminar
                    </button>
                  ) : null}
                </div>
              );
            })}
          </div>

          <div className="chat_input__dash feed-comment-input__dash">
            <input
              className="input__dash"
              type="text"
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder="Escribe un comentario..."
            />
            <button
              className="button__dash feed-comment-submit__dash"
              type="button"
              onClick={() => {
                const value = commentText.trim();
                if (!value) return;
                Promise.resolve(onComment?.(post._id, value)).then((updatedPost) => {
                  if (Array.isArray(updatedPost?.comentarios)) setAllComments(updatedPost.comentarios);
                });
                setCommentText("");
              }}
            >
              💬 Comentar
            </button>
          </div>
        </>
      ) : null}
    </article>
  );
};

export const Feed = ({
  refreshKey = 0,
  focusPostId = "",
  openPostComments = false,
  focusRequestKey = "",
}) => {
  const [posts, setPosts] = useState([]);
  const [loadingPosts, setLoadingPosts] = useState(true);
  const [feedError, setFeedError] = useState("");
  const [nextCursor, setNextCursor] = useState(null);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const loadMoreSentinelRef = useRef(null);
  const [confirmModal, setConfirmModal] = useState({
    open: false,
    type: null,
    postId: null,
    commentId: null,
  });

  const cargarPostsConRetry = useCallback(async (targetPostId = focusPostId) => {
    setLoadingPosts(true);
    setFeedError("");

    for (let attempt = 1; attempt <= 3; attempt += 1) {
      try {
        if (targetPostId) {
          const res = await obtenerPosts({ postId: targetPostId });
          setPosts(Array.isArray(res.data)
            ? res.data.filter((post) => post?.moderation?.status !== "disabled")
            : []);
          setNextCursor(null);
          setHasMore(false);
        } else {
          const res = await obtenerFeedPosts({ limit: 15 });
          setPosts(Array.isArray(res.data?.items) ? res.data.items : []);
          setNextCursor(res.data?.nextCursor || null);
          setHasMore(Boolean(res.data?.hasMore));
        }
        setLoadingPosts(false);
        return;
      } catch (error) {
        if (attempt === 3) {
          setFeedError("No se pudo cargar el feed. Intenta nuevamente.");
          setLoadingPosts(false);
          return;
        }
        await new Promise((resolve) => setTimeout(resolve, attempt * 450));
      }
    }
  }, [focusPostId]);

  useEffect(() => {
    cargarPostsConRetry();

    const handlePostCreated = () => {
      cargarPostsConRetry();
    };
    const handleWindowFocus = () => {
      if (document.visibilityState === "visible") cargarPostsConRetry();
    };
    window.addEventListener("dash:post-created", handlePostCreated);
    window.addEventListener("focus", handleWindowFocus);
    return () => {
      window.removeEventListener("dash:post-created", handlePostCreated);
      window.removeEventListener("focus", handleWindowFocus);
    };
  }, [cargarPostsConRetry, refreshKey]);

  useEffect(() => {
    if (loadingPosts || !focusPostId || !posts.some((post) => post._id === focusPostId)) return;
    document.getElementById(`feed-post-${focusPostId}`)?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  }, [focusPostId, focusRequestKey, loadingPosts, posts]);

  const token = localStorage.getItem("token");
  const currentUserId = getTokenPayload(token)?.id || "";

  const replacePostInState = (updatedPost) => {
    setPosts((prev) => updatedPost?.moderation?.status === "disabled"
      ? prev.filter((post) => post._id !== updatedPost._id)
      : prev.map((post) => (post._id === updatedPost._id ? updatedPost : post)));
  };

  const handleLike = async (postId) => {
    try {
      if (!token) return;
      const res = await toggleLikePost(postId, token);
      replacePostInState(res.data);
    } catch (error) {
      console.error(error);
    }
  };

  const handleComment = async (postId, texto) => {
    try {
      if (!token) return;
      const res = await comentarPost(postId, texto, token);
      replacePostInState(res.data);
      return res.data;
    } catch (error) {
      console.error(error);
    }
  };

  const loadMorePosts = useCallback(async () => {
    if (loadingMore || !hasMore || !nextCursor) return;
    setLoadingMore(true);
    try {
      const response = await obtenerFeedPosts({ cursor: nextCursor, limit: 15 });
      const newPosts = Array.isArray(response.data?.items) ? response.data.items : [];
      setPosts((current) => {
        const knownIds = new Set(current.map((post) => post._id));
        return [...current, ...newPosts.filter((post) => !knownIds.has(post._id))];
      });
      setNextCursor(response.data?.nextCursor || null);
      setHasMore(Boolean(response.data?.hasMore));
    } catch (error) {
      setFeedError("No se pudieron cargar más publicaciones. Intenta nuevamente.");
    } finally {
      setLoadingMore(false);
    }
  }, [hasMore, loadingMore, nextCursor]);

  useEffect(() => {
    const sentinel = loadMoreSentinelRef.current;
    if (!sentinel || !hasMore || loadingMore || feedError || focusPostId) return undefined;
    if (!("IntersectionObserver" in window)) return undefined;

    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) loadMorePosts();
    }, { rootMargin: "240px 0px" });
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [feedError, focusPostId, hasMore, loadMorePosts, loadingMore]);

  const handleDeletePost = async (postId) => {
    setConfirmModal({
      open: true,
      type: "post",
      postId,
      commentId: null,
    });
  };

  const handleDeleteComment = async (postId, commentId) => {
    setConfirmModal({
      open: true,
      type: "comment",
      postId,
      commentId,
    });
  };

  const closeConfirmModal = () => {
    setConfirmModal({
      open: false,
      type: null,
      postId: null,
      commentId: null,
    });
  };

  const confirmDeleteAction = async () => {
    try {
      if (!token) return;
      if (confirmModal.type === "post" && confirmModal.postId) {
        await eliminarPost(confirmModal.postId, token);
        setPosts((prev) => prev.filter((post) => post._id !== confirmModal.postId));
      }
      if (confirmModal.type === "comment" && confirmModal.postId && confirmModal.commentId) {
        const res = await eliminarComentarioPost(confirmModal.postId, confirmModal.commentId, token);
        replacePostInState(res.data);
      }
    } catch (error) {
      console.error(error);
    } finally {
      closeConfirmModal();
    }
  };

  return (
    <div>
      {loadingPosts ? <p className="chat_hint__dash">Cargando feed...</p> : null}
      {feedError ? (
        <div className="friend_actions__dash" style={{ marginBottom: "12px" }}>
          <p className="chat_error__dash" style={{ margin: 0 }}>{feedError}</p>
          <button className="button__dash" type="button" onClick={cargarPostsConRetry}>
            Reintentar
          </button>
        </div>
      ) : null}
      {!loadingPosts && focusPostId && !posts.length && !feedError ? (
        <p className="chat_hint__dash" role="status">
          Esta publicación ya no está disponible.
        </p>
      ) : null}
      <div className="card_grid__dash feed-card-grid__dash">
        {posts.map((post) => (
          <PostCard
            key={post._id}
            post={post}
            focusPost={post._id === focusPostId}
            openPostComments={post._id === focusPostId && openPostComments}
            focusRequestKey={focusRequestKey}
            onLike={handleLike}
            onComment={handleComment}
            onDeletePost={handleDeletePost}
            onDeleteComment={handleDeleteComment}
            currentUserId={currentUserId}
          />
        ))}
      </div>

      {hasMore && !focusPostId ? (
        <div ref={loadMoreSentinelRef} className="feed-load-sentinel__dash" aria-live="polite">
          {loadingMore ? (
            <span className="feed-loading-spinner__dash" role="status" aria-label="Cargando más publicaciones" />
          ) : null}
        </div>
      ) : null}

      {confirmModal.open ? (
        <div className="confirm_modal_overlay__dash" role="dialog" aria-modal="true">
          <div className="confirm_modal__dash">
            <h4>Confirmar eliminacion</h4>
            <p>
              {confirmModal.type === "post"
                ? "Seguro de eliminar esta publicacion?"
                : "Seguro de eliminar este comentario?"}
            </p>
            <div className="confirm_modal_actions__dash">
              <button type="button" className="button__dash" onClick={closeConfirmModal}>
                Cancelar
              </button>
              <button type="button" className="post_delete_btn__dash" onClick={confirmDeleteAction}>
                Eliminar
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};

export default UserDashboard;
