/** Barra de navegación reutilizable: enlaces, buscador y estado de la sesión **/
import React, { useEffect, useRef, useState } from "react";
import "./navBar.css";
import { useSession } from "../../lib/session.js";
import { logout } from "../../lib/auth.js";
import { initials } from "../../lib/format.js";

const LINKS = [
    { href: "/", texto: "Inicio" },
    { href: "/Recetas.html", texto: "Recetas" },
    { href: "/Aperitivos.html", texto: "Aperitivos" },
    { href: "/Postre.html", texto: "Postres" },
    { href: "/Departamentos.html", texto: "Departamentos" },
    { href: "/Contantos.html", texto: "Contactos" },
];

const esActivo = (href) => {
    const ruta = window.location.pathname;
    return href === "/" ? ruta === "/" || ruta === "/index.html" : ruta.toLowerCase() === href.toLowerCase();
};

export default function NavBar() {
    const { user, isLoggedIn, isAdmin } = useSession();
    const [abierto, setAbierto] = useState(false);
    const [menuUsuario, setMenuUsuario] = useState(false);
    const [q, setQ] = useState(() => new URLSearchParams(window.location.search).get("q") || "");
    const cajaUsuario = useRef(null);

    // Cierra el menú del usuario al hacer clic fuera o con Escape
    useEffect(() => {
        const fuera = (e) => cajaUsuario.current && !cajaUsuario.current.contains(e.target) && setMenuUsuario(false);
        const esc = (e) => e.key === "Escape" && (setMenuUsuario(false), setAbierto(false));
        document.addEventListener("mousedown", fuera);
        document.addEventListener("keydown", esc);
        return () => {
            document.removeEventListener("mousedown", fuera);
            document.removeEventListener("keydown", esc);
        };
    }, []);

    const buscar = (e) => {
        e.preventDefault();
        const t = q.trim();
        window.location.href = `/Recetas.html${t ? `?q=${encodeURIComponent(t)}` : ""}`;
    };

    return (
        <header className="navBar">
            <div className="navFila container">
                <a className="navLogo" href="/">
                    <span className="navBandera" aria-hidden="true" />
                    Recetario <strong>Colombiano</strong>
                </a>

                <form className="searchForm" role="search" onSubmit={buscar}>
                    <input
                        type="search"
                        name="q"
                        value={q}
                        onChange={(e) => setQ(e.target.value)}
                        placeholder="Buscar receta…"
                        aria-label="Buscar receta"
                    />
                    <button type="submit">Buscar</button>
                </form>

                <button
                    className="navBurger"
                    aria-label="Abrir menú"
                    aria-expanded={abierto}
                    aria-controls="navMenu"
                    onClick={() => setAbierto(!abierto)}
                >
                    <span /><span /><span />
                </button>
            </div>

            <nav id="navMenu" className={`navMenu ${abierto ? "abierto" : ""}`} aria-label="Principal">
                <div className="container navMenuFila">
                    <ul className="navLinks">
                        {LINKS.map((l) => (
                            <li key={l.href}>
                                <a href={l.href} aria-current={esActivo(l.href) ? "page" : undefined}>{l.texto}</a>
                            </li>
                        ))}
                    </ul>

                    <ul className="navAuth">
                        {isLoggedIn ? (
                            <li className="navUsuario" ref={cajaUsuario}>
                                <button
                                    className="navAvatar"
                                    aria-haspopup="menu"
                                    aria-expanded={menuUsuario}
                                    onClick={() => setMenuUsuario(!menuUsuario)}
                                >
                                    <span className="avatar">{initials(user.username)}</span>
                                    <span className="navNombre">{user.username}</span>
                                </button>
                                {menuUsuario && (
                                    <div className="navDesplegable" role="menu">
                                        <a role="menuitem" href="/User.html">Mi perfil</a>
                                        <a role="menuitem" href="/User.html#favoritos">Mis favoritas</a>
                                        {isAdmin && <a role="menuitem" href="/Admin.html">Panel administrativo</a>}
                                        <button role="menuitem" onClick={logout}>Cerrar sesión</button>
                                    </div>
                                )}
                            </li>
                        ) : (
                            <>
                                <li><a href="/login.html" className="btnLogin">Iniciar sesión</a></li>
                                <li><a href="/Registrar.html" className="btnRegistro">Registrarse</a></li>
                            </>
                        )}
                    </ul>
                </div>
            </nav>
        </header>
    );
}
