import Evento from "../models/Evento.js";
import Grupo from "../models/Grupos.js";
import Post from "../models/Post.js";
import { toPublicUploadUrl } from "../utils/mediaUrl.js";
import { sanitizeInterests } from "../utils/interests.js";
import {
  buildInterestTexts,
  getTextEmbeddings,
  MIN_RECOMMENDATION_AFFINITY,
  scoreEmbeddedAffinity,
} from "../utils/semanticSimilarity.js";

const toId = (value) => value?.toString?.() || "";

const uniqueById = (items = []) => {
  const seen = new Set();
  return items.filter((item) => {
    const id = toId(item?._id);
    if (!id || seen.has(id)) return false;
    seen.add(id);
    return true;
  });
};

export const obtenerRecomendaciones = async (req, res) => {
  try {
    const user = req.usuario || {};
    const meId = toId(user._id);
    const email = user.correoInstitucional || "";
    const universidad = String(user.universidad || "").trim();
    const explicit = sanitizeInterests(user.intereses);
    const profileText = `${user.carrera || ""} ${user.descripcion || ""}`.trim();
    const [grupos, eventos, publicaciones, actividad] = await Promise.all([
      Grupo.find({ archivado: { $ne: true } })
        .select("nombre imagen descripcion miembrosArray creadorEmail tags createdAt")
        .sort({ createdAt: -1 })
        .limit(250)
        .lean(),
      universidad
        ? Evento.find({ universidad, fechaHora: { $gte: new Date() } })
            .populate("creador", "_id nombre avatar")
            .sort({ fechaHora: 1 })
            .lean()
        : Promise.resolve([]),
      Post.find({ "moderation.status": { $ne: "disabled" } })
        .populate("usuario", "_id nombre avatar")
        .sort({ createdAt: -1 })
        .limit(200)
        .lean(),
      Post.find({
        $or: [
          { usuario: user._id },
          { "comentarios.usuarioId": user._id },
        ],
      })
        .select("texto comentarios")
        .sort({ createdAt: -1 })
        .limit(100)
        .lean(),
    ]);

    const activityText = actividad
      .flatMap((post) => [
        post.usuario?.toString?.() === meId ? post.texto : "",
        ...(post.comentarios || [])
          .filter((comment) => toId(comment.usuarioId) === meId)
          .map((comment) => comment.texto),
      ])
      .filter(Boolean)
      .join(" ")
      .slice(0, 6000);
    const interestTexts = buildInterestTexts(explicit);
    const hasSemanticProfile = interestTexts.length > 0 || Boolean(profileText) || Boolean(activityText);

    if (!hasSemanticProfile) {
      return res.json({
        intereses: explicit,
        hasInterests: false,
        hasActivity: false,
        needsUniversity: !universidad,
        grupos: [],
        eventos: [],
        publicaciones: [],
      });
    }

    const semanticRecords = [
      ...interestTexts.map(({ id, text }) => ({ key: `user:${meId}:interest:${id}`, text })),
      ...(profileText ? [{ key: `user:${meId}:profile`, text: profileText }] : []),
      ...(activityText ? [{ key: `user:${meId}:activity`, text: activityText }] : []),
      ...grupos.map((grupo) => ({
        key: `group:${toId(grupo._id)}`,
        text: `${grupo.nombre || ""} ${grupo.descripcion || ""} ${(grupo.tags || []).join(" ")}`,
      })),
      ...eventos.map((evento) => ({
        key: `event:${toId(evento._id)}`,
        text: `${evento.nombreEvento || ""} ${evento.descripcionEvento || ""} ${evento.lugar || ""} ${(evento.tags || []).join(" ")}`,
      })),
      ...publicaciones.map((post) => ({
        key: `post:${toId(post._id)}`,
        text: `${post.texto || ""} ${(post.comentarios || []).map((comment) => comment.texto || "").join(" ")}`,
      })),
    ];
    const embeddings = await getTextEmbeddings(semanticRecords);
    const interestVectors = interestTexts.map(({ id }) => ({
      id,
      vector: embeddings.get(`user:${meId}:interest:${id}`) || [],
    }));
    const profileVector = embeddings.get(`user:${meId}:profile`) || [];
    const activityVector = embeddings.get(`user:${meId}:activity`) || [];
    const score = (key) => scoreEmbeddedAffinity({
      interests: interestVectors,
      profile: profileVector,
      activity: activityVector,
      item: embeddings.get(key) || [],
    });

    const scoredGrupos = grupos
      .filter((grupo) => !(grupo.miembrosArray || []).includes(email))
      .map((grupo) => {
        const semantic = score(`group:${toId(grupo._id)}`);
        return {
          _id: grupo._id,
          nombre: grupo.nombre,
          descripcion: grupo.descripcion || "",
          imagen: grupo.imagen || "",
          miembrosCount: (grupo.miembrosArray || []).length,
          miembrosArray: grupo.miembrosArray || [],
          creadorEmail: grupo.creadorEmail,
          reasons: semantic.reasons,
          affinity: semantic.affinity,
        };
      })
      .filter((grupo) => grupo.reasons.length > 0 && grupo.affinity >= MIN_RECOMMENDATION_AFFINITY)
      .sort((a, b) => b.affinity - a.affinity || b.miembrosCount - a.miembrosCount);

    const scoredEventos = eventos
      .filter((evento) => !evento.cancelado && !evento.cancelled && !evento.cancelledAt &&
        !(evento.asistentes || []).some((id) => toId(id) === meId))
      .map((evento) => {
        const semantic = score(`event:${toId(evento._id)}`);
        return {
          _id: evento._id,
          nombreEvento: evento.nombreEvento,
          portada: toPublicUploadUrl(req, "events", evento.portada),
          fechaHora: evento.fechaHora,
          lugar: evento.lugar,
          descripcionEvento: evento.descripcionEvento,
          costo: evento.costo,
          universidad: evento.universidad,
          asistentesCount: (evento.asistentes || []).length,
          reasons: semantic.reasons,
          affinity: semantic.affinity,
        };
      })
      .filter((evento) => evento.reasons.length > 0 && evento.affinity >= MIN_RECOMMENDATION_AFFINITY)
      .sort((a, b) => b.affinity - a.affinity || new Date(a.fechaHora) - new Date(b.fechaHora));

    const scoredPosts = publicaciones
      .filter((post) => toId(post.usuario?._id) !== meId)
      .map((post) => {
        const semantic = score(`post:${toId(post._id)}`);
        return {
          _id: post._id,
          texto: post.texto || "",
          imagen: toPublicUploadUrl(req, "posts", post.imagen),
          video: toPublicUploadUrl(req, "posts", post.video),
          autor: post.usuario?.nombre || "Usuario",
          avatar: toPublicUploadUrl(req, "avatars", post.usuario?.avatar),
          comentariosCount: (post.comentarios || []).length,
          createdAt: post.createdAt,
          reasons: semantic.reasons,
          affinity: semantic.affinity,
        };
      })
      .filter((post) => post.reasons.length > 0 && post.affinity >= MIN_RECOMMENDATION_AFFINITY)
      .sort((a, b) => b.affinity - a.affinity || new Date(b.createdAt) - new Date(a.createdAt));

    res.json({
      intereses: explicit,
      hasInterests: explicit.length > 0,
      hasActivity: Boolean(activityText),
      needsUniversity: !universidad,
      grupos: uniqueById(scoredGrupos).slice(0, 6),
      eventos: uniqueById(scoredEventos).slice(0, 6),
      publicaciones: uniqueById(scoredPosts).slice(0, 5),
    });
  } catch (error) {
    console.error("Error al obtener recomendaciones semánticas:", error);
    res.status(500).json({ msg: "Error al obtener recomendaciones" });
  }
};
