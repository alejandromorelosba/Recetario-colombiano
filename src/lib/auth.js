import { api } from "./api.js";
import { setSession, updateUser, clearSession, getToken } from "./session.js";

export async function login(email, password) {
    const data = await api.post("/api/auth/login", { email, password }, { auth: false });
    setSession(data);
    return data.user;
}

// Tras registrarse el usuario queda con la sesión iniciada
export async function register({ username, email, password }) {
    const data = await api.post("/api/auth/register", { username, email, password }, { auth: false });
    setSession(data);
    return data.user;
}

export function logout() {
    clearSession();
    window.location.href = "/";
}

// Al cargar cada página: confirma con el servidor que el token sigue vigente y actualiza el rol.
// Solo se cierra la sesión si el servidor responde 401; un fallo de red no te desconecta.
export async function refreshSession() {
    if (!getToken()) return;
    try {
        const { user } = await api.get("/api/auth/me");
        updateUser(user);
    } catch {
        /* api.js ya limpió la sesión si fue un 401 */
    }
}

// Solo se permiten redirecciones internas (evita enlaces tipo ?next=https://sitio-malo.com)
export function safeNext(value, fallback = "/") {
    return typeof value === "string" && /^\/(?!\/)/.test(value) ? value : fallback;
}
