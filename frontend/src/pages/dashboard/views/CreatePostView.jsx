import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { createPortal } from "react-dom";
import Cropper from "react-easy-crop";
import { crearPost, subirMediaPost } from "../../../Services/posts";
import { getCroppedImg } from "../../../utils/cropImage";

const MAX_IMAGE_SIZE_MB = 8;
const MAX_VIDEO_SIZE_MB = 60;
const MAX_VIDEO_DURATION_SECONDS = 180;
const MAX_POST_TEXT_LENGTH = 500;
const MB = 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const ALLOWED_VIDEO_TYPES = ["video/mp4", "video/webm", "video/ogg", "video/quicktime"];

const fileToObjectUrl = (file) => URL.createObjectURL(file);

const getVideoDurationSeconds = (file) =>
  new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const videoEl = document.createElement("video");
    videoEl.preload = "metadata";
    videoEl.onloadedmetadata = () => {
      const duration = Number(videoEl.duration || 0);
      URL.revokeObjectURL(objectUrl);
      resolve(duration);
    };
    videoEl.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("No se pudo leer la duracion del video."));
    };
    videoEl.src = objectUrl;
  });

const getUploadErrorMessage = (err) => {
  const msg = err?.response?.data?.message || "";
  if (msg.includes("60MB")) return "El video supera el limite permitido de 60MB.";
  if (msg.toLowerCase().includes("solo se permiten")) {
    return "Formato no permitido. Usa JPG, PNG, WEBP, GIF, MP4, WEBM u OGG.";
  }
  return msg || "No se pudo adjuntar el archivo. Intenta nuevamente.";
};

const CreatePostView = ({ asModal = false, onClose, onPublished, onCropStateChange }) => {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  const uploadLockRef = useRef(false);
  const cropActionLockRef = useRef(false);
  const [texto, setTexto] = useState("");
  const [imagen, setImagen] = useState("");
  const [video, setVideo] = useState("");
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState("");
  const [isDragOver, setIsDragOver] = useState(false);
  const [selectedFileName, setSelectedFileName] = useState("");

  const [imageToCrop, setImageToCrop] = useState("");
  const [cropOpen, setCropOpen] = useState(false);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState(null);
  const [cropProcessing, setCropProcessing] = useState(false);

  const mediaType = video ? "video" : imagen ? "image" : "";
  const currentStep = uploading ? 2 : mediaType ? 3 : 1;
  const cropBusy = uploading || cropProcessing;
  const canPublish = Boolean(texto.trim() || imagen || video) && !loading && !uploading;

  useEffect(() => {
    onCropStateChange?.(cropOpen);
  }, [cropOpen, onCropStateChange]);

  useEffect(() => {
    if (!cropOpen) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [cropOpen]);

  const uploadFileToServer = useCallback(async (file) => {
    const token = localStorage.getItem("token");
    if (!token || !file || uploadLockRef.current) return false;
    uploadLockRef.current = true;
    setUploading(true);
    setUploadProgress(0);
    setError("");
    try {
      const res = await subirMediaPost(file, token, setUploadProgress);
      if (res.data?.mediaType === "image") {
        setImagen(res.data.url || "");
        setVideo("");
      } else if (res.data?.mediaType === "video") {
        setVideo(res.data.url || "");
        setImagen("");
      }
      setUploadProgress(100);
      setSelectedFileName(file.name || "");
      return true;
    } catch (err) {
      setError(getUploadErrorMessage(err));
      setSelectedFileName("");
      return false;
    } finally {
      setUploading(false);
      uploadLockRef.current = false;
    }
  }, []);

  const validateFile = async (file) => {
    if (!file) return { ok: false, message: "No se selecciono archivo." };
    const isImage = file.type.startsWith("image/");
    const isVideo = file.type.startsWith("video/");
    if (!isImage && !isVideo) {
      return { ok: false, message: "Solo se permiten imagenes o videos." };
    }
    if (isImage && !ALLOWED_IMAGE_TYPES.includes(file.type)) {
      return { ok: false, message: "Formato de imagen no permitido. Usa JPG, PNG, WEBP o GIF." };
    }
    if (isVideo && !ALLOWED_VIDEO_TYPES.includes(file.type)) {
      return { ok: false, message: "Formato de video no permitido. Usa MP4, WEBM, OGG o MOV." };
    }
    if (isImage && file.size > MAX_IMAGE_SIZE_MB * MB) {
      return { ok: false, message: `La imagen supera el limite de ${MAX_IMAGE_SIZE_MB}MB.` };
    }
    if (isVideo && file.size > MAX_VIDEO_SIZE_MB * MB) {
      return { ok: false, message: `El video supera el limite de ${MAX_VIDEO_SIZE_MB}MB.` };
    }
    if (isVideo) {
      try {
        const duration = await getVideoDurationSeconds(file);
        if (duration > MAX_VIDEO_DURATION_SECONDS) {
          return {
            ok: false,
            message: `El video no debe superar ${Math.floor(MAX_VIDEO_DURATION_SECONDS / 60)} minutos.`,
          };
        }
      } catch {
        return { ok: false, message: "No se pudo validar la duracion del video." };
      }
    }
    return { ok: true, isImage, isVideo };
  };

  const handleSelectFile = async (file) => {
    const check = await validateFile(file);
    if (!check.ok) {
      setError(check.message);
      return;
    }

    if (check.isImage) {
      setError("");
      setCrop({ x: 0, y: 0 });
      setZoom(1);
      setRotation(0);
      setCroppedAreaPixels(null);
      setImageToCrop(fileToObjectUrl(file));
      setCropOpen(true);
      return;
    }

    await uploadFileToServer(file);
  };

  const onCropComplete = useCallback((_, areaPixels) => {
    setCroppedAreaPixels(areaPixels);
  }, []);

  const handleConfirmCrop = useCallback(async () => {
    if (cropActionLockRef.current || uploading) return;
    cropActionLockRef.current = true;
    setCropProcessing(true);
    try {
      if (!imageToCrop || !croppedAreaPixels) return;
      setError("");
      const croppedBlob = await getCroppedImg(imageToCrop, croppedAreaPixels, rotation);
      if (!croppedBlob) {
        setError("No se pudo recortar la imagen.");
        return;
      }
      const croppedFile = new File([croppedBlob], `recorte-${Date.now()}.jpg`, {
        type: "image/jpeg",
      });
      const uploaded = await uploadFileToServer(croppedFile);
      if (!uploaded) {
        setError((currentError) => currentError || "No se pudo subir la imagen. Intenta nuevamente.");
        return;
      }
      setCropOpen(false);
      URL.revokeObjectURL(imageToCrop);
      setImageToCrop("");
    } catch {
      setError("No se pudo recortar la imagen.");
    } finally {
      cropActionLockRef.current = false;
      setCropProcessing(false);
    }
  }, [imageToCrop, croppedAreaPixels, rotation, uploadFileToServer, uploading]);

  const closeCrop = () => {
    if (uploading || cropProcessing) return;
    if (imageToCrop) URL.revokeObjectURL(imageToCrop);
    setImageToCrop("");
    setCropOpen(false);
    setCroppedAreaPixels(null);
    setError("");
  };

  const handleDrop = async (e) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    await handleSelectFile(file);
  };

  const handlePublicar = async (e) => {
    e.preventDefault();
    const token = localStorage.getItem("token");
    if (!token) return navigate("/login");
    if (!texto.trim() && !imagen && !video) {
      setError("Agrega texto o adjunta un archivo antes de publicar.");
      return;
    }

    try {
      setLoading(true);
      setError("");
      await crearPost({ texto: texto.slice(0, MAX_POST_TEXT_LENGTH), imagen, video }, token);
      setTexto("");
      setImagen("");
      setVideo("");
      setSelectedFileName("");
      setUploadProgress(0);
      window.dispatchEvent(new Event("dash:post-created"));
      if (typeof onPublished === "function") onPublished();
      if (asModal) {
        if (typeof onClose === "function") onClose();
        return;
      }
      navigate("/dashboard/feed");
    } catch (err) {
      setError(err?.response?.data?.message || "No se pudo publicar.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="panel__dash post-composer__dash" inert={cropOpen}>
      <h3>Crear publicacion</h3>
      <div className="publish_steps__dash">
        <span className={`publish_step__dash ${currentStep >= 1 ? "publish_step_active__dash" : ""}`}>
          1. Selecciona archivo
        </span>
        <span className={`publish_step__dash ${currentStep >= 2 ? "publish_step_active__dash" : ""}`}>
          2. Sube y revisa
        </span>
        <span className={`publish_step__dash ${currentStep >= 3 ? "publish_step_active__dash" : ""}`}>
          3. Publica
        </span>
      </div>
      <form onSubmit={handlePublicar}>
        <label>Texto</label>
        <textarea
          className="textarea__dash"
          rows="4"
          placeholder="Que quieres compartir hoy?"
          value={texto}
          maxLength={MAX_POST_TEXT_LENGTH}
          onChange={(e) => setTexto(e.target.value.slice(0, MAX_POST_TEXT_LENGTH))}
        />
        <div className="post-text-counter__dash" aria-live="polite">
          {texto.length}/{MAX_POST_TEXT_LENGTH} caracteres
        </div>

        <label>Adjunta imagen o video</label>
        <div
          className={`media_dropzone__dash ${isDragOver ? "media_dropzone_active__dash" : ""}`}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragOver(true);
          }}
          onDragLeave={() => setIsDragOver(false)}
          onDrop={handleDrop}
        >
          {!(imagen || video || selectedFileName || uploading) ? (
            <p className="upload_hint__dash">
              Arrastra o selecciona. Img {MAX_IMAGE_SIZE_MB}MB, video {MAX_VIDEO_SIZE_MB}MB.
            </p>
          ) : null}
          <button
            className="button__dash"
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
          >
            Seleccionar archivo
          </button>
          <input
            ref={fileInputRef}
            className="input__dash hidden_input__dash"
            type="file"
            accept="image/*,video/*"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) handleSelectFile(file);
            }}
          />
        </div>

        {uploading ? (
          <div className="upload_progress_wrap__dash">
            <p className="chat_hint__dash">Subiendo archivo... {uploadProgress}%</p>
            <div className="upload_progress_bar__dash" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow={uploadProgress}>
              <span style={{ width: `${uploadProgress}%` }} />
            </div>
          </div>
        ) : null}

        {!uploading && selectedFileName ? (
          <p className="chat_hint__dash">Archivo listo: {selectedFileName}</p>
        ) : null}

        {mediaType === "image" ? (
          <img className="post_media_preview__dash post_media_preview_vertical__dash" src={imagen} alt="Vista previa" />
        ) : null}
        {mediaType === "video" ? (
          <video className="post_media_preview__dash" controls>
            <source src={video} />
            Tu navegador no soporta video.
          </video>
        ) : null}

        {(imagen || video) ? (
          <button
            className="button__dash"
            type="button"
            onClick={() => {
              setImagen("");
              setVideo("");
              setSelectedFileName("");
              setUploadProgress(0);
            }}
          >
            Quitar archivo
          </button>
        ) : null}

        {error ? <p className="chat_error__dash">{error}</p> : null}
        <div className="publish-form-actions__dash">
          <button className="button__dash" type="submit" disabled={!canPublish}>
            {loading ? "Publicando..." : "Publicar"}
          </button>
          {asModal ? (
            <button
              className="button__dash publish-cancel__dash"
              type="button"
              onClick={() => onClose?.()}
              disabled={loading || uploading}
            >
              Cancelar
            </button>
          ) : null}
        </div>
      </form>

      {cropOpen ? createPortal(
        <div className="crop_modal_overlay__dash">
          <div
            className={`crop_modal__dash${cropBusy ? " crop_modal_busy__dash" : ""}`}
            role="dialog"
            aria-modal="true"
            aria-labelledby="crop-title__dash"
            aria-busy={cropBusy}
          >
            <div className="crop_preview__dash">
              <div className="crop_area__dash">
                <Cropper
                  image={imageToCrop}
                  crop={crop}
                  zoom={zoom}
                  rotation={rotation}
                  aspect={9 / 16}
                  onCropChange={setCrop}
                  onZoomChange={setZoom}
                  onRotationChange={setRotation}
                  onCropComplete={onCropComplete}
                  objectFit="contain"
                />
              </div>
            </div>

            <section className="crop_side__dash">
              <header className="crop_header__dash">
                <button className="crop_back__dash" type="button" onClick={closeCrop} disabled={cropBusy} aria-label="Volver">
                  <span aria-hidden="true">←</span>
                </button>
                <h4 id="crop-title__dash">Recorta tu imagen</h4>
                <button className="crop_close__dash" type="button" onClick={closeCrop} disabled={cropBusy} aria-label="Cerrar recorte">
                  <span aria-hidden="true">×</span>
                </button>
              </header>

              <p className="crop_instruction__dash">Arrastra la foto para encuadrarla. Formato vertical 9:16.</p>

              <div className="crop_controls__dash">
                <div className="crop_control_group__dash">
                  <div className="crop_control_heading__dash">
                    <label htmlFor="crop-zoom__dash">Zoom</label>
                    <output htmlFor="crop-zoom__dash">{zoom.toFixed(1)}x</output>
                  </div>
                  <div className="crop_adjust_row__dash">
                    <button
                      className="crop_step_button__dash"
                      type="button"
                      onClick={() => setZoom((value) => Math.max(1, Number((value - 0.1).toFixed(1))))}
                      disabled={cropBusy || zoom <= 1}
                      aria-label="Reducir zoom"
                    >−</button>
                    <input
                      id="crop-zoom__dash"
                      className="crop_range__dash"
                      type="range"
                      min="1"
                      max="3"
                      step="0.1"
                      value={zoom}
                      onChange={(e) => setZoom(Number(e.target.value))}
                      disabled={cropBusy}
                    />
                    <button
                      className="crop_step_button__dash"
                      type="button"
                      onClick={() => setZoom((value) => Math.min(3, Number((value + 0.1).toFixed(1))))}
                      disabled={cropBusy || zoom >= 3}
                      aria-label="Aumentar zoom"
                    >+</button>
                  </div>
                </div>

                <div className="crop_control_group__dash">
                  <div className="crop_control_heading__dash">
                    <label htmlFor="crop-rotation__dash">Rotación</label>
                    <output htmlFor="crop-rotation__dash">{rotation}°</output>
                  </div>
                  <div className="crop_adjust_row__dash">
                    <button
                      className="crop_step_button__dash"
                      type="button"
                      onClick={() => setRotation((value) => Math.max(0, value - 1))}
                      disabled={cropBusy || rotation <= 0}
                      aria-label="Reducir rotación"
                    >−</button>
                    <input
                      id="crop-rotation__dash"
                      className="crop_range__dash"
                      type="range"
                      min="0"
                      max="360"
                      step="1"
                      value={rotation}
                      onChange={(e) => setRotation(Number(e.target.value))}
                      disabled={cropBusy}
                    />
                    <button
                      className="crop_step_button__dash"
                      type="button"
                      onClick={() => setRotation((value) => Math.min(360, value + 1))}
                      disabled={cropBusy || rotation >= 360}
                      aria-label="Aumentar rotación"
                    >+</button>
                  </div>
                </div>

                <div className="crop_utility_actions__dash">
                  <button
                    className="crop_secondary_button__dash"
                    type="button"
                    onClick={() => setRotation((value) => (value >= 270 ? 0 : Math.min(360, value + 90)))}
                    disabled={cropBusy}
                  >↻ Girar 90°</button>
                  <button
                    className="crop_secondary_button__dash"
                    type="button"
                    onClick={() => {
                      setCrop({ x: 0, y: 0 });
                      setZoom(1);
                      setRotation(0);
                      setCroppedAreaPixels(null);
                      setError("");
                    }}
                    disabled={cropBusy}
                  >Restablecer</button>
                </div>
                {error ? <p className="crop_error__dash" role="alert">{error}</p> : null}
                {uploading ? (
                  <div className="crop_upload_progress__dash" aria-live="polite">
                    <p>Subiendo… {uploadProgress}%</p>
                    <div role="progressbar" aria-label="Progreso de subida" aria-valuemin="0" aria-valuemax="100" aria-valuenow={uploadProgress}>
                      <span style={{ width: `${uploadProgress}%` }} />
                    </div>
                  </div>
                ) : null}
              </div>

              <div className="crop_actions__dash">
                <button className="crop_cancel_button__dash" type="button" onClick={closeCrop} disabled={cropBusy}>
                  Cancelar
                </button>
                <button
                  className="crop_submit_button__dash"
                  type="button"
                  onClick={handleConfirmCrop}
                  disabled={cropBusy || !croppedAreaPixels}
                >
                  {cropBusy ? "Procesando…" : "Recortar y usar"}
                </button>
              </div>
            </section>
          </div>
        </div>,
        document.body,
      ) : null}
    </section>
  );
};

export default CreatePostView;
