/** Detalle de receta (Receta.html?id=N): todo viene de GET /api/recipes/:id **/
import React, { useState } from "react";
import "./recipe.css";
import Layout from "../../componets/Layout/Layout.jsx";
import Comentarios from "../../componets/commentarios/Comentarios.jsx";
import StarRating from "../../componets/ui/StarRating.jsx";
import FavoriteButton from "../../componets/ui/FavoriteButton.jsx";
import { Loading, ErrorMessage } from "../../componets/ui/States.jsx";
import { api, imageUrl } from "../../lib/api.js";
import { useAsync } from "../../lib/hooks.js";
import { useSession } from "../../lib/session.js";
import { commaList, formatMinutes, formatQuantity, lines, paragraphs, formatDate } from "../../lib/format.js";

function Calificar({ receta }) {
    const { isLoggedIn } = useSession();
    const [mia, setMia] = useState(receta.my_rating ?? null);
    const [resumen, setResumen] = useState({ promedio: receta.promedio_puntos, total: receta.total_calificaciones });
    const [error, setError] = useState("");

    const guardar = async (puntos) => {
        setError("");
        try {
            const r = puntos === null ? await api.del(`/api/recipes/${receta.id_recipe}/rating`) : await api.put(`/api/recipes/${receta.id_recipe}/rating`, { puntos });
            setMia(r.my_rating);
            setResumen({ promedio: r.promedio_puntos, total: r.total_calificaciones });
        } catch (e) {
            setError(e.message);
        }
    };

    return (
        <section className="card calificar" aria-labelledby="tCalificar">
            <h2 id="tCalificar">Calificación</h2>
            <StarRating value={resumen.promedio || 0} total={resumen.total || 0} />
            {isLoggedIn ? (
                <div className="calificarMia">
                    <span>Tu calificación:</span>
                    <StarRating value={mia || 0} onChange={guardar} label="Tu calificación" />
                    {mia && <button className="btn btn-ghost btn-sm" onClick={() => guardar(null)}>Quitar</button>}
                </div>
            ) : (
                <p className="muted"><a href={`/login.html?next=${encodeURIComponent(window.location.pathname + window.location.search)}`}>Inicia sesión</a> para calificar esta receta.</p>
            )}
            {error && <p className="error-campo" role="alert">{error}</p>}
        </section>
    );
}

export default function App() {
    const { isAdmin, isLoggedIn } = useSession();
    const id = new URLSearchParams(window.location.search).get("id");
    const { data: r, error, loading, reload } = useAsync(
        () => (id ? api.get(`/api/recipes/${encodeURIComponent(id)}`) : Promise.reject(new Error("Falta el identificador de la receta."))),
        [id, isLoggedIn] // el detalle cambia con la sesión (is_favorite / my_rating)
    );

    const titulo = r?.title ? r.title : "Receta";
    const img = imageUrl(r?.imagen);

    return (
        <Layout titulo={titulo}>
            <div className="container recetaPagina">
                {loading && <Loading texto="Cargando receta…" />}
                {error && (
                    <div>
                        <ErrorMessage error={error.status === 404 ? new Error("Esta receta no existe o fue eliminada.") : error} onRetry={error.status === 404 ? undefined : reload} />
                        <p className="estado"><a className="btn btn-line" href="/Recetas.html">Ver todas las recetas</a></p>
                    </div>
                )}

                {r && (
                    <article>
                        <nav className="migas" aria-label="Ruta"><a href="/">Inicio</a> › <a href="/Recetas.html">Recetas</a> › <span>{r.title}</span></nav>

                        <header className="recetaCabecera">
                            {img && <img className="recetaImagen" src={img} alt={r.title} />}
                            <div className="recetaResumen">
                                <div className="chips">
                                    <a className="badge badge-rojo" href={`/Recetas.html?categoria=${r.id_category}`}>{r.category_name}</a>
                                    <a className="badge badge-azul" href={`/Departamentos.html?region=${r.id_region}`}>{r.region_name}</a>
                                </div>
                                <h1>{r.title}</h1>
                                <StarRating value={r.promedio_puntos || 0} total={r.total_calificaciones || 0} />
                                <ul className="recetaDatos">
                                    <li><span>Tiempo</span><strong>{formatMinutes(r.total_time_min) || "—"}</strong></li>
                                    <li><span>Porciones</span><strong>{r.servings ?? "—"}</strong></li>
                                    <li><span>Ingredientes</span><strong>{r.ingredients.length}</strong></li>
                                    <li><span>Pasos</span><strong>{r.steps.length}</strong></li>
                                </ul>
                                <div className="recetaAcciones">
                                    <FavoriteButton key={String(isLoggedIn)} idRecipe={r.id_recipe} initial={!!r.is_favorite} />
                                    {isAdmin && <a className="btn btn-ghost" href={`/Admin.html#/recetas/${r.id_recipe}`}>Editar en el panel</a>}
                                </div>
                                <p className="muted recetaAutor">Publicada por {r.author} · {formatDate(r.create_time)}</p>
                            </div>
                        </header>

                        {paragraphs(r.intro).length > 0 && (
                            <section className="recetaTexto"><h2>Introducción</h2>{paragraphs(r.intro).map((p, i) => <p key={i}>{p}</p>)}</section>
                        )}

                        <div className="recetaColumnas">
                            <section className="card recetaIngredientes" aria-labelledby="tIng">
                                <h2 id="tIng">Ingredientes</h2>
                                {r.ingredients.length === 0 ? <p className="muted">Aún no se han cargado los ingredientes.</p> : (
                                    <ul>
                                        {r.ingredients.map((i) => (
                                            <li key={i.id_ingredient}>
                                                {formatQuantity(i.quantity, i.unit) && <strong>{formatQuantity(i.quantity, i.unit)} </strong>}
                                                {i.ingredient_name}{i.note && <em className="muted"> — {i.note}</em>}
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </section>

                            <section className="recetaPasos" aria-labelledby="tPasos">
                                <h2 id="tPasos">Preparación</h2>
                                {r.steps.length === 0 ? <p className="muted">Aún no se han cargado los pasos.</p> : (
                                    <ol>
                                        {r.steps.map((s) => (
                                            <li key={s.id_cooking_method}>
                                                <p>{s.cooking_description}</p>
                                                {s.cooking_time_min > 0 && <span className="badge">⏱ {formatMinutes(s.cooking_time_min)}</span>}
                                                {s.cooking_img && <img src={imageUrl(s.cooking_img)} alt={`Paso ${s.step_order}`} loading="lazy" />}
                                            </li>
                                        ))}
                                    </ol>
                                )}
                            </section>
                        </div>

                        {commaList(r.side_dish).length > 0 && (
                            <section className="recetaTexto"><h2>Acompañantes más comunes</h2>
                                <div className="chips">{commaList(r.side_dish).map((a) => <span key={a} className="badge badge-verde">{a}</span>)}</div>
                            </section>
                        )}

                        {paragraphs(r.history).length > 0 && (
                            <section className="recetaTexto"><h2>Historia</h2>{paragraphs(r.history).map((p, i) => <p key={i}>{p}</p>)}</section>
                        )}

                        {lines(r.curiosities).length > 0 && (
                            <section className="card recetaCuriosos"><h2>Datos curiosos</h2><ul>{lines(r.curiosities).map((d, i) => <li key={i}>{d}</li>)}</ul></section>
                        )}

                        <Calificar key={`${r.id_recipe}-${isLoggedIn}`} receta={r} />
                        <Comentarios idRecipe={r.id_recipe} />
                    </article>
                )}
            </div>
        </Layout>
    );
}
