import React from "react";

export default function Footer() {
    return (
        <footer className="pie">
            <div className="container pieFila">
                <p>© {new Date().getFullYear()} Recetario Colombiano. Todos los derechos reservados.</p>
                <p className="muted">Sabores de las seis regiones de Colombia.</p>
            </div>
        </footer>
    );
}
