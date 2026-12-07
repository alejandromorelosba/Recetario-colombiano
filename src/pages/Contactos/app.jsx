import React from "react";
import Layout from "../../componets/Layout/Layout.jsx";
import { CONTACT_EMAIL } from "../../lib/config.js";
import { useSession } from "../../lib/session.js";

export default function App() {
    const { isLoggedIn } = useSession();
    return (
        <Layout titulo="Contactos">
            <div className="container section contacto">
                <div className="section-title"><h1>Contactos</h1></div>
                <div className="card">
                    <h2>¿Tienes algo que contarnos?</h2>
                    <p>
                        El Recetario Colombiano se construye con la comunidad. Si probaste una receta, déjale un comentario y
                        una calificación; si encontraste un error o quieres proponer una receta, escríbenos.
                    </p>
                    {CONTACT_EMAIL ? (
                        <p><a className="btn" href={`mailto:${CONTACT_EMAIL}?subject=Recetario%20Colombiano`}>Escribir a {CONTACT_EMAIL}</a></p>
                    ) : (
                        <p className="muted">El correo de contacto aún no está configurado (variable CONTACT_EMAIL).</p>
                    )}
                    <p>
                        <a className="btn btn-line" href="/Recetas.html">Ver las recetas</a>{" "}
                        {!isLoggedIn && <a className="btn btn-sol" href="/Registrar.html">Crear una cuenta</a>}
                    </p>
                </div>
            </div>
        </Layout>
    );
}
