import React, { useState } from "react";
import "./comentarios.css";
import { api } from "../../lib/api.js";
import { useSession } from "../../lib/session.js";
import { useAsync } from "../../lib/hooks.js";
import { formatDate, initials } from "../../lib/format.js";
import { Loading, ErrorMessage } from "../ui/States.jsx";
import Pagination from "../ui/Pagination.jsx";

/** Comentarios de una receta: lectura pública, escribir requiere sesión **/
export default function Comentarios({ idRecipe }) {
    const { user, isLoggedIn, isAdmin } = useSession();
    const [page, setPage] = useState(1);
    const [texto, setTexto] = useState("");
    const [enviando, setEnviando] = useState(false);
    const [error, setError] = useState("");

    const { data, error: loadError, loading, reload } = useAsync(
        () => api.get(`/api/recipes/${idRecipe}/comments?page=${page}&limit=10`, { auth: false }),
        [idRecipe, page]
    );

    const enviar = async (e) => {
        e.preventDefault();
        if (!texto.trim()) return setError("Escribe un comentario antes de enviar.");
        setEnviando(true);
        setError("");
        try {
            await api.post(`/api/recipes/${idRecipe}/comments`, { user_comment: texto });
            setTexto("");
            page === 1 ? reload() : setPage(1);
        } catch (err) {
            setError(err.message);
        } finally {
            setEnviando(false);
        }
    };

    const borrar = async (id) => {
        if (!window.confirm("¿Eliminar este comentario?")) return;
        try {
            await api.del(`/api/comments/${id}`);
            reload();
        } catch (err) {
            setError(err.message);
        }
    };

    return (
        <section className="comentarios" aria-labelledby="tituloComentarios">
            <h2 id="tituloComentarios">Comentarios {data && <small className="muted">({data.pagination.total})</small>}</h2>

            {isLoggedIn ? (
                <form className="comentarioForm" onSubmit={enviar}>
                    <div className="field">
                        <label htmlFor="nuevoComentario">Comparte tu experiencia con esta receta</label>
                        <textarea
                            id="nuevoComentario"
                            value={texto}
                            maxLength={500}
                            onChange={(e) => setTexto(e.target.value)}
                            placeholder="¿Cómo te quedó? ¿Le cambiaste algo?"
                        />
                        <span className="hint">{texto.length}/500</span>
                    </div>
                    {error && <div className="alert alert-error" role="alert">{error}</div>}
                    <button className="btn" disabled={enviando}>{enviando ? "Enviando…" : "Publicar comentario"}</button>
                </form>
            ) : (
                <p className="alert alert-info">
                    <a href={`/login.html?next=${encodeURIComponent(window.location.pathname + window.location.search)}`}>Inicia sesión</a>{" "}
                    para dejar un comentario.
                </p>
            )}

            {loading && <Loading texto="Cargando comentarios…" />}
            {loadError && <ErrorMessage error={loadError} onRetry={reload} />}
            {data && data.data.length === 0 && <p className="muted">Aún no hay comentarios. ¡Sé el primero!</p>}

            <ul className="comentarioLista">
                {data?.data.map((c) => (
                    <li key={c.id_comment} className="comentario">
                        <span className="avatar">{initials(c.username)}</span>
                        <div className="comentarioCuerpo">
                            <div className="comentarioCabeza">
                                <strong>{c.username}</strong>
                                <span className="muted">{formatDate(c.create_time)}</span>
                                {(isAdmin || c.id_user === user?.id_user) && (
                                    <button className="btn btn-ghost btn-sm" onClick={() => borrar(c.id_comment)}>Eliminar</button>
                                )}
                            </div>
                            <p>{c.user_comment}</p>
                        </div>
                    </li>
                ))}
            </ul>
            {data && <Pagination page={data.pagination.page} pages={data.pagination.pages} onChange={setPage} />}
        </section>
    );
}
