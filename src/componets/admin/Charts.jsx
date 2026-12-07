import React from "react";

/** Barras horizontales con CSS puro **/
export function BarList({ items = [], vacio = "Sin datos todavía" }) {
    const max = Math.max(1, ...items.map((i) => i.value));
    if (!items.length) return <p className="muted">{vacio}</p>;
    return (
        <ul className="barList">
            {items.map((i) => (
                <li key={i.label}>
                    <span className="barEtiqueta">{i.label}</span>
                    <span className="barPista"><span className="barRelleno" style={{ width: `${(i.value / max) * 100}%`, minWidth: i.value > 0 ? 4 : 0 }} /></span>
                    <strong>{i.value}</strong>
                </li>
            ))}
        </ul>
    );
}

/** Línea de tendencia con SVG **/
export function Sparkline({ data = [] }) {
    const max = Math.max(1, ...data.map((d) => d.value));
    const w = 300, h = 70, pad = 6;
    const pts = data.map((d, i) => [pad + (i * (w - pad * 2)) / Math.max(1, data.length - 1), h - pad - (d.value / max) * (h - pad * 2)]);
    const total = data.reduce((s, d) => s + d.value, 0);
    return (
        <figure className="sparkline">
            <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={`Registros de los últimos 30 días: ${total}`}>
                <polyline points={pts.map((p) => p.join(",")).join(" ")} fill="none" stroke="var(--botones-secundario)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
                {pts.map(([x, y], i) => data[i].value > 0 && <circle key={i} cx={x} cy={y} r="3" fill="var(--boton)" />)}
            </svg>
            <figcaption className="muted">{total} {total === 1 ? "registro" : "registros"} en 30 días</figcaption>
        </figure>
    );
}
