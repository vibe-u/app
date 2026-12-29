import React, { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import {
  FaBriefcase,
  FaCamera,
  FaGraduationCap,
  FaIdCard,
  FaMapMarkerAlt,
  FaPhoneAlt,
  FaTimes,
  FaUser,
} from "react-icons/fa";
import "./ActualizarInfo.css";
import { resolveAvatarUrl } from "../../utils/mediaUrl";
import InterestChips from "../../components/interests/InterestChips";
import { sanitizeInterests } from "../../utils/interests";

// ➡️ Ruta correcta de tu AvatarCropperModal
import AvatarCropperModal from "../../components/Avatar/AvatarCropperModal.jsx";

const ActualizarInfo = ({ onClose, onSaved, onSuccess, showToastContainer = true }) => {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  const onCloseRef = useRef(onClose);
  const isModal = typeof onClose === "function";
  onCloseRef.current = onClose;

  const [avatar, setAvatar] = useState(null);
  const [userRole, setUserRole] = useState("");
  const [avatarModalOpen, setAvatarModalOpen] = useState(false);

  // ➡️ NUEVOS ESTADOS para el recorte
  const [imageToCrop, setImageToCrop] = useState(null);
  const [cropperModalOpen, setCropperModalOpen] = useState(false);

  const [userName, setUserName] = useState("");
  const [userPhone, setUserPhone] = useState("");
  const [userAddress, setUserAddress] = useState("");
  const [userCedula, setUserCedula] = useState("");
  const [userDescription, setUserDescription] = useState("");
  const [userUniversity, setUserUniversity] = useState("");
  const [userCareer, setUserCareer] = useState("");
  const [userInterests, setUserInterests] = useState([]);
  const [perfilPublico, setPerfilPublico] = useState(true);
  const [numericFieldErrors, setNumericFieldErrors] = useState({});
  const [isSaving, setIsSaving] = useState(false);
  const isSavingRef = useRef(isSaving);
  isSavingRef.current = isSaving;

  const avatarOptions = [
    "https://api.dicebear.com/6.x/bottts/svg?seed=Avatar1",
    "https://api.dicebear.com/6.x/bottts/svg?seed=Avatar2",
    "https://api.dicebear.com/6.x/bottts/svg?seed=Avatar3",
    "https://api.dicebear.com/6.x/bottts/svg?seed=Avatar4",
    "https://api.dicebear.com/6.x/bottts/svg?seed=Avatar5",
  ];

  useEffect(() => {
    const fetchUserInfo = async () => {
      const token = localStorage.getItem("token");
      if (!token) return;

      try {
        const res = await axios.get(
          `${import.meta.env.VITE_BACKEND_URL}/api/usuarios/perfil`,
          { headers: { Authorization: `Bearer ${token}` } }
        );

        setUserName(res.data.nombre || "");
        setAvatar(res.data.avatar || null);
        setUserRole(res.data.rol || "");
        setUserPhone(String(res.data.telefono || "").replace(/\D/g, "").slice(0, 15));
        setUserAddress(res.data.direccion || "");
        setUserCedula(String(res.data.cedula || "").replace(/\D/g, "").slice(0, 10));
        setUserDescription(res.data.descripcion || "");
        setUserUniversity(res.data.universidad || "");
        setUserCareer(res.data.carrera || "");
        setUserInterests(sanitizeInterests(res.data.intereses));
        setPerfilPublico(res.data.perfilPublico !== false);
      } catch (err) {
        console.error(
          "Error al cargar datos del usuario, manteniendo la información actual:",
          err.response?.data || err
        );
        toast.error(err.response?.data?.msg || err.response?.data?.message || "No se pudo cargar la información de tu perfil.");
        return;
      }
    };

    fetchUserInfo();
  }, [navigate]);

  useEffect(() => {
    if (!isModal) return undefined;

    const previousOverflow = document.body.style.overflow;
    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !isSavingRef.current) onCloseRef.current?.();
    };

    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isModal]);

  const handleFileClick = () => fileInputRef.current.click();

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.addEventListener("load", () => {
      setImageToCrop(reader.result);
      setCropperModalOpen(true);
    });
    reader.readAsDataURL(file);
  };

  // Guardar imagen recortada en memoria para enviarla al backend
  const handleCroppedAvatar = async (croppedImageBlob) => {
    setCropperModalOpen(false);
    setImageToCrop(null);

    if (!croppedImageBlob) {
      toast.error("No se pudo obtener la imagen recortada.");
      return;
    }

    try {
      const avatarDataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(croppedImageBlob);
      });
      setAvatar(avatarDataUrl);
      toast.success("Avatar listo para guardar");
    } catch (err) {
      console.error("Error al procesar la imagen recortada:", err);
      toast.error("Error al procesar avatar");
    }
  };

  const handleUpdate = async () => {
    if (isSaving) return;
    const errors = {};
    if (userPhone && !/^\d{7,15}$/.test(userPhone)) {
      errors.telefono = "Ingresa un teléfono de 7 a 15 dígitos.";
    }
    if (userCedula && !/^\d{10}$/.test(userCedula)) {
      errors.cedula = "La cédula debe tener 10 dígitos.";
    }
    setNumericFieldErrors(errors);
    if (Object.keys(errors).length) return;

    try {
      setIsSaving(true);
      const token = localStorage.getItem("token");

      await axios.put(
        `${import.meta.env.VITE_BACKEND_URL}/api/usuarios/actualizar-perfil`,
        {
          nombre: userName,
          telefono: userPhone,
          direccion: userAddress,
          cedula: userCedula,
          descripcion: userDescription,
          universidad: userUniversity,
          carrera: userCareer,
          intereses: userInterests,
          perfilPublico,
          avatar: avatar,
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      const updatedProfile = {
        nombre: userName,
        avatar,
        telefono: userPhone,
        direccion: userAddress,
        cedula: userCedula,
        descripcion: userDescription,
        universidad: userUniversity,
        carrera: userCareer,
        intereses: userInterests,
        perfilPublico,
      };
      onSaved?.(updatedProfile);
      if (isModal) {
        onCloseRef.current?.();
        window.setTimeout(() => {
          if (onSuccess) {
            onSuccess();
          } else {
            toast.success("Información actualizada.");
          }
        }, 0);
      } else {
        toast.success("Información actualizada.");
        window.setTimeout(() => navigate("/dashboard/micuenta"), 1200);
      }
    } catch (err) {
      console.error("Error al actualizar la información:", err.response?.data || err);
      toast.error(err.response?.data?.msg || err.response?.data?.message || "No se pudo guardar la información. Revisa los datos e inténtalo de nuevo.");
    } finally {
      setIsSaving(false);
    }
  };

  const avatarSection = (
    <div className="avatar-wrapper">
      <button className="avatar-circle" type="button" onClick={handleFileClick} aria-label="Cambiar foto de perfil">
        {avatar ? (
          <img src={resolveAvatarUrl(avatar)} alt="Avatar" className="avatar-img-preview" />
        ) : (
          <FaUser className="default-avatar" aria-hidden="true" />
        )}
        {isModal ? <span className="avatar-camera-badge"><FaCamera aria-hidden="true" /></span> : null}
      </button>

      <div className="btns-avatar">
        <button className="btn-upload" type="button" onClick={handleFileClick} aria-label="Subir una foto">
          <FaCamera aria-hidden="true" />
        </button>
        <button
          className="btn-select"
          type="button"
          onClick={() => setAvatarModalOpen(!avatarModalOpen)}
          title="Elegir avatar"
          aria-label="Elegir avatar"
        >
          🧑
        </button>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        className="input-file-hidden"
        accept="image/*"
        onChange={handleFileChange}
      />
    </div>
  );

  const privacySection = (
    <div className="privacy-box">
      <p className="field-label">Privacidad del perfil</p>
      <p className="privacy-hint">Si lo pones privado, en las búsquedas solo se verá tu nombre y foto.</p>
      <div className="privacy-options">
        <button
          type="button"
          className={`privacy-option${perfilPublico ? " is-on" : ""}`}
          onClick={() => setPerfilPublico(true)}
        >
          Público
        </button>
        <button
          type="button"
          className={`privacy-option${!perfilPublico ? " is-on" : ""}`}
          onClick={() => setPerfilPublico(false)}
        >
          Privado
        </button>
      </div>
    </div>
  );

  const formFields = (
    <>
      <div className="field-row">
        <label className="field-label" htmlFor="profile-name">Usuario</label>
        <div className="field-control">
          <FaUser aria-hidden="true" />
          <input
            id="profile-name"
            className="field-input"
            value={userName}
            onChange={(e) => setUserName(e.target.value)}
            placeholder="Nombre de usuario"
          />
        </div>
      </div>

      <div className="field-row">
        <label className="field-label" htmlFor="profile-phone">Teléfono</label>
        <div className="field-control">
          <FaPhoneAlt aria-hidden="true" />
          <input
            id="profile-phone"
            className="field-input"
            value={userPhone}
            type="tel"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={15}
            aria-invalid={Boolean(numericFieldErrors.telefono)}
            aria-describedby={numericFieldErrors.telefono ? "phone-field-error" : undefined}
            onChange={(e) => {
              const value = e.target.value;
              setUserPhone(value.replace(/\D/g, "").slice(0, 15));
              setNumericFieldErrors((prev) => ({ ...prev, telefono: /\D/.test(value) ? "Solo se permiten números." : "" }));
            }}
            placeholder="Solo números, por ejemplo: 0987654321"
          />
        </div>
        {numericFieldErrors.telefono ? <small id="phone-field-error" className="numeric-field-error" role="alert">{numericFieldErrors.telefono}</small> : null}
      </div>

      <div className="field-row">
        <label className="field-label" htmlFor="profile-cedula">Cédula</label>
        <div className="field-control">
          <FaIdCard aria-hidden="true" />
          <input
            id="profile-cedula"
            className="field-input"
            value={userCedula}
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={10}
            aria-invalid={Boolean(numericFieldErrors.cedula)}
            aria-describedby={numericFieldErrors.cedula ? "cedula-field-error" : undefined}
            onChange={(e) => {
              const value = e.target.value;
              setUserCedula(value.replace(/\D/g, "").slice(0, 10));
              setNumericFieldErrors((prev) => ({ ...prev, cedula: /\D/.test(value) ? "Solo se permiten números." : "" }));
            }}
            placeholder="No. de cédula"
          />
        </div>
        {numericFieldErrors.cedula ? <small id="cedula-field-error" className="numeric-field-error" role="alert">{numericFieldErrors.cedula}</small> : null}
      </div>

      <div className="field-row">
        <label className="field-label" htmlFor="profile-address">Dirección</label>
        <div className="field-control">
          <FaMapMarkerAlt aria-hidden="true" />
          <input
            id="profile-address"
            className="field-input"
            value={userAddress}
            onChange={(e) => setUserAddress(e.target.value)}
            placeholder="Dirección"
          />
        </div>
      </div>

      <div className="field-row">
        <label className="field-label" htmlFor="profile-university">Universidad</label>
        <div className="field-control">
          <FaGraduationCap aria-hidden="true" />
          <input
            id="profile-university"
            className="field-input"
            value={userUniversity}
            onChange={(e) => setUserUniversity(e.target.value)}
            placeholder="Nombre de la universidad"
          />
        </div>
      </div>

      <div className="field-row">
        <label className="field-label" htmlFor="profile-career">Carrera</label>
        <div className="field-control">
          <FaBriefcase aria-hidden="true" />
          <input
            id="profile-career"
            className="field-input"
            value={userCareer}
            onChange={(e) => setUserCareer(e.target.value)}
            placeholder="Tu carrera"
          />
        </div>
      </div>

      <div className="field-row actualizar-description">
        <label className="field-label" htmlFor="profile-description">Descripción</label>
        <textarea
          id="profile-description"
          className="field-input textarea-input"
          value={userDescription}
          onChange={(e) => setUserDescription(e.target.value)}
          placeholder="Breve descripción"
        />
      </div>

      <InterestChips
        value={userInterests}
        onChange={setUserInterests}
        label="Intereses"
        hint="Elige lo que te gusta para recomendarte comunidades y eventos."
        withIcons
      />
    </>
  );

  const content = (
    <div
      className={`actualizar-page${isModal ? " actualizar-page--modal" : ""}`}
      onMouseDown={(event) => {
        if (isModal && event.target === event.currentTarget && !isSaving) onClose();
      }}
    >
      {showToastContainer ? <ToastContainer /> : null}
      <div
        className="actualizar-container"
        role={isModal ? "dialog" : undefined}
        aria-modal={isModal ? "true" : undefined}
        aria-labelledby={isModal ? "actualizar-title" : undefined}
      >
      {isModal ? (
        <header className="actualizar-modal-header">
          <h2 id="actualizar-title"><FaUser aria-hidden="true" /> Actualizar información de cuenta</h2>
          <button
            type="button"
            className="actualizar-modal-close"
            onClick={onClose}
            aria-label="Cerrar edición"
            disabled={isSaving}
          >
            <FaTimes aria-hidden="true" />
          </button>
        </header>
      ) : (
        <h2 className="titulo">Actualizar información de cuenta</h2>
      )}

      <div className={isModal ? "actualizar-modal-body" : "actualizar-page-content"}>
        {isModal ? (
          <aside className="actualizar-modal-sidebar">
            {avatarSection}
            <div className="actualizar-modal-identity">
              <strong>{userName || "Usuario"}</strong>
              <span>{userRole || "estudiante"} · {userUniversity || "Universidad"}</span>
            </div>
            {privacySection}
          </aside>
        ) : (
          avatarSection
        )}

        <form
          id="actualizar-profile-form"
          className={`form-section${isModal ? " actualizar-form-modal" : ""}`}
          onSubmit={(event) => {
            event.preventDefault();
            handleUpdate();
          }}
        >
          {formFields}
          {!isModal ? privacySection : null}

          {!isModal ? (
            <div className="btn-row">
              <button className="cancel-btn" type="button" onClick={() => navigate("/dashboard/micuenta")}>
                Cancelar
              </button>
              <button className="save-btn" type="submit" disabled={isSaving}>
                {isSaving ? "Guardando..." : "Guardar cambios"}
              </button>
            </div>
          ) : null}
        </form>
      </div>

      {isModal ? (
        <footer className="actualizar-modal-footer">
          <button className="cancel-btn" type="button" onClick={onClose} disabled={isSaving}>Cancelar</button>
          <button className="save-btn" type="submit" form="actualizar-profile-form" disabled={isSaving}>
            {isSaving ? "Guardando..." : "Guardar cambios"}
          </button>
        </footer>
      ) : null}

      {avatarModalOpen && (
        <div className="avatar-modal-overlay" role="dialog" aria-modal="true" aria-label="Seleccionar avatar">
          <div className="avatar-modal-content">
            <h3 className="modal-title">Seleccionar Avatar Predefinido</h3>
            <div className="avatar-options-grid">
              {avatarOptions.map((url, i) => (
                <button
                  key={i}
                  type="button"
                  className="avatar-option-button"
                  onClick={() => {
                    setAvatar(url);
                    setAvatarModalOpen(false);
                  }}
                  aria-label={`Elegir avatar ${i + 1}`}
                >
                  <img src={url} className="avatar-option" alt="" />
                </button>
              ))}
            </div>
            <button type="button" className="modal-close-btn" onClick={() => setAvatarModalOpen(false)}>
              Cerrar
            </button>
          </div>
        </div>
      )}

      {cropperModalOpen && imageToCrop && (
        <AvatarCropperModal
          imageSrc={imageToCrop}
          open={cropperModalOpen}
          onClose={() => setCropperModalOpen(false)}
          onCropComplete={handleCroppedAvatar}
        />
      )}

      </div>
    </div>
  );

  return isModal ? createPortal(content, document.body) : content;
};

export default ActualizarInfo;
