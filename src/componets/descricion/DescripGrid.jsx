import React from "react";
import Descrip from "./Descrip.jsx";
import "./descrip.css";
import { imageUrl } from "../../lib/api.js";
import { formatMinutes, truncate } from "../../lib/format.js";

/** Convierte una receta de la API en las props de la tarjeta **/
export const recetaATarjeta = (r) => ({
    imagen: imageUrl(r.imagen),
    titulo: r.title,
    descripcion: truncate(r.intro, 130),
    enlace: `/Receta.html?id=${r.id_recipe}`,
    categoria: r.category_name,
    region: r.region_name,
    tiempo: formatMinutes(r.total_time_min),
    porciones: r.servings,
    promedio: r.promedio_puntos ?? 0,
    totalCalificaciones: r.total_calificaciones ?? 0,
});

/** Cuadrícula adaptable: items = recetas de la API **/
export default function DescripGrid({ items = [] }) {
    return (
        <section className="rejilla">
            {items.map((r) => (
                <Descrip key={r.id_recipe} {...recetaATarjeta(r)} />
            ))}
        </section>
    );
}
