/** Catálogo de recetas con búsqueda, filtros y paginación. Lo reutilizan Recetas, Aperitivos, Postres y Departamentos **/
import React, { useEffect } from "react";
import "./catalog.css";
import { api, qs } from "../../lib/api.js";
import { useAsync, useDebounce, useUrlState } from "../../lib/hooks.js";
import { sameName } from "../../lib/format.js";
import DescripGrid from "../descricion/DescripGrid.jsx";
import Pagination from "../ui/Pagination.jsx";
import { Loading, ErrorMessage, Empty } from "../ui/States.jsx";

const ORDENES = [
    { value: "recent", texto: "Más recientes" },
    { value: "rating", texto: "Mejor calificadas" },
    { value: "title", texto: "Nombre (A-Z)" },
];

/**
 * presetCategory: nombre de una categoría fija (p. ej. "Postre"): la página queda filtrada por ella
 * regionTiles: muestra las regiones como tarjetas grandes (página Departamentos)
 */
export default function Catalog({ titulo, descripcion, presetCategory, regionTiles = false }) {
    const [f, setF] = useUrlState({ q: "", categoria: "", region: "", orden: "recent", pagina: "1" });
    const q = useDebounce(f.q, 350);

    const categorias = useAsync(() => api.get("/api/categories", { auth: false }), []);
    const regiones = useAsync(() => api.get("/api/regions", { auth: false }), []);

    // Con categoría fija se busca su id entre las categorías reales de la base de datos
    const fija = presetCategory ? categorias.data?.find((c) => sameName(c.category_name, presetCategory)) : null;
    const idCategoria = presetCategory ? fija?.id_category ?? "" : f.categoria;
    const esperandoCategoria = presetCategory && categorias.loading;
    const categoriaNoExiste = presetCategory && categorias.data && !fija;

    const recetas = useAsync(
        () =>
            esperandoCategoria || categoriaNoExiste
                ? Promise.resolve(null)
                : api.get(
                      `/api/recipes${qs({ search: q, category: idCategoria, region: f.region, sort: f.orden, page: f.pagina, limit: 12 })}`,
                      { auth: false }
                  ),
        [q, idCategoria, f.region, f.orden, f.pagina, esperandoCategoria, categoriaNoExiste]
    );

    // Al cambiar un filtro se vuelve a la página 1
    const cambiar = (patch) => setF({ ...patch, pagina: "1" });
    useEffect(() => {
        if (titulo) document.title = `${titulo} · Recetario Colombiano`;
    }, [titulo]);

    const lista = recetas.data;
    const hayFiltros = f.q || f.region || (!presetCategory && f.categoria);

    return (
        <>
            <section className="catalogoCabecera">
                <div className="container">
                    <h1>{titulo}</h1>
                    {descripcion && <p>{descripcion}</p>}
                </div>
            </section>

            <div className="container">
                {regionTiles && regiones.data && (
                    <div className="regionTiles" role="group" aria-label="Regiones">
                        <button className={`regionTile ${!f.region ? "activo" : ""}`} aria-pressed={!f.region} onClick={() => cambiar({ region: "" })}>
                            <strong>Todas</strong><span>{regiones.data.reduce((s, r) => s + r.recipe_count, 0)} recetas</span>
                        </button>
                        {regiones.data.map((r) => (
                            <button key={r.id_region} className={`regionTile ${String(r.id_region) === f.region ? "activo" : ""}`}
                                    aria-pressed={String(r.id_region) === f.region} onClick={() => cambiar({ region: String(r.id_region) })}>
                                <strong>{r.region_name}</strong><span>{r.recipe_count} {r.recipe_count === 1 ? "receta" : "recetas"}</span>
                            </button>
                        ))}
                    </div>
                )}

                <div className="filtros card">
                    <div className="field filtroBusca">
                        <label htmlFor="filtroQ">Buscar</label>
                        <input id="filtroQ" type="search" value={f.q} placeholder="Nombre de la receta…" onChange={(e) => cambiar({ q: e.target.value })} />
                    </div>
                    {!regionTiles && (
                        <div className="field">
                            <label htmlFor="filtroRegion">Región</label>
                            <select id="filtroRegion" value={f.region} onChange={(e) => cambiar({ region: e.target.value })}>
                                <option value="">Todas</option>
                                {regiones.data?.map((r) => <option key={r.id_region} value={r.id_region}>{r.region_name}</option>)}
                            </select>
                        </div>
                    )}
                    <div className="field">
                        <label htmlFor="filtroOrden">Ordenar por</label>
                        <select id="filtroOrden" value={f.orden} onChange={(e) => cambiar({ orden: e.target.value })}>
                            {ORDENES.map((o) => <option key={o.value} value={o.value}>{o.texto}</option>)}
                        </select>
                    </div>
                    {hayFiltros && (
                        <button className="btn btn-ghost btn-sm filtroLimpiar" onClick={() => setF({ q: "", categoria: "", region: "", pagina: "1" })}>
                            Limpiar filtros
                        </button>
                    )}
                </div>

                {!presetCategory && categorias.data && (
                    <div className="chips filtroCategorias" role="group" aria-label="Categorías">
                        <button className="chip" aria-pressed={!f.categoria} onClick={() => cambiar({ categoria: "" })}>Todas</button>
                        {categorias.data.map((c) => (
                            <button key={c.id_category} className="chip" aria-pressed={String(c.id_category) === f.categoria}
                                    onClick={() => cambiar({ categoria: String(c.id_category) })}>
                                {c.category_name} <small>({c.recipe_count})</small>
                            </button>
                        ))}
                    </div>
                )}

                <div className="catalogoResultado" aria-live="polite">
                    {categoriaNoExiste && (
                        <Empty titulo={`Aún no existe la categoría “${presetCategory}”`}>
                            Un administrador puede crearla desde el panel administrativo.
                        </Empty>
                    )}
                    {(recetas.loading || esperandoCategoria) && <Loading texto="Buscando recetas…" />}
                    {recetas.error && <ErrorMessage error={recetas.error} onRetry={recetas.reload} />}
                    {lista && !recetas.loading && (
                        <>
                            <p className="muted contador">{lista.pagination.total} {lista.pagination.total === 1 ? "receta encontrada" : "recetas encontradas"}</p>
                            {lista.data.length === 0 ? (
                                <Empty titulo="No encontramos recetas">
                                    {hayFiltros ? "Prueba con otra búsqueda o limpia los filtros." : "Todavía no hay recetas publicadas aquí."}
                                </Empty>
                            ) : (
                                <DescripGrid items={lista.data} />
                            )}
                            <Pagination page={lista.pagination.page} pages={lista.pagination.pages}
                                        onChange={(p) => { setF({ pagina: String(p) }); window.scrollTo({ top: 0, behavior: "smooth" }); }} />
                        </>
                    )}
                </div>
            </div>
        </>
    );
}
