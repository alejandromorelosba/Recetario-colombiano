import React, { useState } from "react";

/** Estrellas de solo lectura (valor decimal) o interactivas (onChange) **/
export default function StarRating({ value = 0, total, onChange, disabled = false, label = "Calificación" }) {
    const [hover, setHover] = useState(0);
    const shown = hover || Math.round(value);

    return (
        <span className="estrellas" role={onChange ? "radiogroup" : "img"} aria-label={`${label}: ${value || 0} de 5`}>
            {[1, 2, 3, 4, 5].map((n) =>
                onChange ? (
                    <button
                        key={n}
                        type="button"
                        role="radio"
                        aria-checked={Math.round(value) === n}
                        aria-label={`${n} ${n === 1 ? "estrella" : "estrellas"}`}
                        className={`estrella ${n <= shown ? "llena" : ""}`}
                        disabled={disabled}
                        onMouseEnter={() => setHover(n)}
                        onMouseLeave={() => setHover(0)}
                        onClick={() => onChange(n)}
                    >★</button>
                ) : (
                    <span key={n} className={`estrella ${n <= shown ? "llena" : ""}`} aria-hidden="true">★</span>
                )
            )}
            {total !== undefined && (
                <span className="estrellas-valor">
                    {total > 0 ? `${Number(value).toFixed(1)} (${total})` : "Sin calificaciones"}
                </span>
            )}
        </span>
    );
}
