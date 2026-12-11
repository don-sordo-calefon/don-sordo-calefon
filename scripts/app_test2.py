from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw
import os

OUT = "/home/ubuntu/shots/app"
BASE = "http://localhost:3000"
os.makedirs(OUT, exist_ok=True)

# Foto de prueba para publicar un repuesto
img = Image.new("RGB", (600, 600), (245, 241, 233))
d = ImageDraw.Draw(img)
d.rounded_rectangle((170, 120, 430, 480), radius=40, fill=(200, 205, 212), outline=(120, 130, 145), width=8)
d.ellipse((230, 170, 370, 310), fill=(255, 107, 26))
img.save("/tmp/repuesto.jpg", quality=90)

errores = []

with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2)
    pg = ctx.new_page()
    pg.on("pageerror", lambda e: errores.append(str(e)))
    pg.goto(f"{BASE}/cliente", wait_until="networkidle")
    pg.wait_for_timeout(800)
    pg.locator(".a-nav__item").nth(2).click()
    pg.wait_for_timeout(600)
    pg.screenshot(path=f"{OUT}/20-tienda.png")
    pg.locator(".a-mas").nth(0).click()
    pg.locator(".a-mas").nth(1).click()
    pg.locator(".a-mas").nth(1).click()
    pg.wait_for_timeout(500)
    pg.screenshot(path=f"{OUT}/21-tienda-carro.png")
    pg.locator(".a-barra-carro").click()
    pg.wait_for_timeout(600)
    pg.screenshot(path=f"{OUT}/22-carro-hoja.png")

    tec = ctx.new_page()
    tec.on("pageerror", lambda e: errores.append("tec:" + str(e)))
    tec.goto(f"{BASE}/tecnico", wait_until="networkidle")
    tec.wait_for_timeout(700)
    tec.locator(".a-nav__item").nth(1).click()
    tec.wait_for_timeout(500)
    tec.get_by_text("+ Publicar").click()
    tec.wait_for_timeout(600)
    tec.set_input_files("input[type=file]", "/tmp/repuesto.jpg")
    tec.wait_for_timeout(500)
    tec.locator(".a-form__campo input").fill("Filtro de agua")
    for dgt in ["8", "9", "9", "0"]:
        tec.locator(f'button[aria-label="{dgt}"]').click()
    tec.wait_for_timeout(400)
    tec.screenshot(path=f"{OUT}/23-publicar.png")
    tec.get_by_text("Publicar en la tienda").click()
    tec.wait_for_timeout(900)
    tec.screenshot(path=f"{OUT}/24-gestion.png")

    tab = ctx.new_page()
    tab.set_viewport_size({"width": 820, "height": 1180})
    tab.goto(f"{BASE}/tecnico", wait_until="networkidle")
    tab.wait_for_timeout(800)
    tab.screenshot(path=f"{OUT}/25-tablet-tecnico.png")

    sitio = ctx.new_page()
    sitio.set_viewport_size({"width": 1440, "height": 900})
    sitio.goto(f"{BASE}/", wait_until="networkidle")
    sitio.wait_for_timeout(700)
    sitio.screenshot(path=f"{OUT}/26-sitio-nav.png")

    b.close()

print("errores:", errores)
