import React from "react";
import "./descrip.css";
import StarRating from "../ui/StarRating.jsx";

/** Tarjeta reutilizable de receta: imagen arriba, datos abajo **/
export default function Descrip({
    imagen, titulo, descripcion, enlace, textoBoton = "Ver receta",
    categoria, region, tiempo, porciones, promedio, totalCalificaciones,
}) {
    return (
        <article className="descrip">
            <a href={enlace} className="descripMiniatura" tabIndex={-1} aria-hidden="true">
                {imagen ? (
                    <img src={imagen} alt="" className="descripImg" loading="lazy" />
                ) : (
                    <span className="descripSinImg">{titulo?.[0]}</span>
                )}
                {categoria && <span className="badge descripCat">{categoria}</span>}
            </a>

            <div className="descripInfo">
                <h3 className="descripTitulo"><a href={enlace}>{titulo}</a></h3>

                {(promedio !== undefined || tiempo || porciones || region) && (
                    <div className="descripMeta">
                        {promedio !== undefined && <StarRating value={promedio || 0} total={totalCalificaciones || 0} />}
                        <ul className="descripDatos">
                            {region && <li>{region}</li>}
                            {tiempo && <li>⏱ {tiempo}</li>}
                            {porciones && <li>🍽 {porciones} porciones</li>}
                        </ul>
                    </div>
                )}

                {descripcion && <p className="descripTexto">{descripcion}</p>}
                <a href={enlace} className="btn btn-line btn-sm btnReceta">{textoBoton}</a>
            </div>
        </article>
    );
}
