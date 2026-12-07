import React, { useEffect, useRef } from "react";

/** Diálogo accesible: Esc y clic fuera lo cierran, el foco entra al abrirlo **/
export default function Modal({ titulo, onClose, children, ancho = 560 }) {
    const ref = useRef(null);
    useEffect(() => {
        const previo = document.activeElement;
        ref.current?.focus();
        const esc = (e) => e.key === "Escape" && onClose();
        document.addEventListener("keydown", esc);
        document.body.style.overflow = "hidden";
        return () => {
            document.removeEventListener("keydown", esc);
            document.body.style.overflow = "";
            previo?.focus?.();
        };
    }, [onClose]);

    return (
        <div className="modalFondo" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
            <div className="modal" role="dialog" aria-modal="true" aria-label={titulo} tabIndex={-1} ref={ref} style={{ maxWidth: ancho }}>
                <div className="modalCabeza">
                    <h3>{titulo}</h3>
                    <button className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Cerrar">✕</button>
                </div>
                <div className="modalCuerpo">{children}</div>
            </div>
        </div>
    );
}

export function ConfirmDialog({ titulo, mensaje, textoConfirmar = "Confirmar", peligro = false, ocupado = false, error, onConfirm, onCancel }) {
    return (
        <Modal titulo={titulo} onClose={onCancel} ancho={440}>
            <p>{mensaje}</p>
            {error && <div className="alert alert-error" role="alert">{error}</div>}
            <div className="modalPie">
                <button className="btn btn-ghost" onClick={onCancel} disabled={ocupado}>Cancelar</button>
                <button className={`btn ${peligro ? "btn-danger" : ""}`} onClick={onConfirm} disabled={ocupado}>
                    {ocupado ? "Procesando…" : textoConfirmar}
                </button>
            </div>
        </Modal>
    );
}
