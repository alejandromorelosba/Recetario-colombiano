import json, re, time, urllib.request
from playwright.sync_api import sync_playwright

import os
BASE = os.environ.get("BASE_URL", "http://localhost:1234")
API = os.environ.get("API_URL", "http://localhost:3000")
assert "localhost" in BASE and "localhost" in API, "Solo se permite probar contra un entorno LOCAL: estas pruebas crean y borran datos."
AXE = os.environ.get("AXE_PATH", "node_modules/axe-core/axe.min.js")  # npm i --no-save axe-core
sfx = format(int(time.time()) % 10**7, "x")
res = {"ok": 0, "fail": 0}
def check(name, cond, extra=""):
    res["ok" if cond else "fail"] += 1; print(f"  {'ok  ' if cond else 'FAIL'} {name} {'' if cond else extra}")

def api(method, path, body=None, token=None):
    req = urllib.request.Request(API + path, method=method, data=json.dumps(body).encode() if body is not None else None,
        headers={"Content-Type": "application/json", **({"Authorization": f"Bearer {token}"} if token else {})})
    try:
        with urllib.request.urlopen(req) as r: return r.status, json.loads(r.read() or b"null")
    except urllib.error.HTTPError as e: return e.code, json.loads(e.read() or b"null")

_, adm = api("POST", "/api/auth/login", {"email": "admin@recetario.test", "password": "Admin12345"})
_, usr = api("POST", "/api/auth/register", {"username": f"fase6_{sfx}", "email": f"fase6_{sfx}@test.com", "password": "Clave12345"})
rid = api("GET", "/api/recipes?limit=1")[1]["data"][0]["id_recipe"]

def sess(ctx_page, who):
    ctx_page.add_init_script("s => localStorage.setItem('recetario_session', s)" if False else f"localStorage.setItem('recetario_session', {json.dumps(json.dumps(who))})")

PUBLIC = ["index.html", "Recetas.html", f"Receta.html?id={rid}", "Aperitivos.html", "Postre.html", "Departamentos.html", "Contantos.html", "login.html", "Registrar.html"]
LOGGED = ["User.html"]
ADMIN = [f"Admin.html#/{r}" for r in ["", "recetas", "recetas/nueva", f"recetas/{rid}", "categorias", "regiones", "ingredientes", "imagenes", "usuarios"]]

with sync_playwright() as p:
    b = p.chromium.launch()

    def visit(width, path, who=None, axe=False):
        ctx = b.new_context(viewport={"width": width, "height": 900}, is_mobile=width < 500)
        if who: ctx.add_init_script(f"localStorage.setItem('recetario_session', {json.dumps(json.dumps(who))})")
        pg = ctx.new_page(); pg.set_default_timeout(8000)
        errs, bad = [], []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.on("console", lambda m: errs.append(m.text) if m.type in ("error", "warning") else None)
        pg.on("response", lambda r: bad.append(f"{r.status} {r.url.replace(API,'')[:60]}") if r.status >= 400 else None)
        pg.goto(f"{BASE}/{path}"); pg.wait_for_load_state("networkidle"); pg.wait_for_timeout(400)
        overflow = pg.evaluate("() => document.documentElement.scrollWidth - window.innerWidth")
        viol = []
        if axe:
            pg.add_script_tag(path=AXE)
            viol = pg.evaluate("async () => (await axe.run({runOnly:['wcag2a','wcag2aa']})).violations.map(v => ({id:v.id, impact:v.impact, n:v.nodes.length, ex:v.nodes[0].target.join(' ').slice(0,60)}))")
        ctx.close()
        return overflow, errs, bad, viol

    print("== Todas las páginas × 3 anchos: sin desbordes, sin errores de consola, sin peticiones rotas")
    sesion_adm = {"token": adm["token"], "user": adm["user"]}
    sesion_usr = {"token": usr["token"], "user": usr["user"]}
    todo = [(x, None) for x in PUBLIC] + [(x, sesion_usr) for x in LOGGED] + [(x, sesion_adm) for x in ADMIN]
    for path, who in todo:
        for w in (360, 768, 1280):
            ov, errs, bad, _ = visit(w, path, who)
            check(f"{w:>4}px {path}", ov <= 1 and not errs and not bad, f"overflow={ov} errores={errs[:2]} http={bad[:2]}")

    print("\n== Accesibilidad (axe-core, WCAG 2 A/AA) en escritorio")
    for path, who in todo:
        _, _, _, viol = visit(1280, path, who, axe=True)
        graves = [v for v in viol if v["impact"] in ("critical", "serious")]
        check(f"{path}: {len(viol)} avisos, {len(graves)} graves/críticos", not graves, json.dumps(graves)[:300])
        for v in viol:
            if v["impact"] not in ("critical", "serious"): print(f"        · {v['impact']}: {v['id']} ×{v['n']} ({v['ex']})")

    print("\n== Seguridad desde el navegador")
    # 1) Sesión falsificada en localStorage: token inventado + rol admin
    ctx = b.new_context(); ctx.add_init_script(f"localStorage.setItem('recetario_session', {json.dumps(json.dumps({'token': 'inventado.falso.token', 'user': {'id_user': 'x', 'username': 'hacker', 'email': 'h@x.com', 'role': 'admin'}}))})")
    pg = ctx.new_page(); pg.set_default_timeout(8000); pg.goto(f"{BASE}/Admin.html"); pg.wait_for_selector("text=Inicia sesión para continuar")
    check("token inventado + rol 'admin' en localStorage → el servidor lo rechaza y se cierra la sesión", pg.evaluate("() => localStorage.getItem('recetario_session')") is None)
    check("no se mostró ningún dato administrativo", pg.locator(".statGrid").count() == 0)
    ctx.close()
    # 2) Usuario real normal que se autoproclama admin en localStorage
    falso = {"token": usr["token"], "user": {**usr["user"], "role": "admin"}}
    ctx = b.new_context(); ctx.add_init_script(f"localStorage.setItem('recetario_session', {json.dumps(json.dumps(falso))})")
    pg = ctx.new_page(); pg.set_default_timeout(8000); pg.goto(f"{BASE}/Admin.html"); pg.wait_for_selector("text=Acceso restringido")
    check("usuario normal que edita su rol a 'admin' en localStorage → la app se corrige con el rol real del servidor", pg.locator(".statGrid").count() == 0)
    check("el rol en localStorage se corrigió a 'user'", json.loads(pg.evaluate("() => localStorage.getItem('recetario_session')"))["user"]["role"] == "user")
    ctx.close()
    # 3) XSS: un comentario con HTML se muestra como texto, no se ejecuta
    api("POST", f"/api/recipes/{rid}/comments", {"user_comment": "<img src=x onerror=window.__xss=1><b>negrita</b>"}, usr["token"])
    ctx = b.new_context(); pg = ctx.new_page(); pg.set_default_timeout(8000); pg.goto(f"{BASE}/Receta.html?id={rid}"); pg.wait_for_selector(".comentario")
    check("comentario con <img onerror> NO ejecuta código", pg.evaluate("() => window.__xss") is None)
    check("se muestra como texto literal", "<img src=x" in pg.inner_text(".comentarioLista") and pg.locator(".comentarioLista b").count() == 0)
    ctx.close()
    # 4) ?next= hacia sitio externo
    ctx = b.new_context(); pg = ctx.new_page(); pg.set_default_timeout(8000)
    pg.goto(f"{BASE}/login.html?next=https://sitio-malo.com/robo"); pg.fill("#email", f"fase6_{sfx}@test.com"); pg.fill("#password", "Clave12345"); pg.click(".auth-card button[type=submit]")
    pg.wait_for_url(re.compile(r"localhost:1234")); pg.wait_for_timeout(1200)
    check("redirección ?next= a otro dominio se ignora", "sitio-malo" not in pg.url, pg.url)
    ctx.close()

    print("\n== Resiliencia: API caída")
    ctx = b.new_context(); pg = ctx.new_page(); pg.set_default_timeout(8000)
    pg.route("**/localhost:3000/**", lambda r: r.abort())
    pg.goto(f"{BASE}/Recetas.html"); pg.wait_for_selector("text=No se pudo conectar con el servidor")
    check("catálogo con API caída → mensaje claro y botón Reintentar", pg.locator("button:has-text('Reintentar')").count() >= 1)
    pg.goto(f"{BASE}/index.html"); pg.wait_for_selector("text=No se pudo conectar con el servidor")
    check("inicio con API caída → mensaje claro (no pantalla en blanco)", pg.locator(".hero h1").is_visible())
    pg.unroute("**/localhost:3000/**")
    pg.click("button:has-text('Reintentar') >> nth=0"); pg.wait_for_selector(".descrip")
    check("al volver la API, Reintentar recupera el contenido", True)
    ctx.close()
    # 500 del servidor
    ctx = b.new_context(); pg = ctx.new_page(); pg.set_default_timeout(8000)
    pg.route("**/api/recipes?**", lambda r: r.fulfill(status=500, content_type="application/json", body='{"error":"Error interno del servidor"}'))
    pg.goto(f"{BASE}/Recetas.html"); pg.wait_for_selector("text=Error interno del servidor")
    check("error 500 → mensaje al usuario sin romper la página", pg.locator("#filtroQ").is_visible())
    ctx.close()

    print(f"\nRESULTADO: {res['ok']} correctas, {res['fail']} fallidas")
    b.close()
