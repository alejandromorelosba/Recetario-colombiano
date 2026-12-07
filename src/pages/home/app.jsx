import React from "react";
import "./home.css";
import Layout from "../../componets/Layout/Layout.jsx";
import DescripGrid from "../../componets/descricion/DescripGrid.jsx";
import { Loading, ErrorMessage, Empty } from "../../componets/ui/States.jsx";
import { api } from "../../lib/api.js";
import { useAsync } from "../../lib/hooks.js";
import { useSession } from "../../lib/session.js";

// Parcel empaqueta la imagen y devuelve su ruta real
const portada = new URL("../../../public/Inicio/pagina de inicio.jpg", import.meta.url).href;

export default function App() {
    const { isAdmin } = useSession();
    const recientes = useAsync(() => api.get("/api/recipes?limit=6", { auth: false }), []);
    const destacadas = useAsync(() => api.get("/api/recipes?sort=rating&limit=3", { auth: false }), []);
    const categorias = useAsync(() => api.get("/api/categories", { auth: false }), []);
    const regiones = useAsync(() => api.get("/api/regions", { auth: false }), []);

    // Solo se destacan recetas con calificaciones y que no se repitan en "recientes"
    const yaMostradas = new Set(recientes.data?.data.map((r) => r.id_recipe) ?? []);
    const conNota = destacadas.data?.data.filter((r) => r.promedio_puntos !== null && !yaMostradas.has(r.id_recipe)) ?? [];

    return (
        <Layout titulo="Inicio">
            <section className="hero" style={{ backgroundImage: `linear-gradient(rgba(70,49,35,.62), rgba(70,49,35,.74)), url("${portada}")` }}>
                <div className="container"><div className="heroContenido">
                    <h1>Recetario Colombiano</h1>
                    <p>
                        Un espacio dedicado a la rica y diversa gastronomía de Colombia: recetas tradicionales que reflejan
                        la cultura y los sabores únicos de cada región del país.
                    </p>
                    <div className="heroAcciones">
                        <a className="btn btn-sol" href="/Recetas.html">Ver todas las recetas</a>
                        <a className="btn btn-ghost heroGhost" href="/Departamentos.html">Explorar por región</a>
                    </div>
                </div></div>
            </section>

            <div className="container">
                <section className="section introduccion">
                    <p>
                        Explora nuestras secciones para descubrir recetas detalladas, consejos culinarios y la historia detrás de
                        cada plato. Ya seas cocinero experimentado o principiante, nuestro recetario está diseñado para inspirarte
                        y guiarte en tu viaje culinario.
                    </p>
                </section>

                {categorias.data?.some((c) => c.recipe_count > 0) && (
                    <section className="section">
                        <div className="section-title"><h2>Explora por categoría</h2></div>
                        <div className="chips">
                            {categorias.data.filter((c) => c.recipe_count > 0).map((c) => (
                                <a key={c.id_category} className="chip" href={`/Recetas.html?categoria=${c.id_category}`}>
                                    {c.category_name} <small>({c.recipe_count})</small>
                                </a>
                            ))}
                        </div>
                    </section>
                )}

                <section className="section">
                    <div className="section-title">
                        <h2>Recetas recientes</h2>
                        <a href="/Recetas.html">Ver todas →</a>
                    </div>
                    {recientes.loading && <Loading texto="Cargando recetas…" />}
                    {recientes.error && <ErrorMessage error={recientes.error} onRetry={recientes.reload} />}
                    {recientes.data && recientes.data.data.length === 0 && (
                        <Empty titulo="Aún no hay recetas publicadas">
                            {isAdmin ? <a href="/Admin.html#/recetas/nueva">Crea la primera desde el panel</a> : "Vuelve pronto: estamos preparando el menú."}
                        </Empty>
                    )}
                    {recientes.data && <DescripGrid items={recientes.data.data} />}
                </section>

                {conNota.length > 0 && (
                    <section className="section">
                        <div className="section-title"><h2>Las mejor calificadas</h2></div>
                        <DescripGrid items={conNota} />
                    </section>
                )}

                {regiones.data?.length > 0 && (
                    <section className="section">
                        <div className="section-title"><h2>Seis regiones, mil sabores</h2></div>
                        <div className="regionesHome">
                            {regiones.data.map((r) => (
                                <a key={r.id_region} className="regionHome" href={`/Departamentos.html?region=${r.id_region}`}>
                                    <strong>{r.region_name}</strong>
                                    <span>{r.recipe_count} {r.recipe_count === 1 ? "receta" : "recetas"}</span>
                                </a>
                            ))}
                        </div>
                    </section>
                )}
            </div>
        </Layout>
    );
}
