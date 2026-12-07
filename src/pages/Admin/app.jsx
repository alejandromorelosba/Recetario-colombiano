/** Panel administrativo: acceso solo para rol admin (el backend lo vuelve a validar en cada petición) **/
import React, { useEffect, useState } from "react";
import "./admin.css";
import Layout from "../../componets/Layout/Layout.jsx";
import RequireAuth from "../../componets/ui/RequireAuth.jsx";
import Dashboard from "./Dashboard.jsx";
import Recipes from "./Recipes.jsx";
import RecipeForm from "./RecipeForm.jsx";
import Catalogs from "./Catalogs.jsx";
import Users from "./Users.jsx";
import Images from "./Images.jsx";

const MENU = [
    { ruta: "", texto: "Resumen" }, { ruta: "recetas", texto: "Recetas" }, { ruta: "categorias", texto: "Categorías" },
    { ruta: "regiones", texto: "Regiones" }, { ruta: "ingredientes", texto: "Ingredientes" },
    { ruta: "imagenes", texto: "Imágenes" }, { ruta: "usuarios", texto: "Usuarios y roles" },
];

const leerRuta = () => window.location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);

function Panel() {
    const [ruta, setRuta] = useState(leerRuta);
    useEffect(() => {
        const cambio = () => { setRuta(leerRuta()); window.scrollTo({ top: 0 }); };
        window.addEventListener("hashchange", cambio);
        return () => window.removeEventListener("hashchange", cambio);
    }, []);

    const [seccion, sub] = ruta;
    let contenido;
    if (!seccion) contenido = <Dashboard />;
    else if (seccion === "recetas") contenido = sub ? <RecipeForm key={sub} id={sub} /> : <Recipes />;
    else if (["categorias", "regiones", "ingredientes"].includes(seccion)) contenido = <Catalogs key={seccion} tipo={seccion} />;
    else if (seccion === "usuarios") contenido = <Users />;
    else if (seccion === "imagenes") contenido = <Images />;
    else contenido = <div className="estado"><h2>Sección no encontrada</h2><a className="btn btn-line" href="#/">Volver al resumen</a></div>;

    return (
        <div className="container adminShell">
            <aside className="adminMenu" aria-label="Administración">
                <h2>Administración</h2>
                <nav>
                    {MENU.map((m) => (
                        <a key={m.ruta} href={`#/${m.ruta}`} aria-current={(seccion || "") === m.ruta ? "page" : undefined}>{m.texto}</a>
                    ))}
                </nav>
            </aside>
            <section className="adminContenido">{contenido}</section>
        </div>
    );
}

export default function App() {
    return (
        <Layout titulo="Panel administrativo">
            <RequireAuth admin><Panel /></RequireAuth>
        </Layout>
    );
}
