/** Barra de navegacion reutilizable **/
import React from "react";
import "./navBar.css";

export default function NavBar() {
    return (
        // Fila superior: logo + buscador + sesion | Fila inferior: enlaces
        <nav className="navBar">

            <h1 className="navLogo">
                <a href="../../index.html">Recetario Colombiano</a>
            </h1>

            <form className="searchForm" action="/search" method="get">
                <input type="text" name="q" placeholder="Buscar receta..." />
                <button type="submit">Buscar</button>
            </form>

            <ul className="navAuth">
                <li><a href="../../login.html" className="btnLogin">Iniciar sesión</a></li>
                <li><a href="../../Registrar.html" className="btnRegistro">Registrarse</a></li>
            </ul>

            <ul className="navLinks">
                <li><a href="../../index.html">Receta</a></li>
                <li><a href="../../Aperitivos.html">Aperitivos</a></li>
                <li><a href="../../Postre.html">Postres</a></li>
                <li><a href="../../Departamentos.html">Departamentos</a></li>
                <li><a href="../../Contantos.html">Contactos</a></li>
            </ul>

        </nav>
    );
}