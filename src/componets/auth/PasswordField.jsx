import React from "react";

/** Campo de contraseña con botón "Mostrar/Ocultar" opcional (si se pasa onToggle) **/
export default function PasswordField({ id, label, value, onChange, error, placeholder, autoComplete, mostrar = false, onToggle }) {
    return (
        <div className={`field ${onToggle ? "campo-password" : ""}`}>
            <label htmlFor={id}>{label}</label>
            <input id={id} type={mostrar ? "text" : "password"} placeholder={placeholder} value={value}
                   onChange={(e) => onChange(e.target.value)} autoComplete={autoComplete} />
            {onToggle && <button type="button" className="toggle-password" onClick={onToggle}>{mostrar ? "Ocultar" : "Mostrar"}</button>}
            {error && <span className="error-campo">{error}</span>}
        </div>
    );
}
