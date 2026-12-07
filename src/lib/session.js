// Sesión del usuario: token JWT + datos públicos, guardados en localStorage y
// expuestos a React con useSyncExternalStore (se actualiza sola, incluso entre pestañas).
import { useSyncExternalStore } from "react";

const KEY = "recetario_session";
const EMPTY = { token: null, user: null };

function read() {
    try {
        const saved = JSON.parse(localStorage.getItem(KEY));
        return saved && saved.token && saved.user ? saved : EMPTY;
    } catch {
        return EMPTY;
    }
}

let state = read();
const listeners = new Set();

function commit(next) {
    state = next;
    try {
        if (next === EMPTY) localStorage.removeItem(KEY);
        else localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
        /* modo privado o almacenamiento lleno: la sesión dura mientras la pestaña esté abierta */
    }
    listeners.forEach((fn) => fn());
}

// Si otra pestaña inicia o cierra sesión, esta se entera
if (typeof window !== "undefined") {
    window.addEventListener("storage", (e) => {
        if (e.key === KEY) {
            state = read();
            listeners.forEach((fn) => fn());
        }
    });
}

export const getToken = () => state.token;
export const getUser = () => state.user;
export const setSession = ({ token, user }) => commit({ token, user });
export const updateUser = (user) => state.token && commit({ token: state.token, user });
export const clearSession = () => commit(EMPTY);

const subscribe = (fn) => {
    listeners.add(fn);
    return () => listeners.delete(fn);
};

export function useSession() {
    const s = useSyncExternalStore(subscribe, () => state);
    return { token: s.token, user: s.user, isLoggedIn: !!s.token, isAdmin: s.user?.role === "admin" };
}
