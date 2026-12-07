import React, { useRef, useState } from "react";
import Modal from "./Modal.jsx";
import { api, imageUrl } from "../../lib/api.js";
import { useAsync } from "../../lib/hooks.js";
import { Loading } from "../ui/States.jsx";

export const TIPOS = ["image/jpeg", "image/png", "image/webp"];
export const MAX_MB = 2;

/** Valida el archivo en el navegador (el backend lo vuelve a validar) y lo sube **/
export async function subirImagen(file) {
    if (!TIPOS.includes(file.type)) throw new Error("Solo se permiten imágenes JPG, PNG o WebP.");
    if (file.size > MAX_MB * 1024 * 1024) throw new Error(`La imagen pesa ${(file.size / 1048576).toFixed(1)} MB; el máximo es ${MAX_MB} MB.`);
    return api.uploadImage(file);
}

function Galeria({ onPick, onClose }) {
    const inputRef = useRef(null);
    const { data, loading, error, reload } = useAsync(() => api.get("/api/images"), []);
    const [subiendo, setSubiendo] = useState(false);
    const [err, setErr] = useState("");

    const subir = async (file) => {
        if (!file) return;
        setErr("");
        setSubiendo(true);
        try {
            const img = await subirImagen(file);
            onPick(img.url);
        } catch (e) {
            setErr(e.message);
            setSubiendo(false);
        }
    };

    return (
        <Modal titulo="Imagen de la receta" onClose={onClose} ancho={760}>
            <div className="subirZona">
                <input ref={inputRef} type="file" accept={TIPOS.join(",")} hidden onChange={(e) => subir(e.target.files[0])} />
                <button className="btn" onClick={() => inputRef.current.click()} disabled={subiendo}>{subiendo ? "Subiendo…" : "Subir una imagen nueva"}</button>
                <span className="muted">JPG, PNG o WebP · máximo {MAX_MB} MB</span>
            </div>
            {(err || error) && <div className="alert alert-error" role="alert">{err || error.message} {error && <button className="btn btn-ghost btn-sm" onClick={reload}>Reintentar</button>}</div>}
            <h4>O elige una de la galería</h4>
            {loading && <Loading />}
            {data && data.length === 0 && <p className="muted">Todavía no hay imágenes subidas.</p>}
            <div className="galeria">
                {data?.map((i) => (
                    <button key={i.id_image} className="galeriaItem" onClick={() => onPick(i.url)} title={i.filename}>
                        <img src={imageUrl(i.url)} alt={i.filename} loading="lazy" />
                        <span>{i.filename}</span>
                    </button>
                ))}
            </div>
        </Modal>
    );
}

export default function ImagePicker({ value, onChange }) {
    const [abierto, setAbierto] = useState(false);
    return (
        <div className="imagePicker">
            {value ? <img src={imageUrl(value)} alt="Vista previa" /> : <div className="imagePickerVacio">Sin imagen</div>}
            <div className="imagePickerBotones">
                <button type="button" className="btn btn-line btn-sm" onClick={() => setAbierto(true)}>{value ? "Cambiar imagen" : "Elegir imagen"}</button>
                {value && <button type="button" className="btn btn-ghost btn-sm" onClick={() => onChange("")}>Quitar</button>}
            </div>
            {abierto && <Galeria onClose={() => setAbierto(false)} onPick={(url) => { onChange(url); setAbierto(false); }} />}
        </div>
    );
}
