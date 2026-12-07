/** Estructura común de todas las páginas: barra, contenido y pie **/
import React, { useEffect } from "react";
import "../../styles/theme.css";
import "./layout.css";
import NavBar from "../NavBar/NavBar.jsx";
import Footer from "../Footer/Footer.jsx";
import { refreshSession } from "../../lib/auth.js";

export default function Layout({ children, titulo }) {
    useEffect(() => {
        if (titulo) document.title = `${titulo} · Recetario Colombiano`;
        refreshSession(); // confirma el token y el rol con el servidor
    }, [titulo]);

    return (
        <>
            <a className="skip-link" href="#contenido">Saltar al contenido</a>
            <NavBar />
            <main id="contenido" className="page-main">{children}</main>
            <Footer />
        </>
    );
}
