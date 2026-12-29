// src/controllers/usuario_controller.js
import Usuario from "../models/Usuario.js";
import { sendMailToRegister, sendMailToRecoveryPassword } from "../config/nodemailer.js";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { mapAvatarToPublicUrl, extractStoredFilename, toPublicUploadUrl } from "../utils/mediaUrl.js";
import { sanitizeInterests } from "../utils/interests.js";
import { registerAdminAction } from "../utils/adminAudit.js";
import {
    createEmailVerificationToken,
    hashEmailVerificationToken,
} from "../utils/emailVerificationToken.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const UPLOADS_DIR = path.join(__dirname, "..", "..", "uploads", "avatars");

const saveAvatarIfBase64 = (avatar, userId) => {
    if (!avatar || typeof avatar !== "string" || !avatar.startsWith("data:image/")) {
        if (/^https?:\/\//i.test(avatar || "")) {
            const isLocalOrUploads = /https?:\/\/(localhost|127\.0\.0\.1)/i.test(avatar) || /\/uploads\/avatars\//i.test(avatar);
            if (!isLocalOrUploads) return avatar;
        }
        return extractStoredFilename(avatar);
    }

    const match = avatar.match(/^data:image\/([a-zA-Z0-9+.-]+);base64,(.+)$/);
    if (!match) return avatar;

    const [, rawExt, base64Data] = match;
    const ext = rawExt === "jpeg" ? "jpg" : rawExt.toLowerCase();
    const allowed = new Set(["jpg", "png", "webp", "gif"]);
    const safeExt = allowed.has(ext) ? ext : "jpg";

    fs.mkdirSync(UPLOADS_DIR, { recursive: true });

    const filename = `avatar-${userId}-${Date.now()}.${safeExt}`;
    const fullPath = path.join(UPLOADS_DIR, filename);
    fs.writeFileSync(fullPath, Buffer.from(base64Data, "base64"));

    return filename;
};

/* =========================================
   🔵 REGISTRO DE USUARIO
========================================= */
const registro = async (req, res) => {
    try {
        const { nombre, password } = req.body;
        const correoInstitucional = String(req.body?.correoInstitucional || "").trim().toLowerCase();
        if (!nombre || !correoInstitucional || !password) {
            return res.status(400).json({ msg: "Debes llenar todos los campos." });
        }
        if (!/^[^\s@]+@epn\.edu\.ec$/i.test(correoInstitucional)) {
            return res.status(400).json({ msg: "Usa tu correo institucional @epn.edu.ec." });
        }

        const existe = await Usuario.findOne({ correoInstitucional });
        if (existe) {
            return res.status(400).json({ msg: "El correo institucional ya está registrado." });
        }

        const nuevoUsuario = new Usuario({ nombre, correoInstitucional, rol: "estudiante" });
        nuevoUsuario.password = await nuevoUsuario.encryptPassword(password);
        const verification = createEmailVerificationToken();
        nuevoUsuario.emailVerificationTokenHash = verification.tokenHash;
        nuevoUsuario.emailVerificationExpiresAt = verification.expiresAt;

        await nuevoUsuario.save();
        const mailResult = await sendMailToRegister(correoInstitucional, verification.token);
        if (!mailResult) {
            return res.status(503).json({ msg: "La cuenta quedó registrada, pero no se pudo enviar el correo. Solicita un reenvío desde Iniciar sesión." });
        }

        res.status(200).json({ msg: "Revisa tu correo institucional para confirmar tu cuenta." });
    } catch (error) {
        res.status(500).json({ msg: `❌ Error en el servidor: ${error.message}` });
    }
};

/* =========================================
   🔵 CONFIRMAR CORREO
========================================= */
const confirmarMail = async (req, res) => {
    try {
        const { token } = req.params;
        const tokenHash = hashEmailVerificationToken(token);
        const usuarioBDD = await Usuario.findOne({
            emailVerificationTokenHash: tokenHash,
            emailVerificationExpiresAt: { $gt: new Date() },
            confirmEmail: false,
        }).select("_id");
        if (!usuarioBDD) return res.redirect(`${process.env.URL_FRONTEND}/confirmar/error`);
        return res.redirect(`${process.env.URL_FRONTEND}/confirmar/${encodeURIComponent(token)}`);
    } catch {
        return res.redirect(`${process.env.URL_FRONTEND}/confirmar/error`);
    }
};

/* =========================================
   🔵 RECUPERAR CONTRASEÑA
========================================= */
const recuperarPassword = async (req, res) => {
    try {
        const { correoInstitucional } = req.body;
        const usuarioBDD = await Usuario.findOne({ correoInstitucional });
        if (!usuarioBDD) return res.status(404).json({ msg: "El usuario no registrado" });

        const token = usuarioBDD.createToken();
        usuarioBDD.resetToken = token;
        usuarioBDD.resetTokenExpire = new Date(Date.now() + 15 * 60 * 1000);
        await usuarioBDD.save({ validateModifiedOnly: true });

        void sendMailToRecoveryPassword(correoInstitucional, token);
        res.status(200).json({ msg: "Revisa tu correo para restablecer tu contraseña" });
    } catch (error) {
        res.status(500).json({ msg: `❌ Error - ${error.message}` });
    }
};

const comprobarTokenPassword = async (req, res) => {
    try {
        const { token } = req.params;
        const usuarioBDD = await Usuario.findOne({
            resetToken: token,
            resetTokenExpire: { $gt: new Date() },
        });
        if (!usuarioBDD) return res.status(404).json({ msg: "Token inválido" });
        res.status(200).json({ msg: "Token confirmado" });
    } catch (error) {
        res.status(500).json({ msg: "Error en el servidor" });
    }
};

const crearNuevoPassword = async (req, res) => {
    try {
        const { password, confirmpassword } = req.body;
        const { token } = req.params;

        if (password !== confirmpassword) return res.status(400).json({ msg: "No coinciden" });

        const usuarioBDD = await Usuario.findOne({
            resetToken: token,
            resetTokenExpire: { $gt: new Date() },
        });
        if (!usuarioBDD) return res.status(404).json({ msg: "Token inválido" });

        usuarioBDD.password = await usuarioBDD.encryptPassword(password);
        usuarioBDD.resetToken = null;
        usuarioBDD.resetTokenExpire = null;
        await usuarioBDD.save({ validateModifiedOnly: true });

        res.status(200).json({ msg: "Contraseña actualizada" });
    } catch (error) {
        res.status(500).json({ msg: "Error en el servidor" });
    }
};

/* =========================================
   🔵 LOGIN
========================================= */
const loginUsuario = async (req, res) => {
    try {
        const { correoInstitucional, password, rol: rolSeleccionado } = req.body;
        const usuarioBDD = await Usuario.findOne({ correoInstitucional });
        if (!usuarioBDD) return res.status(404).json({ msg: "Usuario no registrado" });
        if (!usuarioBDD.confirmEmail) return res.status(400).json({ msg: "Confirma tu correo" });

        const passwordOK = await usuarioBDD.matchPassword(password);
        if (!passwordOK) return res.status(400).json({ msg: "Contraseña incorrecta" });

        // Validación de rol (opcional)
        if (rolSeleccionado && usuarioBDD.rol !== rolSeleccionado) {
            return res.status(403).json({
                msg: `Acceso denegado. Tu rol real es (${usuarioBDD.rol}) 🚫`
            });
        }

        const token = usuarioBDD.createJWT();

        res.status(200).json({
            msg: "Inicio de sesión exitoso",
            token,
            nombre: usuarioBDD.nombre,
            apellido: usuarioBDD.apellido,
            rol: usuarioBDD.rol,
            fotoPerfil: toPublicUploadUrl(req, "avatars", usuarioBDD.avatar) || null
        });
    } catch (error) {
        res.status(500).json({ msg: `Error: ${error.message}` });
    }
};

/* =========================================
   🔵 PERFIL
========================================= */
const perfil = (req, res) => {
    const { password, token, ...usuarioSeguro } = req.usuario;
    res.status(200).json(mapAvatarToPublicUrl(req, usuarioSeguro));
};

/* =========================================
   🔵 ACTUALIZAR USUARIO (PERFIL Y ROL)
========================================= */
const actualizarUsuario = async (req, res) => {
    try {
        const { id } = req.params; // Si admin quiere actualizar a otro usuario
        const { nombre, telefono, direccion, cedula, descripcion, universidad, carrera, avatar, rol, intereses, perfilPublico } = req.body;

        const idAActualizar = id || req.usuario._id;
        const usuarioBDD = await Usuario.findById(idAActualizar);
        if (!usuarioBDD) return res.status(404).json({ msg: "Usuario no encontrado" });
        const rolAnterior = usuarioBDD.rol;
        if (rol && String(usuarioBDD._id) === String(req.usuario?._id)) {
            return res.status(400).json({ msg: "No puedes cambiar el rol de tu propia cuenta de administrador." });
        }

        usuarioBDD.nombre = nombre || usuarioBDD.nombre;
        usuarioBDD.telefono = telefono || usuarioBDD.telefono;
        usuarioBDD.direccion = direccion || usuarioBDD.direccion;
        usuarioBDD.cedula = cedula || usuarioBDD.cedula;
        usuarioBDD.descripcion = descripcion || usuarioBDD.descripcion;
        usuarioBDD.universidad = universidad || usuarioBDD.universidad;
        usuarioBDD.carrera = carrera || usuarioBDD.carrera;
        if (Array.isArray(intereses)) usuarioBDD.intereses = sanitizeInterests(intereses);
        if (typeof perfilPublico === "boolean") usuarioBDD.perfilPublico = perfilPublico;
        usuarioBDD.avatar = saveAvatarIfBase64(avatar, usuarioBDD._id) || usuarioBDD.avatar;

        // Solo administradores pueden cambiar roles
        if (rol) {
            if (req.usuario?.rol !== "administrador") {
                return res.status(403).json({ msg: "Solo un administrador puede cambiar roles" });
            }
            usuarioBDD.rol = rol;
        }

        await usuarioBDD.save({ validateModifiedOnly: true });
        if (rol && rol !== rolAnterior && req.usuario?.rol === "administrador") {
            await registerAdminAction(req, {
                action: `Cambiar rol de ${rolAnterior} a ${rol}`,
                targetType: "usuario",
                targetId: String(usuarioBDD._id),
                targetName: `${usuarioBDD.nombre} (${usuarioBDD.correoInstitucional})`,
            });
        }

        res.status(200).json({
            msg: "Usuario actualizado",
            rol: usuarioBDD.rol,
            fotoPerfil: toPublicUploadUrl(req, "avatars", usuarioBDD.avatar)
        });
    } catch (error) {
        console.error("Error al actualizar usuario:", error);
        const validationFields = error?.name === "ValidationError"
            ? Object.keys(error.errors || {}).join(", ")
            : "";
        res.status(500).json({
            msg: validationFields
                ? `No se pudo actualizar el usuario por datos inválidos: ${validationFields}.`
                : "No se pudo actualizar el usuario. Verifica los datos e inténtalo de nuevo."
        });
    }
};

/* =========================================
   🔵 ACTUALIZAR CONTRASEÑA
========================================= */
const actualizarPassword = async (req, res) => {
    try {
        const { oldPassword, newPassword } = req.body;
        const usuarioBDD = await Usuario.findById(req.usuario._id);

        const isMatch = await usuarioBDD.matchPassword(oldPassword);
        if (!isMatch) return res.status(400).json({ msg: "Contraseña actual incorrecta" });

        usuarioBDD.password = await usuarioBDD.encryptPassword(newPassword);
        await usuarioBDD.save({ validateModifiedOnly: true });

        res.status(200).json({ msg: "Contraseña actualizada" });
    } catch (error) {
        res.status(500).json({ msg: "Error al actualizar contraseña" });
    }
};

/* =========================================
   🔴 ELIMINAR USUARIO (SOLO ADMIN)
========================================= */
const deleteUser = async (req, res) => {
    try {
        const { id } = req.params;
        if (String(id) === String(req.usuario?._id)) {
            return res.status(400).json({ msg: "No puedes eliminar la cuenta de administrador que estás usando." });
        }
        const usuarioBDD = await Usuario.findById(id);
        if (!usuarioBDD) return res.status(404).json({ msg: "Usuario no encontrado" });

        await usuarioBDD.deleteOne();
        await registerAdminAction(req, {
            action: "Eliminar usuario",
            targetType: "usuario",
            targetId: String(usuarioBDD._id),
            targetName: `${usuarioBDD.nombre} (${usuarioBDD.correoInstitucional})`,
        });
        res.status(200).json({ msg: "Usuario eliminado correctamente 🗑️" });
    } catch (error) {
        console.error("Error al eliminar usuario:", error);
        res.status(500).json({ msg: "Error al eliminar usuario" });
    }
};

/* =========================================
   🔵 OBTENER TODOS LOS USUARIOS (SOLO ADMIN)
========================================= */
const getAllUsers = async (req, res) => {
    try {
        const usuarios = await Usuario.find().select("-password -token");
        res.status(200).json(usuarios.map((user) => mapAvatarToPublicUrl(req, user.toObject())));
    } catch (error) {
        res.status(500).json({ msg: "Error al obtener usuarios" });
    }
};

/* =========================================
   🔵 EXPORTAR FUNCIONES
========================================= */
export {
    registro,
    confirmarMail,
    recuperarPassword,
    comprobarTokenPassword,
    crearNuevoPassword,
    loginUsuario,
    perfil,
    actualizarUsuario,
    actualizarPassword,
    deleteUser,
    getAllUsers
};
