from playwright.sync_api import sync_playwright
import os

OUT = "/home/ubuntu/shots/app"
os.makedirs(OUT, exist_ok=True)
BASE = "http://localhost:3000"

errores = []

with sync_playwright() as p:
    b = p.chromium.launch(
        executable_path="/usr/bin/chromium",
        args=[
            "--no-sandbox",
            "--use-fake-ui-for-media-stream",
            "--use-fake-device-for-media-stream",
            "--autoplay-policy=no-user-gesture-required",
        ],
    )
    ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, permissions=["camera", "microphone"])

    cliente = ctx.new_page()
    cliente.on("console", lambda m: errores.append(m.text) if m.type == "error" else None)
    cliente.on("pageerror", lambda e: errores.append(str(e)))
    cliente.goto(f"{BASE}/cliente", wait_until="networkidle")
    cliente.wait_for_timeout(900)
    cliente.screenshot(path=f"{OUT}/1-inicio.png")

    cliente.get_by_text("GRABAR PROBLEMA").click()
    cliente.wait_for_timeout(1800)
    cliente.screenshot(path=f"{OUT}/2-grabando.png")
    cliente.get_by_label("Detener grabación").click()
    cliente.wait_for_timeout(1200)
    cliente.screenshot(path=f"{OUT}/3-revision.png")
    cliente.get_by_text("Usar este video").click()
    cliente.wait_for_timeout(1400)
    cliente.screenshot(path=f"{OUT}/4-espera.png")
    print("cliente url:", cliente.url)

    tecnico = ctx.new_page()
    tecnico.on("pageerror", lambda e: errores.append("tech:" + str(e)))
    tecnico.goto(f"{BASE}/tecnico", wait_until="networkidle")
    tecnico.wait_for_timeout(1000)
    tecnico.screenshot(path=f"{OUT}/5-bandeja.png")

    tecnico.locator(".a-sol").first.click()
    tecnico.wait_for_timeout(900)
    tecnico.screenshot(path=f"{OUT}/6-detalle-tecnico.png")

    tecnico.get_by_text("RESPONDER CON VIDEO").click()
    tecnico.wait_for_timeout(1800)
    tecnico.get_by_label("Detener grabación").click()
    tecnico.wait_for_timeout(1200)
    tecnico.get_by_text("Usar este video").click()
    tecnico.wait_for_timeout(900)
    tecnico.screenshot(path=f"{OUT}/7-cotizador.png")

    for d in ["4", "5", "0", "0", "0"]:
        tecnico.locator(f'button[aria-label="{d}"]').click()
        tecnico.wait_for_timeout(120)
    tecnico.wait_for_timeout(400)
    tecnico.screenshot(path=f"{OUT}/8-precio.png")
    tecnico.get_by_text("Enviar cotización").click()
    tecnico.wait_for_timeout(1200)
    tecnico.screenshot(path=f"{OUT}/9-bandeja-cotizada.png")

    # El cliente debe recibir la cotización por sincronización
    cliente.bring_to_front()
    cliente.wait_for_timeout(1200)
    cliente.screenshot(path=f"{OUT}/10-cliente-aviso.png")
    cliente.locator(".a-nav__item").nth(1).click()
    cliente.wait_for_timeout(600)
    cliente.locator(".a-sol").first.click()
    cliente.wait_for_timeout(1200)
    cliente.screenshot(path=f"{OUT}/11-cotizacion.png")

    cliente.get_by_text("ACEPTAR").click()
    cliente.wait_for_timeout(900)
    cliente.screenshot(path=f"{OUT}/12-aceptada.png")

    # Tablet
    tab = ctx.new_page()
    tab.set_viewport_size({"width": 820, "height": 1180})
    tab.goto(f"{BASE}/cliente", wait_until="networkidle")
    tab.wait_for_timeout(900)
    tab.screenshot(path=f"{OUT}/13-tablet-inicio.png")
    tab.locator(".a-nav__item").nth(2).click()
    tab.wait_for_timeout(700)
    tab.screenshot(path=f"{OUT}/14-tablet-tienda.png")

    b.close()

print("errores:", errores)
