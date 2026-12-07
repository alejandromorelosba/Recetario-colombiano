import re, time, sys, traceback
from playwright.sync_api import sync_playwright, expect

import os
BASE = os.environ.get("BASE_URL", "http://localhost:1234")
SHOTS = os.environ.get("SHOTS_DIR", "/tmp/shots")
assert "localhost" in BASE or "127.0.0.1" in BASE, "Solo se permite probar contra un entorno LOCAL: estas pruebas crean y borran datos."
sfx = format(int(time.time()) % 10**7, "x")
USER, EMAIL, PASS1, PASS2 = f"cocinero_{sfx}", f"cocinero_{sfx}@test.com", "Clave12345", "OtraClave99"
res = {"ok": 0, "fail": 0}
ignored = []

def check(name, cond, extra=""):
    if cond: res["ok"] += 1; print(f"  ok   {name}")
    else: res["fail"] += 1; print(f"  FAIL {name} {extra}")

def section(title): print(f"\n== {title}")

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": 1280, "height": 900})
    page = ctx.new_page()
    page.set_default_timeout(8000)
    errors = []
    page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
    page.on("console", lambda m: errors.append(f"console: {m.text} @ {page.url}") if m.type == "error" else None)
    page.on("dialog", lambda d: d.accept())

    def img_ok(sel):
        return page.evaluate("s => { const i = document.querySelector(s); return !!i && i.complete && i.naturalWidth > 0 }", sel)

    def step(fn):
        try: fn()
        except Exception as e:
            res["fail"] += 1; print(f"  FAIL excepción en {fn.__name__}: {str(e).splitlines()[0][:200]}")
            page.screenshot(path=f"{SHOTS}/fail_{fn.__name__}.png")

    # ---------------------------------------------------------------
    def publico():
        section("Público: inicio, catálogo, filtros, regiones")
        page.goto(f"{BASE}/index.html"); page.wait_for_selector(".descrip")
        check("inicio muestra la receta real desde la API", "Arroz con pollo" in page.inner_text(".descripTitulo"))
        page.wait_for_function("() => document.querySelector('.descripImg')?.naturalWidth > 0")
        check("la imagen de la receta (guardada en BD) carga", img_ok(".descripImg"))
        check("hero con título", "Recetario Colombiano" in page.inner_text(".hero h1"))
        check("sin sesión: botones de login/registro", page.locator(".btnLogin").is_visible() and page.locator(".btnRegistro").is_visible())
        page.screenshot(path=SHOTS + "/01_inicio.png", full_page=True)

        page.goto(f"{BASE}/Recetas.html"); page.wait_for_selector(".descrip")
        page.fill("#filtroQ", "arroz"); page.wait_for_selector("text=1 receta encontrada")
        check("búsqueda 'arroz' → 1 resultado", page.locator(".descrip").count() == 1)
        check("la búsqueda queda en la URL", "q=arroz" in page.url)
        page.fill("#filtroQ", "zzzzz"); page.wait_for_selector("text=No encontramos recetas")
        check("búsqueda sin resultados → estado vacío", True)
        page.fill("#filtroQ", ""); page.wait_for_selector(".descrip")
        page.click(".chip:has-text('Sopa')"); page.wait_for_selector("text=No encontramos recetas")
        check("filtro categoría 'Sopa' → vacío", True)
        page.click(".chip:has-text('Plato fuerte')"); page.wait_for_selector(".descrip")
        check("filtro categoría 'Plato fuerte' → 1", page.locator(".descrip").count() == 1)
        page.screenshot(path=SHOTS + "/02_catalogo.png")

        page.goto(f"{BASE}/Aperitivos.html"); page.wait_for_selector("text=No encontramos recetas")
        check("Aperitivos usa la categoría real de la BD", "Aperitivos" in page.inner_text("h1"))
        page.goto(f"{BASE}/Postre.html"); page.wait_for_selector("text=No encontramos recetas")
        check("Postres usa la categoría 'Postre' (singular/plural tolerante)", "Postres" in page.inner_text("h1"))

        page.goto(f"{BASE}/Departamentos.html"); page.wait_for_selector(".regionTile")
        page.click(".regionTile:has-text('Andina')"); page.wait_for_selector(".descrip")
        check("Departamentos → región Andina → 1 receta", page.locator(".descrip").count() == 1)
        page.click(".regionTile:has-text('Caribe')"); page.wait_for_selector("text=No encontramos recetas")
        check("región Caribe → vacío", True)
    step(publico)

    # ---------------------------------------------------------------
    def detalle():
        section("Detalle de receta (anónimo)")
        page.goto(f"{BASE}/Recetas.html"); page.wait_for_selector(".descrip")
        page.click(".descripTitulo a"); page.wait_for_selector(".recetaCabecera")
        check("navega a Receta.html?id=", "Receta.html?id=" in page.url)
        check("título", page.inner_text(".recetaResumen h1") == "Arroz con pollo")
        check("13 ingredientes desde la BD", page.locator(".recetaIngredientes li").count() == 13)
        check("8 pasos numerados", page.locator(".recetaPasos li").count() == 8)
        check("3 datos curiosos", page.locator(".recetaCuriosos li").count() == 3)
        check("5 acompañantes como etiquetas", page.locator(".recetaTexto .badge-verde").count() == 5)
        page.wait_for_function("() => document.querySelector('.recetaImagen')?.naturalWidth > 0")
        check("imagen de la receta carga", img_ok(".recetaImagen"))
        check("anónimo: invitación a iniciar sesión para calificar/comentar", page.locator("text=para calificar esta receta").count() == 1 and page.locator("text=para dejar un comentario").count() == 1)
        page.screenshot(path=SHOTS + "/03_detalle.png", full_page=True)
        page.goto(f"{BASE}/Receta.html?id=999999"); page.wait_for_selector("text=no existe")
        check("receta inexistente → mensaje claro", True)
    step(detalle)

    # ---------------------------------------------------------------
    def registro():
        section("Registro e inicio de sesión (UI)")
        page.goto(f"{BASE}/Registrar.html")
        page.fill("#username", "a b"); page.fill("#email", "mal"); page.fill("#password", "123"); page.fill("#confirmar", "x")
        page.click(".auth-card button[type=submit]")
        check("validación en el formulario (4 errores)", page.locator(".error-campo").count() == 4)
        page.fill("#username", USER); page.fill("#email", EMAIL); page.fill("#password", PASS1); page.fill("#confirmar", PASS1)
        page.click(".auth-card button[type=submit]"); page.wait_for_url(f"{BASE}/", timeout=8000)
        page.wait_for_selector(".navNombre")
        check("registro → sesión iniciada con el nombre en la barra", page.inner_text(".navNombre") == USER)
        page.reload(); page.wait_for_selector(".navNombre")
        check("la sesión persiste al recargar", page.inner_text(".navNombre") == USER)
        page.goto(f"{BASE}/Registrar.html"); page.fill("#username", USER.upper()); page.fill("#email", "otro@test.com")
        page.fill("#password", PASS1); page.fill("#confirmar", PASS1); page.click(".auth-card button[type=submit]")
        page.wait_for_selector(".alert-error")
        check("nombre repetido → el error del servidor se muestra", "usuario" in page.inner_text(".alert-error").lower())
    step(registro)

    # ---------------------------------------------------------------
    def interaccion():
        section("Usuario: favorito, calificación, comentario, perfil")
        page.goto(f"{BASE}/Recetas.html"); page.wait_for_selector(".descrip"); page.click(".descripTitulo a"); page.wait_for_selector(".recetaCabecera")
        page.click("button:has-text('Guardar en favoritas')"); page.wait_for_selector("text=En mis favoritas")
        check("guardar en favoritas", True)
        page.click(".calificar button.estrella[aria-label='4 estrellas']"); page.wait_for_selector(".calificar >> text=4.0 (1)")
        check("calificar con 4 estrellas → promedio 4.0 (1)", True)
        page.fill("#nuevoComentario", "¡Quedó deliciosa!"); page.click("button:has-text('Publicar comentario')")
        page.wait_for_selector(".comentario")
        check("comentario publicado y listado", "Quedó deliciosa" in page.inner_text(".comentarioLista"))
        page.reload(); page.wait_for_selector(".recetaCabecera"); page.wait_for_selector("text=En mis favoritas")
        check("favorito persiste tras recargar (BD)", True)
        check("mi calificación persiste", page.locator(".calificar button.estrella.llena").count() == 4)

        page.goto(f"{BASE}/User.html"); page.wait_for_selector(".perfilStats")
        stats = page.locator(".perfilStats strong").all_inner_texts()
        check("perfil: 1 favorita, 1 calificación, 1 comentario", stats == ["1", "1", "1"], str(stats))
        check("perfil lista la favorita", page.locator("#favoritos .descrip").count() == 1)
        page.screenshot(path=SHOTS + "/04_perfil.png", full_page=True)
        page.fill("#pNombre", f"{USER}_x"); page.click("form:has(#pNombre) button.btn")
        page.wait_for_selector("text=Nombre de usuario actualizado")
        check("cambiar nombre de usuario", page.inner_text(".navNombre") == f"{USER}_x")
        page.fill("#cActual", "incorrecta"); page.fill("#cNueva", PASS2); page.fill("#cRep", PASS2); page.click("button:has-text('Cambiar contraseña')")
        page.wait_for_selector("text=contraseña actual es incorrecta")
        check("contraseña actual incorrecta → error del servidor", True)
        page.fill("#cActual", PASS1); page.click("button:has-text('Cambiar contraseña')"); page.wait_for_selector("text=Contraseña actualizada")
        check("cambiar contraseña", True)
        page.click(".favItem button:has-text('Quitar')"); page.wait_for_selector("text=Todavía no tienes favoritas")
        check("quitar favorita", True)

        page.click(".navAvatar"); page.click("button:has-text('Cerrar sesión')"); page.wait_for_selector(".btnLogin")
        check("cerrar sesión", page.evaluate("() => localStorage.getItem('recetario_session')") is None)
        page.goto(f"{BASE}/login.html"); page.fill("#email", EMAIL); page.fill("#password", PASS1); page.click(".auth-card button[type=submit]")
        page.wait_for_selector(".alert-error"); check("la contraseña vieja ya no sirve", "incorrectos" in page.inner_text(".alert-error"))
        page.fill("#password", PASS2); page.click(".auth-card button[type=submit]"); page.wait_for_url(f"{BASE}/")
        check("login con la contraseña nueva", True)
        page.goto(f"{BASE}/login.html?next=https://sitio-malo.com"); page.fill("#email", EMAIL); page.fill("#password", PASS2)
    step(interaccion)

    # ---------------------------------------------------------------
    def seguridad():
        section("Seguridad: usuario normal y anónimo frente al panel")
        page.goto(f"{BASE}/Admin.html"); page.wait_for_selector("text=Acceso restringido")
        check("usuario normal: Admin.html muestra acceso restringido", page.locator(".adminShell").count() == 0)
        tok = page.evaluate("() => JSON.parse(localStorage.getItem('recetario_session')).token")
        codes = page.evaluate("""async (t) => { const h = {Authorization: 'Bearer ' + t}; const out = {};
            for (const [k, u, m] of [['stats','/api/stats','GET'],['users','/api/users','GET'],['imgs','/api/images','GET']]) out[k] = (await fetch('http://localhost:3000'+u, {method: m, headers: h})).status;
            out.crear = (await fetch('http://localhost:3000/api/recipes', {method:'POST', headers:{...h,'Content-Type':'application/json'}, body: '{}'})).status; return out }""", tok)
        check("el BACKEND rechaza al usuario normal (403 en stats/users/images/crear)", all(v == 403 for v in codes.values()), str(codes))
        page.evaluate("() => localStorage.clear()")
        page.goto(f"{BASE}/Admin.html"); page.wait_for_selector("text=Inicia sesión para continuar")
        check("anónimo: pide iniciar sesión", True)
        r = page.evaluate("async () => (await fetch('http://localhost:3000/api/stats')).status")
        check("el BACKEND rechaza al anónimo (401)", r == 401)
    step(seguridad)

    # ---------------------------------------------------------------
    def admin():
        section("Panel administrativo")
        page.goto(f"{BASE}/login.html"); page.fill("#email", "admin@recetario.test"); page.fill("#password", "Admin12345"); page.click(".auth-card button[type=submit]")
        page.wait_for_url(f"{BASE}/Admin.html"); page.wait_for_selector(".statGrid")
        check("admin entra al panel tras iniciar sesión", True)
        nums = page.locator(".statCard strong").all_inner_texts()
        check("dashboard con estadísticas reales", len(nums) == 10 and int(nums[0]) >= 1, str(nums))
        check("gráfico por categoría con datos", page.locator(".barList li").count() >= 5)
        page.screenshot(path=SHOTS + "/05_admin_dashboard.png", full_page=True)

        # categorías
        page.goto(f"{BASE}/Admin.html#/categorias"); page.wait_for_selector(".tabla")
        page.click("button:has-text('+ Nueva categoría')"); page.fill("#cNombre", f"Tamales {sfx}"); page.click("form.formInline button.btn:not(.btn-ghost)")
        page.wait_for_selector(f"td:has-text('Tamales {sfx}')"); check("crear categoría", True)
        page.click("button:has-text('+ Nueva categoría')"); page.fill("#cNombre", f"Tamales {sfx}"); page.click("form.formInline button.btn:not(.btn-ghost)")
        page.wait_for_selector(".alert-error"); check("categoría duplicada → error 409 legible", "categoría" in page.inner_text(".alert-error").lower())
        page.click("form.formInline button:has-text('Cancelar')")
        fila = page.locator("tr", has_text=f"Tamales {sfx}")
        fila.locator("button:has-text('Editar')").click(); page.fill("#cNombre", f"Tamales colombianos {sfx}"); page.click("form.formInline button.btn:not(.btn-ghost)")
        page.wait_for_selector(f"td:has-text('Tamales colombianos {sfx}')"); check("editar categoría", True)
        check("categoría en uso no se puede eliminar (botón deshabilitado)", page.locator("tr", has_text="Plato fuerte").locator("button:has-text('Eliminar')").is_disabled())
        page.locator("tr", has_text=f"Tamales colombianos {sfx}").locator("button:has-text('Eliminar')").click()
        page.click(".modal button:has-text('Eliminar')"); page.wait_for_selector(f"td:has-text('Tamales colombianos {sfx}')", state="detached")
        check("eliminar categoría sin uso", True)

        # receta nueva
        page.goto(f"{BASE}/Admin.html#/recetas/nueva"); page.wait_for_selector("#rTitulo")
        page.click("button:has-text('Crear receta')"); page.wait_for_selector(".error-campo")
        check("formulario valida título/categoría/región", page.locator(".error-campo").count() == 3)
        page.fill("#rTitulo", f"Cuajada con melao {sfx}"); page.select_option("#rCat", label="Postre"); page.select_option("#rReg", label="Caribe"); page.fill("#rPorc", "4")
        page.click("button:has-text('Elegir imagen')"); page.set_input_files(".modal input[type=file]", SHOTS + "/plato.png")
        page.wait_for_selector(".modal", state="detached"); page.wait_for_selector(".imagePicker img")
        page.wait_for_function("() => document.querySelector('.imagePicker img')?.naturalWidth > 0")
        check("subir imagen desde el formulario y ver la vista previa", img_ok(".imagePicker img"))
        page.fill("#rIntro", "Postre caribeño.\n\nSe sirve frío."); page.fill("#rSide", "queso costeño, melao"); page.fill("#rCur", "Dato uno\nDato dos")
        ing = page.locator("[aria-label='Ingrediente']")
        ing.nth(0).fill("Cuajada"); page.locator("[aria-label='Cantidad']").nth(0).fill("250"); page.locator("[aria-label='Unidad']").nth(0).fill("g")
        page.click("button:has-text('+ Agregar ingrediente')"); ing.nth(1).fill("Melao"); page.locator("[aria-label='Nota']").nth(1).fill("tibio")
        page.fill("[aria-label='Paso 1']", "Mezclar la cuajada"); page.locator("[aria-label='Minutos']").nth(0).fill("10")
        page.click("button:has-text('+ Agregar paso')"); page.fill("[aria-label='Paso 2']", "Servir con melao"); page.locator("[aria-label='Minutos']").nth(1).fill("5")
        page.click("button[aria-label='Subir paso'] >> nth=1")
        check("reordenar pasos (↑)", page.input_value("[aria-label='Paso 1']") == "Servir con melao")
        page.click("button[aria-label='Bajar paso'] >> nth=0")
        page.screenshot(path=SHOTS + "/06_admin_form.png", full_page=True)
        page.click("button:has-text('Crear receta')"); page.wait_for_url(re.compile(r"#/recetas$")); page.wait_for_selector(f"td:has-text('Cuajada con melao {sfx}')")
        check("crear receta completa desde el panel", True)

        # se refleja en el sitio público
        page.goto(f"{BASE}/Postre.html"); page.wait_for_selector(".descrip")
        check("la receta nueva aparece en la página Postres (dato real, no quemado)", f"Cuajada con melao {sfx}" in page.inner_text(".rejilla"))
        page.wait_for_function("() => document.querySelector('.descripImg')?.naturalWidth > 0"); check("con su imagen", img_ok(".descripImg"))
        page.click(".descripTitulo a"); page.wait_for_selector(".recetaCabecera")
        datos = page.locator(".recetaDatos strong").all_inner_texts()
        check("detalle: tiempo 15 min, 4 porciones, 2 ingredientes, 2 pasos", datos == ["15 min", "4", "2", "2"], str(datos))
        check("ingrediente con cantidad, unidad y nota", "250 g" in page.inner_text(".recetaIngredientes") and "tibio" in page.inner_text(".recetaIngredientes"))
        check("botón 'Editar en el panel' visible para admin", page.locator("a:has-text('Editar en el panel')").count() == 1)
        rid = re.search(r"id=(\d+)", page.url).group(1)

        # editar
        page.goto(f"{BASE}/Admin.html#/recetas/{rid}"); page.wait_for_selector("#rTitulo")
        check("el formulario de edición carga los datos", page.input_value("#rTitulo") == f"Cuajada con melao {sfx}" and page.locator("[aria-label='Ingrediente']").count() == 2)
        page.fill("#rTitulo", f"Cuajada con melao v2 {sfx}"); page.click("button:has-text('Guardar cambios')")
        page.wait_for_selector(f"td:has-text('v2 {sfx}')"); check("editar receta", True)

        # imágenes
        page.goto(f"{BASE}/Admin.html#/imagenes"); page.wait_for_selector(".imagenCard")
        check("galería lista imágenes (receta sembrada + subida)", page.locator(".imagenCard").count() >= 2)
        check("imágenes en uso no se pueden eliminar", page.locator(".imagenCard:has-text('En uso') button:has-text('Eliminar')").first.is_disabled())
        page.set_input_files("input[type=file]", {"name": "falsa.png", "mimeType": "image/png", "buffer": b"no soy una imagen"}); page.wait_for_selector(".alert-error")
        check("imagen falsa rechazada (el backend valida el contenido)", "imagen" in page.inner_text(".alert-error").lower())

        # usuarios y roles
        page.goto(f"{BASE}/Admin.html#/usuarios"); page.wait_for_selector(".tabla")
        check("el admin no puede cambiar su propio rol ni borrarse (UI)", page.locator("select[aria-label='Rol de chef_admin']").is_disabled())
        page.fill("#uq", USER); page.wait_for_selector(f"tr:has-text('{USER}')")
        fila = page.locator("tr", has_text=USER)
        fila.locator("select").select_option("admin"); page.click(".modal button:has-text('Cambiar rol')")
        page.wait_for_function("(u) => [...document.querySelectorAll('tr')].some(r => r.innerText.includes(u) && r.querySelector('select')?.value === 'admin')", arg=USER)
        check("ascender usuario a administrador", True)
        fila.locator("select").select_option("user"); page.click(".modal button:has-text('Cambiar rol')")
        page.wait_for_function("(u) => [...document.querySelectorAll('tr')].some(r => r.innerText.includes(u) && r.querySelector('select')?.value === 'user')", arg=USER)
        check("degradar de nuevo a usuario", True)
        fila.locator("button:has-text('Eliminar')").click(); page.click(".modal button:has-text('Eliminar')")
        page.wait_for_selector(f"tr:has-text('{USER}')", state="detached"); check("eliminar usuario", True)

        # eliminar receta
        page.goto(f"{BASE}/Admin.html#/recetas"); page.wait_for_selector(f"td:has-text('v2 {sfx}')")
        page.locator("tr", has_text=f"v2 {sfx}").locator("button:has-text('Eliminar')").click(); page.click(".modal button:has-text('Eliminar')")
        page.wait_for_selector(f"td:has-text('v2 {sfx}')", state="detached"); check("eliminar receta", True)
    step(admin)

    # ---------------------------------------------------------------
    def movil():
        section("Responsive (móvil 390 px)")
        m = b.new_context(viewport={"width": 390, "height": 800}, is_mobile=True); mp = m.new_page(); mp.set_default_timeout(8000)
        mp.goto(f"{BASE}/index.html"); mp.wait_for_selector(".descrip")
        check("menú hamburguesa visible en móvil", mp.locator(".navBurger").is_visible())
        check("enlaces ocultos hasta abrir el menú", not mp.locator(".navLinks").is_visible())
        mp.click(".navBurger"); check("el menú se abre", mp.locator(".navLinks").is_visible())
        sin_scroll = mp.evaluate("() => document.documentElement.scrollWidth <= window.innerWidth + 1")
        check("sin desbordamiento horizontal en inicio", sin_scroll)
        mp.screenshot(path=SHOTS + "/07_movil_inicio.png")
        for ruta in ["Recetas.html", "Receta.html?id=" + re.search(r'id=(\d+)', page.evaluate("() => location.href") or "id=1").group(1) if False else "Recetas.html", "login.html", "Registrar.html", "Departamentos.html"]:
            mp.goto(f"{BASE}/{ruta}"); mp.wait_for_timeout(500)
            check(f"sin desbordamiento horizontal en {ruta}", mp.evaluate("() => document.documentElement.scrollWidth <= window.innerWidth + 1"))
        m.close()
    step(movil)

    print("\n== Errores de consola/página registrados:")
    for e in errors:
        print("  -", e[:220])
    print(f"\nRESULTADO: {res['ok']} correctas, {res['fail']} fallidas")
    b.close()
    sys.exit(1 if res["fail"] else 0)
