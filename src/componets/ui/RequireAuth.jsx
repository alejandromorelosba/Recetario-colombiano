import React from "react";
import { useSession } from "../../lib/session.js";

/** Protege una página en el frontend (la seguridad real la valida siempre el backend) **/
export default function RequireAuth({ admin = false, children }) {
    const { isLoggedIn, isAdmin } = useSession();
    const next = encodeURIComponent(window.location.pathname + window.location.search + window.location.hash);

    if (!isLoggedIn) {
        return (
            <div className="container estado">
                <h2>Inicia sesión para continuar</h2>
                <p>Esta sección es solo para usuarios registrados.</p>
                <p>
                    <a className="btn" href={`/login.html?next=${next}`}>Iniciar sesión</a>{" "}
                    <a className="btn btn-sol" href="/Registrar.html">Crear cuenta</a>
                </p>
            </div>
        );
    }
    if (admin && !isAdmin) {
        return (
            <div className="container estado">
                <h2>Acceso restringido</h2>
                <p>Necesitas permisos de administrador para ver esta sección.</p>
                <a className="btn btn-line" href="/">Volver al inicio</a>
            </div>
        );
    }
    return children;
}
