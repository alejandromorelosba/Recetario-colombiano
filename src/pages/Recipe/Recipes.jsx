import react from 'react';
import "./Recipe.css";


export default function Recipe() {






return (
    <>
        <div className="recipe-container">
            <div className="recipe-content">
                <h1>La receta de hoy es:</h1>
                    <h2>Contenido de la receta...</h2>
            </div>
        </div>

        <div className="recipe-img">
            <img src=" "alt="Receta"/>    
        </div>

        <div className="recipe-intro">
            <h2>Introducción</h2>
        </div>

        <div className="recipe-history">
            <h2>Historia</h2>

        </div>

        <div className="recipe-ingredients">
            <h3>Ingredientes</h3>
            <ul>
                <li></li>
                <li></li>
                <li></li>
                <li></li>
                <li></li>
                <li></li>
                <li></li>
                <li></li>
                <li></li>
                <li></li>
            </ul>
        </div>

        <div className="recipe-steps">
            <h3>Pasos</h3>
                <ol>
                    <li></li>
                    <li></li>
                    <li></li>
                    <li></li>
                    <li></li>
                    <li></li>
                    <li></li>
                    <li></li>
                    <li></li>
                    <li></li>
                </ol>
        </div>

        <div className="recipe-side-dish">
            <h3>Acompañantes</h3>
            <ul>
                <li></li>
                <li></li>
                <li></li>
                <li></li>
                <li></li>
                <li></li>
                <li></li>
                <li></li>
                <li></li>
                <li></li>
            </ul>
        </div>

        <div className="recipe-tips">
            <h2> Datos curiosos</h2>
                <ol>
                    <li></li>
                    <li></li>
                    <li></li>
                    <li></li>
                </ol>
        </div>

        <div className="recipe-rating">
            <h2>Calificación</h2>
            
        </div>
    
    <footer>
        <p>© 2024 Recetario Colombiano. Todos los derechos reservados.</p>
    </footer>
    </>
);






}