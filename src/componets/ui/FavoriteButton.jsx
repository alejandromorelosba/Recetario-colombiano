import React, { useState } from "react";
import { api } from "../../lib/api.js";
import { useSession } from "../../lib/session.js";

/** Botón "guardar en favoritas". Si no hay sesión, lleva a iniciar sesión **/
export default function FavoriteButton({ idRecipe, initial = false }) {
    const { isLoggedIn } = useSession();
    const [fav, setFav] = useState(initial);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");

    const alternar = async () => {
        if (!isLoggedIn) {
            window.location.href = `/login.html?next=${encodeURIComponent(window.location.pathname + window.location.search)}`;
            return;
        }
        setBusy(true);
        setError("");
        try {
            const r = fav ? await api.del(`/api/favorites/${idRecipe}`) : await api.put(`/api/favorites/${idRecipe}`);
            setFav(r.is_favorite);
        } catch (e) {
            setError(e.message);
        } finally {
            setBusy(false);
        }
    };

    return (
        <span>
            <button className={`btn ${fav ? "" : "btn-line"}`} onClick={alternar} disabled={busy} aria-pressed={fav}>
                {fav ? "♥ En mis favoritas" : "♡ Guardar en favoritas"}
            </button>
            {error && <span className="error-campo" role="alert"> {error}</span>}
        </span>
    );
}
