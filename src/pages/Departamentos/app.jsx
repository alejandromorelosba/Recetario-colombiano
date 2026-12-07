import React from "react";
import Layout from "../../componets/Layout/Layout.jsx";
import Catalog from "../../componets/catalog/Catalog.jsx";

export default function App() {
    return (
        <Layout>
            <Catalog titulo="Departamentos y regiones" regionTiles
                     descripcion="Cada región de Colombia tiene sus propios sabores. Elige una para ver sus recetas." />
        </Layout>
    );
}
