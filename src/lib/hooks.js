import { useCallback, useEffect, useRef, useState } from "react";

// Ejecuta una función asíncrona y expone { data, error, loading, reload }
export function useAsync(fn, deps = []) {
    const [state, setState] = useState({ data: null, error: null, loading: true });
    const run = useRef(fn);
    run.current = fn;
    const [tick, setTick] = useState(0);

    useEffect(() => {
        let alive = true;
        setState((s) => ({ ...s, loading: true, error: null }));
        run.current().then(
            (data) => alive && setState({ data, error: null, loading: false }),
            (error) => alive && setState({ data: null, error, loading: false })
        );
        return () => {
            alive = false;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [...deps, tick]);

    const reload = useCallback(() => setTick((t) => t + 1), []);
    return { ...state, reload };
}

export function useDebounce(value, ms = 350) {
    const [v, setV] = useState(value);
    useEffect(() => {
        const t = setTimeout(() => setV(value), ms);
        return () => clearTimeout(t);
    }, [value, ms]);
    return v;
}

// Estado sincronizado con la URL (?q=…&pagina=…): se puede compartir y funciona el botón "atrás"
export function useUrlState(defaults) {
    const read = () => {
        const p = new URLSearchParams(window.location.search);
        const out = {};
        Object.keys(defaults).forEach((k) => (out[k] = p.get(k) ?? defaults[k]));
        return out;
    };
    const [state, setState] = useState(read);

    const set = useCallback(
        (patch) => {
            setState((prev) => {
                const next = { ...prev, ...patch };
                const p = new URLSearchParams();
                Object.entries(next).forEach(([k, v]) => {
                    if (v !== "" && v !== null && v !== undefined && String(v) !== String(defaults[k])) p.set(k, v);
                });
                const q = p.toString();
                window.history.replaceState(null, "", `${window.location.pathname}${q ? `?${q}` : ""}`);
                return next;
            });
        },
        // eslint-disable-next-line react-hooks/exhaustive-deps
        []
    );
    return [state, set];
}

// Ejecuta una acción de formulario: controla "ocupado" y deja un mensaje de éxito o error
export function useAction() {
    const [busy, setBusy] = useState(false);
    const [msg, setMsg] = useState(null); // { tipo: "ok" | "error", texto }
    const run = async (fn, okText) => {
        setMsg(null);
        setBusy(true);
        try {
            const result = await fn();
            if (okText) setMsg({ tipo: "ok", texto: okText });
            return result;
        } catch (err) {
            setMsg({ tipo: "error", texto: err.message });
        } finally {
            setBusy(false);
        }
    };
    return { busy, msg, setMsg, run };
}
