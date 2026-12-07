export function formatMinutes(min) {
    if (!min) return "";
    const h = Math.floor(min / 60);
    const m = min % 60;
    if (!h) return `${m} min`;
    return m ? `${h} h ${m} min` : `${h} h`;
}

export function formatDate(iso) {
    if (!iso) return "";
    return new Date(iso).toLocaleDateString("es-CO", { year: "numeric", month: "short", day: "numeric" });
}

export function formatQuantity(q, unit) {
    if (q === null || q === undefined) return "";
    const n = Number.isInteger(q) ? String(q) : String(q).replace(/\.?0+$/, "");
    return unit ? `${n} ${unit}` : n;
}

// Los textos largos se guardan con "\n\n" entre párrafos y "\n" entre elementos de lista
export const paragraphs = (text) => (text ? text.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean) : []);
export const lines = (text) => (text ? text.split("\n").map((l) => l.trim()).filter(Boolean) : []);
export const commaList = (text) => (text ? text.split(",").map((l) => l.trim()).filter(Boolean) : []);

export function truncate(text, max = 140) {
    if (!text) return "";
    const clean = text.replace(/\s+/g, " ").trim();
    return clean.length > max ? `${clean.slice(0, max).replace(/\s+\S*$/, "")}…` : clean;
}

// "Postres" y "Postre", "Aperitivos" y "aperitivos": comparación tolerante
const norm = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim().replace(/s$/, "");
export const sameName = (a, b) => norm(a) === norm(b);

export const initials = (name = "") => name.slice(0, 2).toUpperCase();
