import React from "react";
import Layout from "../../componets/Layout/Layout.jsx";
import Catalog from "../../componets/catalog/Catalog.jsx";

export default function App() {
    return (
        <Layout>
            <Catalog titulo="Todas las recetas" descripcion="Explora la cocina tradicional colombiana: busca por nombre, categoría o región." />
        </Layout>
    );
}
