import React, { useState } from "react";
import { api, imageUrl, qs } from "../../lib/api.js";
import { useAsync, useDebounce } from "../../lib/hooks.js";
import { formatDate } from "../../lib/format.js";
import { Loading, ErrorMessage, Empty } from "../../componets/ui/States.jsx";
import Pagination from "../../componets/ui/Pagination.jsx";
import { ConfirmDialog } from "../../componets/admin/Modal.jsx";

export default function Recipes() {
    const [q, setQ] = useState("");
    const [page, setPage] = useState(1);
    const search = useDebounce(q, 350);
    const { data, error, loading, reload } = useAsync(() => api.get(`/api/recipes${qs({ search, page, limit: 10 })}`), [search, page]);
    const [borrar, setBorrar] = useState(null);
    const [ocupado, setOcupado] = useState(false);
    const [err, setErr] = useState("");

    const confirmar = async () => {
        setOcupado(true);
        setErr("");
        try {
            await api.del(`/api/recipes/${borrar.id_recipe}`);
            setBorrar(null);
            if (data.data.length === 1 && page > 1) setPage(page - 1); else reload();
        } catch (e) { setErr(e.message); } finally { setOcupado(false); }
    };

    return (
        <>
            <div className="adminTitulo">
                <h1>Recetas</h1>
                <a className="btn" href="#/recetas/nueva">+ Nueva receta</a>
            </div>
            <div className="field adminBuscar"><label htmlFor="bq">Buscar</label>
                <input id="bq" type="search" placeholder="Título de la receta…" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} /></div>

            {loading && <Loading />}
            {error && <ErrorMessage error={error} onRetry={reload} />}
            {data && data.data.length === 0 && <Empty titulo="No hay recetas">{search ? "Ninguna coincide con la búsqueda." : "Crea la primera con el botón “Nueva receta”."}</Empty>}
            {data && data.data.length > 0 && (
                <div className="tablaWrap">
                    <table className="tabla">
                        <thead><tr><th>Imagen</th><th>Título</th><th>Categoría</th><th>Región</th><th>Nota</th><th>Creada</th><th>Acciones</th></tr></thead>
                        <tbody>
                            {data.data.map((r) => (
                                <tr key={r.id_recipe}>
                                    <td>{r.imagen ? <img className="miniatura" src={imageUrl(r.imagen)} alt="" loading="lazy" /> : <span className="miniatura vacia" />}</td>
                                    <td><strong>{r.title}</strong></td>
                                    <td>{r.category_name}</td><td>{r.region_name}</td>
                                    <td>{r.promedio_puntos ? `★ ${r.promedio_puntos} (${r.total_calificaciones})` : "—"}</td>
                                    <td>{formatDate(r.create_time)}</td>
                                    <td className="acciones">
                                        <a className="btn btn-ghost btn-sm" href={`/Receta.html?id=${r.id_recipe}`}>Ver</a>
                                        <a className="btn btn-line btn-sm" href={`#/recetas/${r.id_recipe}`}>Editar</a>
                                        <button className="btn btn-danger btn-sm" onClick={() => { setErr(""); setBorrar(r); }}>Eliminar</button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
            {data && <Pagination page={data.pagination.page} pages={data.pagination.pages} onChange={setPage} />}

            {borrar && (
                <ConfirmDialog peligro titulo="Eliminar receta" textoConfirmar="Eliminar" ocupado={ocupado} error={err}
                    mensaje={`¿Eliminar “${borrar.title}”? También se borrarán sus pasos, comentarios, favoritos y calificaciones. Esta acción no se puede deshacer.`}
                    onConfirm={confirmar} onCancel={() => setBorrar(null)} />
            )}
        </>
    );
}
