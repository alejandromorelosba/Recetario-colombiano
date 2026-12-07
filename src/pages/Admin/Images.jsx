import React, { useRef, useState } from "react";
import { api, imageUrl } from "../../lib/api.js";
import { useAsync } from "../../lib/hooks.js";
import { Loading, ErrorMessage, Empty } from "../../componets/ui/States.jsx";
import { ConfirmDialog } from "../../componets/admin/Modal.jsx";
import { subirImagen, TIPOS, MAX_MB } from "../../componets/admin/ImagePicker.jsx";
import { formatDate } from "../../lib/format.js";

const kb = (b) => (b > 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.round(b / 1024)} KB`);

export default function Images() {
    const { data, error, loading, reload } = useAsync(() => api.get("/api/images"), []);
    const input = useRef(null);
    const [subiendo, setSubiendo] = useState(false);
    const [msg, setMsg] = useState(null);
    const [borrar, setBorrar] = useState(null);
    const [ocupado, setOcupado] = useState(false);

    const subir = async (files) => {
        setMsg(null);
        setSubiendo(true);
        let ok = 0;
        for (const file of files) {
            try { await subirImagen(file); ok++; } catch (e) { setMsg({ tipo: "error", texto: `${file.name}: ${e.message}` }); }
        }
        if (ok) { setMsg((m) => m || { tipo: "ok", texto: `${ok} ${ok === 1 ? "imagen subida" : "imágenes subidas"}.` }); reload(); }
        setSubiendo(false);
        input.current.value = "";
    };

    const eliminar = async () => {
        setOcupado(true);
        try { await api.del(`/api/images/${borrar.id_image}`); setBorrar(null); reload(); }
        catch (e) { setMsg({ tipo: "error", texto: e.message }); setBorrar(null); } finally { setOcupado(false); }
    };

    const copiar = async (url) => {
        try { await navigator.clipboard.writeText(imageUrl(url)); setMsg({ tipo: "ok", texto: "URL copiada al portapapeles." }); } catch { setMsg({ tipo: "error", texto: "No se pudo copiar la URL." }); }
    };

    return (
        <>
            <div className="adminTitulo">
                <h1>Imágenes</h1>
                <div>
                    <input ref={input} type="file" multiple accept={TIPOS.join(",")} hidden onChange={(e) => subir([...e.target.files])} />
                    <button className="btn" disabled={subiendo} onClick={() => input.current.click()}>{subiendo ? "Subiendo…" : "+ Subir imágenes"}</button>
                </div>
            </div>
            <p className="muted">JPG, PNG o WebP · máximo {MAX_MB} MB por archivo. Una imagen en uso por una receta no se puede eliminar.</p>
            {msg && <div className={`alert alert-${msg.tipo === "ok" ? "ok" : "error"}`} role="alert">{msg.texto}</div>}

            {loading && <Loading />}
            {error && <ErrorMessage error={error} onRetry={reload} />}
            {data && data.length === 0 && <Empty titulo="Sin imágenes">Sube la primera con el botón de arriba.</Empty>}
            <div className="galeriaAdmin">
                {data?.map((i) => (
                    <figure key={i.id_image} className="card imagenCard">
                        <img src={imageUrl(i.url)} alt={i.filename} loading="lazy" />
                        <figcaption>
                            <strong title={i.filename}>{i.filename}</strong>
                            <small className="muted">{kb(i.size_bytes)} · {formatDate(i.create_time)}</small>
                            <span className={`badge ${i.used_by ? "badge-verde" : ""}`}>{i.used_by ? `En uso (${i.used_by})` : "Sin usar"}</span>
                            <span className="acciones">
                                <button className="btn btn-ghost btn-sm" onClick={() => copiar(i.url)}>Copiar URL</button>
                                <button className="btn btn-danger btn-sm" disabled={i.used_by > 0} title={i.used_by ? "En uso: cámbiala primero en la receta" : ""} onClick={() => setBorrar(i)}>Eliminar</button>
                            </span>
                        </figcaption>
                    </figure>
                ))}
            </div>
            {borrar && <ConfirmDialog peligro titulo="Eliminar imagen" textoConfirmar="Eliminar" ocupado={ocupado} mensaje={`¿Eliminar “${borrar.filename}”?`} onConfirm={eliminar} onCancel={() => setBorrar(null)} />}
        </>
    );
}
