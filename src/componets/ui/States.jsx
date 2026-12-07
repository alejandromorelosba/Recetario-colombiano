import React from "react";

export function Loading({ texto = "Cargando…" }) {
    return (
        <div className="estado" role="status" aria-live="polite">
            <div className="spinner" />
            <p>{texto}</p>
        </div>
    );
}

export function ErrorMessage({ error, onRetry }) {
    return (
        <div className="estado" role="alert">
            <h3>Algo salió mal</h3>
            <p>{error?.message || "No se pudo cargar la información."}</p>
            {onRetry && <button className="btn btn-line" onClick={onRetry}>Reintentar</button>}
        </div>
    );
}

export function Empty({ titulo = "Sin resultados", children }) {
    return (
        <div className="estado">
            <h3>{titulo}</h3>
            {children && <p>{children}</p>}
        </div>
    );
}

/** Mensaje de resultado de un formulario: { tipo: "ok" | "error", texto } **/
export function FormMessage({ msg }) {
    if (!msg) return null;
    return <div className={`alert alert-${msg.tipo === "ok" ? "ok" : "error"}`} role="alert">{msg.texto}</div>;
}
