/** Crear / editar receta con ingredientes, pasos e imagen (POST/PUT /api/recipes) **/
import React, { useEffect, useState } from "react";
import { api } from "../../lib/api.js";
import { useAsync } from "../../lib/hooks.js";
import { Loading, ErrorMessage } from "../../componets/ui/States.jsx";
import ImagePicker from "../../componets/admin/ImagePicker.jsx";

const VACIA = {
    title: "", id_category: "", id_region: "", servings: "", imagen: "", intro: "", history: "", side_dish: "", curiosities: "",
    ingredients: [{ ingredient_name: "", quantity: "", unit: "", note: "" }],
    steps: [{ cooking_description: "", cooking_time_min: "" }],
};

const aFormulario = (r) => ({
    title: r.title, id_category: String(r.id_category), id_region: String(r.id_region), servings: r.servings ?? "",
    imagen: r.imagen || "", intro: r.intro || "", history: r.history || "", side_dish: r.side_dish || "", curiosities: r.curiosities || "",
    ingredients: r.ingredients.map((i) => ({ ingredient_name: i.ingredient_name, quantity: i.quantity ?? "", unit: i.unit || "", note: i.note || "" })),
    steps: r.steps.map((s) => ({ cooking_description: s.cooking_description, cooking_time_min: s.cooking_time_min ?? "" })),
});

const texto = (v) => (v.trim() === "" ? null : v.trim());
const numero = (v) => (v === "" || v === null ? null : Number(v));

export default function RecipeForm({ id }) {
    const nueva = id === "nueva";
    const cats = useAsync(() => api.get("/api/categories"), []);
    const regs = useAsync(() => api.get("/api/regions"), []);
    const ings = useAsync(() => api.get("/api/ingredients"), []);
    const rec = useAsync(() => (nueva ? Promise.resolve(null) : api.get(`/api/recipes/${id}`)), [id]);

    const [f, setF] = useState(VACIA);
    const [errores, setErrores] = useState({});
    const [errorGeneral, setErrorGeneral] = useState("");
    const [guardando, setGuardando] = useState(false);

    useEffect(() => { if (rec.data) setF(aFormulario(rec.data)); else if (nueva) setF(VACIA); }, [rec.data, nueva]);

    const limpiar = (k) => errores[k] && setErrores({ ...errores, [k]: undefined });
    const set = (k) => (e) => { setF({ ...f, [k]: e.target.value }); limpiar(k); };
    const setItem = (lista, i, k, v) => { setF({ ...f, [lista]: f[lista].map((x, j) => (j === i ? { ...x, [k]: v } : x)) }); limpiar(lista); };
    const quitar = (lista, i) => { setF({ ...f, [lista]: f[lista].filter((_, j) => j !== i) }); limpiar(lista); };
    const mover = (lista, i, d) => {
        const a = [...f[lista]]; const j = i + d;
        if (j < 0 || j >= a.length) return;
        [a[i], a[j]] = [a[j], a[i]];
        setF({ ...f, [lista]: a });
    };

    const validar = () => {
        const e = {};
        if (!f.title.trim()) e.title = "El título es obligatorio.";
        if (!f.id_category) e.id_category = "Elige una categoría.";
        if (!f.id_region) e.id_region = "Elige una región.";
        if (f.servings !== "" && (!Number.isInteger(Number(f.servings)) || Number(f.servings) < 1)) e.servings = "Debe ser un entero mayor a 0.";
        const nombres = f.ingredients.map((i) => i.ingredient_name.trim().toLowerCase()).filter(Boolean);
        if (new Set(nombres).size !== nombres.length) e.ingredients = "Hay ingredientes repetidos.";
        if (f.ingredients.some((i) => i.quantity !== "" && !(Number(i.quantity) > 0))) e.ingredients = "Las cantidades deben ser números mayores a 0.";
        if (f.steps.some((s) => s.cooking_time_min !== "" && (!Number.isInteger(Number(s.cooking_time_min)) || Number(s.cooking_time_min) < 0))) e.steps = "El tiempo debe ser un entero de minutos (0 o más).";
        setErrores(e);
        return Object.keys(e).length === 0;
    };

    const guardar = async (ev) => {
        ev.preventDefault();
        setErrorGeneral("");
        if (!validar()) return window.scrollTo({ top: 0, behavior: "smooth" });

        const payload = {
            title: f.title.trim(), id_category: Number(f.id_category), id_region: Number(f.id_region),
            servings: numero(f.servings), imagen: texto(f.imagen), intro: texto(f.intro), history: texto(f.history),
            side_dish: texto(f.side_dish), curiosities: texto(f.curiosities),
            ingredients: f.ingredients.filter((i) => i.ingredient_name.trim()).map((i) => ({
                ingredient_name: i.ingredient_name.trim(), quantity: numero(i.quantity), unit: texto(i.unit), note: texto(i.note),
            })),
            steps: f.steps.filter((s) => s.cooking_description.trim()).map((s, n) => ({
                step_order: n + 1, cooking_description: s.cooking_description.trim(), cooking_time_min: numero(s.cooking_time_min),
            })),
        };

        setGuardando(true);
        try {
            if (nueva) await api.post("/api/recipes", payload); else await api.put(`/api/recipes/${id}`, payload);
            window.location.hash = "#/recetas";
        } catch (e) {
            setErrorGeneral(e.message);
            window.scrollTo({ top: 0, behavior: "smooth" });
            setGuardando(false);
        }
    };

    if (cats.loading || regs.loading || rec.loading) return <Loading />;
    const fallo = cats.error || regs.error || rec.error;
    if (fallo) return <ErrorMessage error={rec.error?.status === 404 ? new Error("La receta no existe.") : fallo} />;

    return (
        <form onSubmit={guardar} noValidate className="recetaForm">
            <div className="adminTitulo">
                <h1>{nueva ? "Nueva receta" : "Editar receta"}</h1>
                <a className="btn btn-ghost" href="#/recetas">← Volver</a>
            </div>
            {errorGeneral && <div className="alert alert-error" role="alert">{errorGeneral}</div>}

            <section className="card">
                <h2>Datos generales</h2>
                <div className="field"><label htmlFor="rTitulo">Título *</label><input id="rTitulo" value={f.title} maxLength={120} onChange={set("title")} />{errores.title && <span className="error-campo">{errores.title}</span>}</div>
                <div className="field-row">
                    <div className="field"><label htmlFor="rCat">Categoría *</label>
                        <select id="rCat" value={f.id_category} onChange={set("id_category")}><option value="">Selecciona…</option>{cats.data.map((c) => <option key={c.id_category} value={c.id_category}>{c.category_name}</option>)}</select>
                        {errores.id_category && <span className="error-campo">{errores.id_category}</span>}</div>
                    <div className="field"><label htmlFor="rReg">Región *</label>
                        <select id="rReg" value={f.id_region} onChange={set("id_region")}><option value="">Selecciona…</option>{regs.data.map((r) => <option key={r.id_region} value={r.id_region}>{r.region_name}</option>)}</select>
                        {errores.id_region && <span className="error-campo">{errores.id_region}</span>}</div>
                    <div className="field"><label htmlFor="rPorc">Porciones</label><input id="rPorc" type="number" min="1" value={f.servings} onChange={set("servings")} />{errores.servings && <span className="error-campo">{errores.servings}</span>}</div>
                </div>
                <div className="field"><label>Imagen</label><ImagePicker value={f.imagen} onChange={(v) => setF({ ...f, imagen: v })} /></div>
            </section>

            <section className="card">
                <h2>Textos</h2>
                <div className="field"><label htmlFor="rIntro">Introducción</label><textarea id="rIntro" value={f.intro} onChange={set("intro")} /><span className="hint">Separa los párrafos con una línea en blanco.</span></div>
                <div className="field"><label htmlFor="rHist">Historia</label><textarea id="rHist" value={f.history} onChange={set("history")} /></div>
                <div className="field"><label htmlFor="rSide">Acompañantes</label><input id="rSide" value={f.side_dish} maxLength={255} onChange={set("side_dish")} /><span className="hint">Separados por comas: papa a la francesa, ensalada, aguacate.</span></div>
                <div className="field"><label htmlFor="rCur">Datos curiosos</label><textarea id="rCur" value={f.curiosities} onChange={set("curiosities")} /><span className="hint">Uno por línea.</span></div>
            </section>

            <section className="card">
                <h2>Ingredientes</h2>
                {errores.ingredients && <div className="alert alert-error">{errores.ingredients}</div>}
                <datalist id="listaIngredientes">{ings.data?.map((i) => <option key={i.id_ingredient} value={i.ingredient_name} />)}</datalist>
                {f.ingredients.map((it, i) => (
                    <div className="filaEditor ingFila" key={i}>
                        <input aria-label="Ingrediente" list="listaIngredientes" placeholder="Ingrediente" value={it.ingredient_name} maxLength={80} onChange={(e) => setItem("ingredients", i, "ingredient_name", e.target.value)} />
                        <input aria-label="Cantidad" type="number" step="any" min="0" placeholder="Cant." value={it.quantity} onChange={(e) => setItem("ingredients", i, "quantity", e.target.value)} />
                        <input aria-label="Unidad" placeholder="Unidad (g, taza…)" value={it.unit} maxLength={30} onChange={(e) => setItem("ingredients", i, "unit", e.target.value)} />
                        <input aria-label="Nota" placeholder="Nota (picado, al gusto…)" value={it.note} maxLength={255} onChange={(e) => setItem("ingredients", i, "note", e.target.value)} />
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => quitar("ingredients", i)} aria-label="Quitar ingrediente">✕</button>
                    </div>
                ))}
                <button type="button" className="btn btn-line btn-sm" onClick={() => setF({ ...f, ingredients: [...f.ingredients, { ingredient_name: "", quantity: "", unit: "", note: "" }] })}>+ Agregar ingrediente</button>
            </section>

            <section className="card">
                <h2>Preparación</h2>
                {errores.steps && <div className="alert alert-error">{errores.steps}</div>}
                {f.steps.map((s, i) => (
                    <div className="filaEditor pasoFila" key={i}>
                        <span className="pasoNum">{i + 1}</span>
                        <textarea aria-label={`Paso ${i + 1}`} placeholder="Describe el paso" value={s.cooking_description} onChange={(e) => setItem("steps", i, "cooking_description", e.target.value)} />
                        <input aria-label="Minutos" type="number" min="0" placeholder="Min." value={s.cooking_time_min} onChange={(e) => setItem("steps", i, "cooking_time_min", e.target.value)} />
                        <div className="pasoBotones">
                            <button type="button" className="btn btn-ghost btn-sm" disabled={i === 0} onClick={() => mover("steps", i, -1)} aria-label="Subir paso">↑</button>
                            <button type="button" className="btn btn-ghost btn-sm" disabled={i === f.steps.length - 1} onClick={() => mover("steps", i, 1)} aria-label="Bajar paso">↓</button>
                            <button type="button" className="btn btn-ghost btn-sm" onClick={() => quitar("steps", i)} aria-label="Quitar paso">✕</button>
                        </div>
                    </div>
                ))}
                <button type="button" className="btn btn-line btn-sm" onClick={() => setF({ ...f, steps: [...f.steps, { cooking_description: "", cooking_time_min: "" }] })}>+ Agregar paso</button>
            </section>

            <div className="barraGuardar">
                <a className="btn btn-ghost" href="#/recetas">Cancelar</a>
                <button className="btn" disabled={guardando}>{guardando ? "Guardando…" : nueva ? "Crear receta" : "Guardar cambios"}</button>
            </div>
        </form>
    );
}
