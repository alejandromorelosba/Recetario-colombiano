/** Perfil del usuario: datos, actividad, edición y favoritas **/
import React, { useState } from "react";
import "./user.css";
import Layout from "../../componets/Layout/Layout.jsx";
import RequireAuth from "../../componets/ui/RequireAuth.jsx";
import DescripGrid from "../../componets/descricion/DescripGrid.jsx";
import { Loading, ErrorMessage, Empty, FormMessage } from "../../componets/ui/States.jsx";
import { api } from "../../lib/api.js";
import { logout } from "../../lib/auth.js";
import { updateUser, useSession } from "../../lib/session.js";
import { useAsync, useAction } from "../../lib/hooks.js";
import { formatDate, initials } from "../../lib/format.js";

function EditarNombre({ user, onSaved }) {
    const [username, setUsername] = useState(user.username);
    const { busy, msg, setMsg, run } = useAction();

    const guardar = (e) => {
        e.preventDefault();
        if (!/^[A-Za-z0-9_.-]{3,45}$/.test(username.trim())) return setMsg({ tipo: "error", texto: "3 a 45 caracteres: letras, números, punto, guion y guion bajo." });
        return run(async () => {
            const { user: u } = await api.put("/api/auth/me", { username: username.trim() });
            updateUser(u);
            onSaved?.();
        }, "Nombre de usuario actualizado.");
    };

    return (
        <form className="card" onSubmit={guardar} noValidate>
            <h3>Nombre de usuario</h3>
            <FormMessage msg={msg} />
            <div className="field">
                <label htmlFor="pNombre">Nombre visible</label>
                <input id="pNombre" value={username} onChange={(e) => setUsername(e.target.value)} />
            </div>
            <button className="btn" disabled={busy || username.trim() === user.username}>{busy ? "Guardando…" : "Guardar"}</button>
        </form>
    );
}

function CambiarClave() {
    const vacio = { actual: "", nueva: "", repetir: "" };
    const [f, setF] = useState(vacio);
    const { busy, msg, setMsg, run } = useAction();
    const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

    const guardar = (e) => {
        e.preventDefault();
        if (!f.actual) return setMsg({ tipo: "error", texto: "Escribe tu contraseña actual." });
        if (f.nueva.length < 8) return setMsg({ tipo: "error", texto: "La nueva contraseña debe tener al menos 8 caracteres." });
        if (f.nueva !== f.repetir) return setMsg({ tipo: "error", texto: "Las contraseñas nuevas no coinciden." });
        return run(async () => {
            await api.put("/api/auth/password", { current_password: f.actual, new_password: f.nueva });
            setF(vacio);
        }, "Contraseña actualizada.");
    };

    return (
        <form className="card" onSubmit={guardar} noValidate>
            <h3>Cambiar contraseña</h3>
            <FormMessage msg={msg} />
            <div className="field"><label htmlFor="cActual">Contraseña actual</label><input id="cActual" type="password" autoComplete="current-password" value={f.actual} onChange={set("actual")} /></div>
            <div className="field"><label htmlFor="cNueva">Nueva contraseña</label><input id="cNueva" type="password" autoComplete="new-password" value={f.nueva} onChange={set("nueva")} /></div>
            <div className="field"><label htmlFor="cRep">Repetir nueva contraseña</label><input id="cRep" type="password" autoComplete="new-password" value={f.repetir} onChange={set("repetir")} /></div>
            <button className="btn" disabled={busy}>{busy ? "Guardando…" : "Cambiar contraseña"}</button>
        </form>
    );
}

function Favoritas() {
    const { data, error, loading, reload } = useAsync(() => api.get("/api/favorites"), []);
    const [errQuitar, setErrQuitar] = useState("");

    const quitar = async (id) => {
        setErrQuitar("");
        try {
            await api.del(`/api/favorites/${id}`);
            reload();
        } catch (e) {
            setErrQuitar(e.message);
        }
    };

    return (
        <section id="favoritos" className="section">
            <div className="section-title"><h2>Mis recetas favoritas</h2></div>
            {loading && <Loading />}
            {error && <ErrorMessage error={error} onRetry={reload} />}
            {errQuitar && <div className="alert alert-error" role="alert">{errQuitar}</div>}
            {data && data.length === 0 && <Empty titulo="Todavía no tienes favoritas"><a href="/Recetas.html">Explora las recetas</a> y toca “Guardar en favoritas”.</Empty>}
            {data && data.length > 0 && (
                <div className="rejilla">
                    {data.map((r) => (
                        <div key={r.id_recipe} className="favItem">
                            <DescripGrid items={[{ ...r, id_recipe: r.id_recipe, title: r.title, category_name: r.category_name, region_name: r.region_name }]} />
                            <button className="btn btn-ghost btn-sm" onClick={() => quitar(r.id_recipe)}>Quitar de favoritas</button>
                        </div>
                    ))}
                </div>
            )}
        </section>
    );
}

function Perfil() {
    const { user } = useSession();
    const { data, error, loading, reload } = useAsync(() => api.get("/api/auth/me"), []);

    return (
        <div className="container perfil">
            <header className="perfilCabecera card">
                <span className="avatar avatarGrande">{initials(user.username)}</span>
                <div>
                    <h1>{user.username}</h1>
                    <p className="muted">{user.email}</p>
                    <span className={`badge ${user.role === "admin" ? "badge-rojo" : "badge-azul"}`}>{user.role === "admin" ? "Administrador" : "Usuario"}</span>
                    {user.create_time && <span className="muted"> · Miembro desde {formatDate(user.create_time)}</span>}
                </div>
                <div className="perfilAcciones">
                    {user.role === "admin" && <a className="btn btn-sol" href="/Admin.html">Panel administrativo</a>}
                    <button className="btn btn-ghost" onClick={logout}>Cerrar sesión</button>
                </div>
            </header>

            {loading && <Loading />}
            {error && <ErrorMessage error={error} onRetry={reload} />}
            {data && (
                <ul className="perfilStats">
                    <li><strong>{data.stats.favorites}</strong><span>Favoritas</span></li>
                    <li><strong>{data.stats.ratings}</strong><span>Calificaciones</span></li>
                    <li><strong>{data.stats.comments}</strong><span>Comentarios</span></li>
                </ul>
            )}

            <div className="perfilForms">
                <EditarNombre user={user} onSaved={reload} />
                <CambiarClave />
            </div>

            <Favoritas />
        </div>
    );
}

export default function App() {
    return (
        <Layout titulo="Mi perfil">
            <RequireAuth><Perfil /></RequireAuth>
        </Layout>
    );
}
