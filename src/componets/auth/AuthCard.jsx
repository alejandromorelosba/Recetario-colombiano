import React from "react";
import "./auth.css";

/** Tarjeta común de Iniciar sesión / Crear cuenta: título, mensajes y pie con enlace alterno **/
export default function AuthCard({ titulo, subtitulo, error, exito, info, pie, children }) {
    return (
        <div className="auth-page">
            <div className="auth-card">
                <h2>{titulo}</h2>
                <p className="subtitulo">{subtitulo}</p>
                {info}
                {error && <div className="alert alert-error" role="alert">{error}</div>}
                {exito && <div className="alert alert-ok" role="status">{exito}</div>}
                {children}
                <p className="alt">{pie}</p>
            </div>
        </div>
    );
}
