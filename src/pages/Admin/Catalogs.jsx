/** CRUD genérico para categorías, regiones e ingredientes (mismo componente, distinta configuración) **/
import React, { useState } from "react";
import { api } from "../../lib/api.js";
import { useAsync } from "../../lib/hooks.js";
import { Loading, ErrorMessage, Empty } from "../../componets/ui/States.jsx";
import { ConfirmDialog } from "../../componets/admin/Modal.jsx";

export const CATALOGOS = {
    categorias: { endpoint: "/api/categories", id: "id_category", nombre: "category_name", extra: "category_description", singular: "categoría", plural: "Categorías", extraLabel: "Descripción" },
    regiones: { endpoint: "/api/regions", id: "id_region", nombre: "region_name", singular: "región", plural: "Regiones" },
    ingredientes: { endpoint: "/api/ingredients", id: "id_ingredient", nombre: "ingredient_name", singular: "ingrediente", plural: "Ingredientes" },
};

export default function Catalogs({ tipo }) {
    const c = CATALOGOS[tipo];
    const { data, error, loading, reload } = useAsync(() => api.get(c.endpoint), [tipo]);
    const [editando, setEditando] = useState(null); // { id|null, nombre, extra }
    const [err, setErr] = useState("");
    const [guardando, setGuardando] = useState(false);
    const [borrar, setBorrar] = useState(null);
    const [filtro, setFiltro] = useState("");

    const guardar = async (e) => {
        e.preventDefault();
        setErr("");
        if (!editando.nombre.trim()) return setErr("El nombre es obligatorio.");
        const body = { [c.nombre]: editando.nombre.trim(), ...(c.extra && { [c.extra]: editando.extra.trim() || null }) };
        setGuardando(true);
        try {
            if (editando.id) await api.put(`${c.endpoint}/${editando.id}`, body); else await api.post(c.endpoint, body);
            setEditando(null);
            reload();
        } catch (e2) { setErr(e2.message); } finally { setGuardando(false); }
    };

    const eliminar = async () => {
        setGuardando(true);
        setErr("");
        try { await api.del(`${c.endpoint}/${borrar[c.id]}`); setBorrar(null); reload(); }
        catch (e) { setErr(e.message); } finally { setGuardando(false); }
    };

    const lista = data?.filter((x) => x[c.nombre].toLowerCase().includes(filtro.toLowerCase()));

    return (
        <>
            <div className="adminTitulo">
                <h1>{c.plural}</h1>
                <button className="btn" onClick={() => { setErr(""); setEditando({ id: null, nombre: "", extra: "" }); }}>+ Nueva {c.singular}</button>
            </div>

            {editando && (
                <form className="card formInline" onSubmit={guardar} noValidate>
                    <h3>{editando.id ? `Editar ${c.singular}` : `Nueva ${c.singular}`}</h3>
                    {err && <div className="alert alert-error" role="alert">{err}</div>}
                    <div className="field-row">
                        <div className="field"><label htmlFor="cNombre">Nombre *</label><input id="cNombre" autoFocus value={editando.nombre} onChange={(e) => setEditando({ ...editando, nombre: e.target.value })} /></div>
                        {c.extra && <div className="field"><label htmlFor="cExtra">{c.extraLabel}</label><input id="cExtra" value={editando.extra} maxLength={255} onChange={(e) => setEditando({ ...editando, extra: e.target.value })} /></div>}
                    </div>
                    <div className="barraGuardar"><button type="button" className="btn btn-ghost" onClick={() => setEditando(null)}>Cancelar</button><button className="btn" disabled={guardando}>{guardando ? "Guardando…" : "Guardar"}</button></div>
                </form>
            )}

            {data && data.length > 6 && <div className="field adminBuscar"><label htmlFor="cFiltro">Filtrar</label><input id="cFiltro" type="search" value={filtro} onChange={(e) => setFiltro(e.target.value)} /></div>}
            {loading && <Loading />}
            {error && <ErrorMessage error={error} onRetry={reload} />}
            {data && data.length === 0 && <Empty titulo={`No hay ${c.plural.toLowerCase()}`}>Crea la primera con el botón de arriba.</Empty>}
            {lista && lista.length > 0 && (
                <div className="tablaWrap">
                    <table className="tabla">
                        <thead><tr><th>Nombre</th>{c.extra && <th>{c.extraLabel}</th>}<th>Recetas</th><th>Acciones</th></tr></thead>
                        <tbody>
                            {lista.map((x) => (
                                <tr key={x[c.id]}>
                                    <td><strong>{x[c.nombre]}</strong></td>
                                    {c.extra && <td className="muted">{x[c.extra] || "—"}</td>}
                                    <td>{x.recipe_count}</td>
                                    <td className="acciones">
                                        <button className="btn btn-line btn-sm" onClick={() => { setErr(""); setEditando({ id: x[c.id], nombre: x[c.nombre], extra: x[c.extra] || "" }); }}>Editar</button>
                                        <button className="btn btn-danger btn-sm" disabled={x.recipe_count > 0} title={x.recipe_count > 0 ? "En uso: no se puede eliminar" : ""}
                                                onClick={() => { setErr(""); setBorrar(x); }}>Eliminar</button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {borrar && (
                <ConfirmDialog peligro titulo={`Eliminar ${c.singular}`} textoConfirmar="Eliminar" ocupado={guardando} error={err}
                    mensaje={`¿Eliminar “${borrar[c.nombre]}”?`} onConfirm={eliminar} onCancel={() => setBorrar(null)} />
            )}
        </>
    );
}
