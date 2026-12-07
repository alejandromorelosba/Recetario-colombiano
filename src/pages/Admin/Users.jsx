/** Usuarios, roles y permisos. Las reglas reales las aplica el backend (no se puede uno degradar ni borrar a sí mismo) **/
import React, { useState } from "react";
import { api, qs } from "../../lib/api.js";
import { useAsync, useDebounce } from "../../lib/hooks.js";
import { useSession } from "../../lib/session.js";
import { formatDate, initials } from "../../lib/format.js";
import { Loading, ErrorMessage, Empty } from "../../componets/ui/States.jsx";
import Pagination from "../../componets/ui/Pagination.jsx";
import { ConfirmDialog } from "../../componets/admin/Modal.jsx";

export default function Users() {
    const { user: yo } = useSession();
    const [q, setQ] = useState("");
    const [role, setRole] = useState("");
    const [page, setPage] = useState(1);
    const search = useDebounce(q, 350);
    const { data, error, loading, reload } = useAsync(() => api.get(`/api/users${qs({ search, role, page, limit: 10 })}`), [search, role, page]);
    const [accion, setAccion] = useState(null); // { tipo: 'rol'|'borrar', usuario, rol }
    const [ocupado, setOcupado] = useState(false);
    const [err, setErr] = useState("");

    const ejecutar = async () => {
        setOcupado(true);
        setErr("");
        try {
            if (accion.tipo === "rol") await api.put(`/api/users/${accion.usuario.id_user}/role`, { role: accion.rol });
            else await api.del(`/api/users/${accion.usuario.id_user}`);
            setAccion(null);
            reload();
        } catch (e) { setErr(e.message); } finally { setOcupado(false); }
    };

    return (
        <>
            <h1>Usuarios y roles</h1>

            <section className="card permisos">
                <h2>Roles y permisos</h2>
                <div className="field-row">
                    <div><span className="badge badge-azul">Usuario</span><p>Explora recetas, guarda favoritas, califica y comenta. Edita su propio perfil.</p></div>
                    <div><span className="badge badge-rojo">Administrador</span><p>Todo lo anterior, más: gestionar recetas, categorías, regiones, ingredientes, imágenes y usuarios. Puede moderar comentarios.</p></div>
                </div>
                <p className="muted">Los permisos se validan en el servidor en cada petición. Un administrador no puede cambiar su propio rol ni eliminar su cuenta, para que siempre quede al menos uno.</p>
            </section>

            <div className="field-row filtrosAdmin">
                <div className="field"><label htmlFor="uq">Buscar</label><input id="uq" type="search" placeholder="Nombre o correo…" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} /></div>
                <div className="field"><label htmlFor="ur">Rol</label>
                    <select id="ur" value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }}>
                        <option value="">Todos</option><option value="user">Usuarios</option><option value="admin">Administradores</option></select></div>
            </div>

            {loading && <Loading />}
            {error && <ErrorMessage error={error} onRetry={reload} />}
            {data && data.data.length === 0 && <Empty titulo="Sin usuarios">Ningún usuario coincide con el filtro.</Empty>}
            {data && data.data.length > 0 && (
                <div className="tablaWrap">
                    <table className="tabla">
                        <thead><tr><th>Usuario</th><th>Rol</th><th>Actividad</th><th>Registro</th><th>Acciones</th></tr></thead>
                        <tbody>
                            {data.data.map((u) => {
                                const soyYo = u.id_user === yo?.id_user;
                                return (
                                    <tr key={u.id_user}>
                                        <td><div className="celdaUsuario"><span className="avatar">{initials(u.username)}</span><div><strong>{u.username}</strong>{soyYo && <span className="badge"> tú</span>}<br /><small className="muted">{u.email}</small></div></div></td>
                                        <td>
                                            <select aria-label={`Rol de ${u.username}`} value={u.role} disabled={soyYo} title={soyYo ? "No puedes cambiar tu propio rol" : ""}
                                                    onChange={(e) => { setErr(""); setAccion({ tipo: "rol", usuario: u, rol: e.target.value }); }}>
                                                <option value="user">Usuario</option><option value="admin">Administrador</option></select>
                                        </td>
                                        <td><small>{u.recipes} recetas · {u.comments} comentarios · {u.ratings} calificaciones · {u.favorites} favoritas</small></td>
                                        <td>{formatDate(u.create_time)}</td>
                                        <td className="acciones"><button className="btn btn-danger btn-sm" disabled={soyYo} title={soyYo ? "No puedes eliminar tu propia cuenta" : ""} onClick={() => { setErr(""); setAccion({ tipo: "borrar", usuario: u }); }}>Eliminar</button></td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}
            {data && <Pagination page={data.pagination.page} pages={data.pagination.pages} onChange={setPage} />}

            {accion && (
                <ConfirmDialog peligro={accion.tipo === "borrar" || accion.rol === "admin"} ocupado={ocupado} error={err}
                    titulo={accion.tipo === "rol" ? "Cambiar rol" : "Eliminar usuario"}
                    textoConfirmar={accion.tipo === "rol" ? "Cambiar rol" : "Eliminar"}
                    mensaje={accion.tipo === "rol"
                        ? `¿Cambiar a “${accion.usuario.username}” a ${accion.rol === "admin" ? "ADMINISTRADOR (tendrá control total del panel)" : "usuario normal"}?`
                        : `¿Eliminar a “${accion.usuario.username}”? Se borrarán sus comentarios, favoritos y calificaciones. No se puede deshacer.`}
                    onConfirm={ejecutar} onCancel={() => setAccion(null)} />
            )}
        </>
    );
}
