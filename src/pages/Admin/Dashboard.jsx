import React, { useState } from "react";
import { api } from "../../lib/api.js";
import { useAsync } from "../../lib/hooks.js";
import { formatDate } from "../../lib/format.js";
import { Loading, ErrorMessage } from "../../componets/ui/States.jsx";
import { BarList, Sparkline } from "../../componets/admin/Charts.jsx";

const TARJETAS = [
    ["recipes", "Recetas", "#/recetas"], ["users", "Usuarios", "#/usuarios"], ["categories", "Categorías", "#/categorias"],
    ["regions", "Regiones", "#/regiones"], ["ingredients", "Ingredientes", "#/ingredientes"], ["comments", "Comentarios"],
    ["ratings", "Calificaciones"], ["favorites", "Favoritos"], ["images", "Imágenes", "#/imagenes"],
];

export default function Dashboard() {
    const { data: s, error, loading, reload } = useAsync(() => api.get("/api/stats"), []);
    const [err, setErr] = useState("");

    const borrarComentario = async (id) => {
        if (!window.confirm("¿Eliminar este comentario?")) return;
        try { await api.del(`/api/comments/${id}`); reload(); } catch (e) { setErr(e.message); }
    };

    if (loading) return <Loading texto="Cargando estadísticas…" />;
    if (error) return <ErrorMessage error={error} onRetry={reload} />;

    return (
        <>
            <h1>Resumen general</h1>
            {err && <div className="alert alert-error" role="alert">{err}</div>}
            <ul className="statGrid">
                {TARJETAS.map(([k, texto, href]) => (
                    <li key={k} className="statCard">
                        {href ? <a href={href}><strong>{s.totals[k]}</strong><span>{texto}</span></a> : <div><strong>{s.totals[k]}</strong><span>{texto}</span></div>}
                    </li>
                ))}
                <li className="statCard"><div><strong>{s.totals.avg_rating ?? "—"}</strong><span>Calificación media</span></div></li>
            </ul>

            <div className="adminCols">
                <section className="card"><h2>Recetas por categoría</h2><BarList items={s.recipes_by_category} /></section>
                <section className="card"><h2>Recetas por región</h2><BarList items={s.recipes_by_region} /></section>
                <section className="card"><h2>Nuevos usuarios (30 días)</h2><Sparkline data={s.signups_30d} /></section>
            </div>

            <div className="adminCols">
                <section className="card"><h2>Mejor calificadas</h2>
                    {s.top_rated.length === 0 ? <p className="muted">Aún no hay calificaciones.</p> : (
                        <ol className="listaRank">{s.top_rated.map((r) => <li key={r.id_recipe}><a href={`/Receta.html?id=${r.id_recipe}`}>{r.title}</a><span>★ {r.promedio_puntos} ({r.total_calificaciones})</span></li>)}</ol>
                    )}
                </section>
                <section className="card"><h2>Más guardadas</h2>
                    {s.most_favorited.length === 0 ? <p className="muted">Aún no hay favoritos.</p> : (
                        <ol className="listaRank">{s.most_favorited.map((r) => <li key={r.id_recipe}><a href={`/Receta.html?id=${r.id_recipe}`}>{r.title}</a><span>♥ {r.total_favoritos}</span></li>)}</ol>
                    )}
                </section>
                <section className="card"><h2>Últimos registros</h2>
                    <ul className="listaRank">{s.new_users.map((u) => <li key={u.id_user}><span>{u.username} <small className="muted">{u.email}</small></span><span>{formatDate(u.create_time)}</span></li>)}</ul>
                </section>
            </div>

            <section className="card">
                <h2>Comentarios recientes</h2>
                {s.recent_comments.length === 0 ? <p className="muted">Sin comentarios todavía.</p> : (
                    <ul className="listaRank">
                        {s.recent_comments.map((c) => (
                            <li key={c.id_comment}>
                                <span><strong>{c.username}</strong> en <a href={`/Receta.html?id=${c.id_recipe}`}>{c.recipe_title}</a>: “{c.user_comment}”</span>
                                <button className="btn btn-ghost btn-sm" onClick={() => borrarComentario(c.id_comment)}>Eliminar</button>
                            </li>
                        ))}
                    </ul>
                )}
            </section>
        </>
    );
}
