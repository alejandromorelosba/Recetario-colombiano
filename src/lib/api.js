// Cliente único de la API. Toda petición del frontend pasa por aquí: agrega el token,
// convierte los errores del servidor en mensajes legibles y cierra la sesión si expiró.
import { API_URL } from "./config.js";
import { getToken, clearSession } from "./session.js";

export class ApiError extends Error {
    constructor(message, status = 0, details = null) {
        super(message);
        this.name = "ApiError";
        this.status = status;
        this.details = details; // [{campo, mensaje}] cuando la validación falla
    }
}

function messageFrom(data, status) {
    if (data?.details?.length) {
        return data.details.map((d) => (d.campo ? `${d.campo}: ${d.mensaje}` : d.mensaje)).join(". ");
    }
    if (data?.error) return data.error;
    if (status === 413) return "El archivo es demasiado grande.";
    if (status >= 500) return "El servidor tuvo un problema. Inténtalo de nuevo en un momento.";
    return "No se pudo completar la operación.";
}

async function request(method, path, { body, auth = true, headers = {}, rawBody } = {}) {
    const token = auth ? getToken() : null;
    let res;
    try {
        res = await fetch(`${API_URL}${path}`, {
            method,
            headers: {
                ...(body !== undefined && { "Content-Type": "application/json" }),
                ...(token && { Authorization: `Bearer ${token}` }),
                ...headers,
            },
            body: rawBody ?? (body !== undefined ? JSON.stringify(body) : undefined),
        });
    } catch {
        throw new ApiError("No se pudo conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.");
    }

    if (res.status === 204) return null;
    let data = null;
    try {
        data = await res.json();
    } catch {
        /* respuesta sin JSON */
    }

    if (!res.ok) {
        // Token vencido o usuario eliminado: se limpia la sesión para no quedar "a medias"
        if (res.status === 401 && token) clearSession();
        throw new ApiError(messageFrom(data, res.status), res.status, data?.details || null);
    }
    return data;
}

export const api = {
    get: (path, opts) => request("GET", path, opts),
    post: (path, body, opts) => request("POST", path, { ...opts, body }),
    put: (path, body, opts) => request("PUT", path, { ...opts, body }),
    del: (path, opts) => request("DELETE", path, opts),
    // Sube un archivo de imagen (cuerpo binario). Devuelve { id_image, url, ... }
    uploadImage: (file) =>
        request("POST", "/api/images", {
            rawBody: file,
            headers: { "Content-Type": file.type, "X-Filename": encodeURIComponent(file.name) },
        }),
};

// Convierte el valor guardado en la receta en una URL que el navegador pueda cargar
export function imageUrl(src) {
    if (!src) return null;
    if (/^(https?:|data:|blob:)/i.test(src)) return src;
    if (src.startsWith("/api/")) return `${API_URL}${src}`;
    return src;
}

// Arma "?a=1&b=2" omitiendo valores vacíos
export function qs(params) {
    const p = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== null && v !== "") p.set(k, v);
    });
    const s = p.toString();
    return s ? `?${s}` : "";
}
