import Grupo from "../models/Grupos.js";
import AdminAuditLog from "../models/AdminAuditLog.js";
import { registerAdminAction } from "../utils/adminAudit.js";

const DEACTIVATE_GROUP_ACTION = "Desactivar comunidad por incumplimiento de normas";

export const reporteGrupos = async (req, res) => {
    try {
        const grupos = await Grupo.find();

        const reporte = grupos.map((grupo) => ({
        grupoId: grupo._id,
        grupo: grupo.nombre,
        totalUsuarios: grupo.miembrosArray.length,
        totalPosts: grupo.posts.length,
        creadorEmail: grupo.creadorEmail,
        archivado: Boolean(grupo.archivado),
        desactivadoPorAdmin: Boolean(grupo.desactivadoPorAdmin),
        }));

        res.json({
        ok: true,
        reporte
        });

    } catch (error) {
        console.error("ERROR REPORTE:", error);
        res.status(500).json({
        ok: false,
        message: "Error al generar reporte de grupos"
        });
    }
};

export const desactivarComunidadPorNormas = async (req, res) => {
    try {
        const grupo = await Grupo.findById(req.params.id);
        if (!grupo) return res.status(404).json({ message: "Comunidad no encontrada." });
        if (grupo.desactivadoPorAdmin) {
            const auditEntry = await AdminAuditLog.exists({
                action: DEACTIVATE_GROUP_ACTION,
                targetType: "comunidad",
                targetId: String(grupo._id),
            });
            if (!auditEntry) {
                await registerAdminAction(req, {
                    action: DEACTIVATE_GROUP_ACTION,
                    targetType: "comunidad",
                    targetId: String(grupo._id),
                    targetName: grupo.nombre,
                });
            }
            return res.json({ message: "La comunidad ya estaba desactivada; su registro quedó actualizado.", grupo: grupo.toObject() });
        }

        const now = new Date();
        const message = `La comunidad “${grupo.nombre}” fue desactivada por infringir las normas de Vibe-U.`;
        grupo.archivado = true;
        grupo.archivadoAt = now;
        grupo.archivadoPor = req.usuario?.correoInstitucional || "administración";
        grupo.desactivadoPorAdmin = true;
        grupo.notificacionModeracionAdmin = message;
        grupo.moderacionAdminAt = now;
        await grupo.save();

        await registerAdminAction(req, {
            action: DEACTIVATE_GROUP_ACTION,
            targetType: "comunidad",
            targetId: String(grupo._id),
            targetName: grupo.nombre,
        });

        res.json({ message: "Comunidad desactivada y creador notificado.", grupo: grupo.toObject() });
    } catch (error) {
        console.error("Error al desactivar comunidad por normas:", error);
        res.status(500).json({ message: "No se pudo desactivar la comunidad." });
    }
};
