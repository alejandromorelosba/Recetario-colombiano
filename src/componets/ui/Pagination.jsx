import React from "react";

export default function Pagination({ page, pages, onChange }) {
    if (!pages || pages <= 1) return null;
    return (
        <nav className="paginacion" aria-label="Paginación">
            <button className="btn btn-ghost btn-sm" disabled={page <= 1} onClick={() => onChange(page - 1)}>← Anterior</button>
            <span className="muted">Página {page} de {pages}</span>
            <button className="btn btn-ghost btn-sm" disabled={page >= pages} onClick={() => onChange(page + 1)}>Siguiente →</button>
        </nav>
    );
}
