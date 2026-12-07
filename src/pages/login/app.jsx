/** Inicio de sesión: conectado a POST /api/auth/login **/
import React, { useState } from "react";
import Layout from "../../componets/Layout/Layout.jsx";
import AuthCard from "../../componets/auth/AuthCard.jsx";
import PasswordField from "../../componets/auth/PasswordField.jsx";
import { login, safeNext } from "../../lib/auth.js";
import { useSession } from "../../lib/session.js";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Login() {
    const { isLoggedIn, user } = useSession();
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [mostrar, setMostrar] = useState(false);
    const [errores, setErrores] = useState({});
    const [errorGeneral, setErrorGeneral] = useState("");
    const [exito, setExito] = useState("");
    const [cargando, setCargando] = useState(false);

    const validar = () => {
        const e = {};
        if (!email.trim()) e.email = "El correo es obligatorio.";
        else if (!EMAIL_RE.test(email.trim())) e.email = "Ingresa un correo válido.";
        if (!password) e.password = "La contraseña es obligatoria.";
        setErrores(e);
        return Object.keys(e).length === 0;
    };

    const enviar = async (ev) => {
        ev.preventDefault();
        setErrorGeneral("");
        if (!validar()) return;
        setCargando(true);
        try {
            const u = await login(email.trim(), password);
            setExito(`¡Bienvenido, ${u.username}!`);
            const next = safeNext(new URLSearchParams(window.location.search).get("next"), u.role === "admin" ? "/Admin.html" : "/");
            setTimeout(() => (window.location.href = next), 700);
        } catch (err) {
            setErrorGeneral(err.message);
            setCargando(false);
        }
    };

    return (
        <Layout titulo="Iniciar sesión">
            <AuthCard
                titulo="Iniciar sesión" subtitulo="Ingresa para guardar y calificar tus recetas favoritas"
                error={errorGeneral} exito={exito}
                info={isLoggedIn && !exito && <div className="alert alert-info">Ya iniciaste sesión como <strong>{user.username}</strong>. <a href="/">Ir al inicio</a></div>}
                pie={<>¿No tienes cuenta? <a href="/Registrar.html">Regístrate aquí</a></>}
            >
                <form onSubmit={enviar} noValidate>
                    <div className="field">
                        <label htmlFor="email">Correo electrónico</label>
                        <input id="email" type="email" placeholder="correo@ejemplo.com" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
                        {errores.email && <span className="error-campo">{errores.email}</span>}
                    </div>
                    <PasswordField id="password" label="Contraseña" placeholder="Tu contraseña" value={password} onChange={setPassword}
                                   error={errores.password} autoComplete="current-password" mostrar={mostrar} onToggle={() => setMostrar(!mostrar)} />
                    <button type="submit" className="btn" disabled={cargando}>{cargando ? "Ingresando…" : "Ingresar"}</button>
                </form>
            </AuthCard>
        </Layout>
    );
}
