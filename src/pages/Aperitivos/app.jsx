import React from "react";
import Layout from "../../componets/Layout/Layout.jsx";
import Catalog from "../../componets/catalog/Catalog.jsx";

export default function App() {
    return (
        <Layout>
            <Catalog titulo="Aperitivos" descripcion="Pasabocas y entradas colombianas para compartir en la mesa." presetCategory="Aperitivos" />
        </Layout>
    );
}
