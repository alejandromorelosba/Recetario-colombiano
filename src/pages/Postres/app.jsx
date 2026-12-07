import React from "react";
import Layout from "../../componets/Layout/Layout.jsx";
import Catalog from "../../componets/catalog/Catalog.jsx";

export default function App() {
    return (
        <Layout>
            <Catalog titulo="Postres" descripcion="Dulces tradicionales de todas las regiones del país." presetCategory="Postre" />
        </Layout>
    );
}
