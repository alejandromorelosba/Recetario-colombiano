/** Registro de usuario: conectado a POST /api/auth/register (las mismas reglas que valida el backend) **/
import React, { useState } from "react";
import Layout from "../../componets/Layout/Layout.jsx";
import AuthCard from "../../componets/auth/AuthCard.jsx";
import PasswordField from "../../componets/auth/PasswordField.jsx";
import { register, safeNext } from "../../lib/auth.js";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USER_RE = /^[A-Za-z0-9_.-]+$/;

export default function Registro() {
    const [username, setUsername] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [confirmar, setConfirmar] = useState("");
    const [mostrar, setMostrar] = useState(false);
    const [errores, setErrores] = useState({});
    const [errorGeneral, setErrorGeneral] = useState("");
    const [exito, setExito] = useState("");
    const [cargando, setCargando] = useState(false);

    const validar = () => {
        const e = {};
        const u = username.trim();
        if (!u) e.username = "El nombre de usuario es obligatorio.";
        else if (u.length < 3) e.username = "Mínimo 3 caracteres.";
        else if (u.length > 45) e.username = "Máximo 45 caracteres.";
        else if (!USER_RE.test(u)) e.username = "Solo letras, números, punto, guion y guion bajo (sin espacios).";

        if (!email.trim()) e.email = "El correo es obligatorio.";
        else if (!EMAIL_RE.test(email.trim())) e.email = "Ingresa un correo válido.";

        if (!password) e.password = "La contraseña es obligatoria.";
        else if (password.length < 8) e.password = "Debe tener al menos 8 caracteres.";
        else if (password.length > 72) e.password = "Máximo 72 caracteres.";

        if (confirmar !== password) e.confirmar = "Las contraseñas no coinciden.";
        setErrores(e);
        return Object.keys(e).length === 0;
    };

    const enviar = async (ev) => {
        ev.preventDefault();
        setErrorGeneral("");
        if (!validar()) return;
        setCargando(true);
        try {
            const u = await register({ username: username.trim(), email: email.trim(), password });
            setExito(`¡Cuenta creada! Bienvenido, ${u.username}.`);
            const next = safeNext(new URLSearchParams(window.location.search).get("next"), "/");
            setTimeout(() => (window.location.href = next), 900);
        } catch (err) {
            setErrorGeneral(err.message);
            setCargando(false);
        }
    };

    return (
        <Layout titulo="Crear cuenta">
            <AuthCard
                titulo="Crear cuenta" subtitulo="Regístrate para guardar, calificar y comentar tus recetas favoritas"
                error={errorGeneral} exito={exito}
                pie={<>¿Ya tienes cuenta? <a href="/login.html">Inicia sesión aquí</a></>}
            >
                <form onSubmit={enviar} noValidate>
                    <div className="field">
                        <label htmlFor="username">Nombre de usuario</label>
                        <input id="username" type="text" placeholder="juan.alcachofa" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" />
                        {errores.username && <span className="error-campo">{errores.username}</span>}
                    </div>
                    <div className="field">
                        <label htmlFor="email">Correo electrónico</label>
                        <input id="email" type="email" placeholder="correo@ejemplo.com" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
                        {errores.email && <span className="error-campo">{errores.email}</span>}
                    </div>
                    <PasswordField id="password" label="Contraseña" placeholder="Mínimo 8 caracteres" value={password} onChange={setPassword}
                                   error={errores.password} autoComplete="new-password" mostrar={mostrar} onToggle={() => setMostrar(!mostrar)} />
                    <PasswordField id="confirmar" label="Confirmar contraseña" placeholder="Repite la contraseña" value={confirmar} onChange={setConfirmar}
                                   error={errores.confirmar} autoComplete="new-password" mostrar={mostrar} />
                    <button type="submit" className="btn" disabled={cargando}>{cargando ? "Creando cuenta…" : "Registrarme"}</button>
                </form>
            </AuthCard>
        </Layout>
    );
}
