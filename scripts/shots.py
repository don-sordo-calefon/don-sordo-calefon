from playwright.sync_api import sync_playwright
import os

OUT = "/home/ubuntu/shots"
os.makedirs(OUT, exist_ok=True)

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path="/usr/bin/chromium", args=["--force-color-profile=srgb","--no-sandbox"])
    page = browser.new_page(viewport={"width": 1440, "height": 1000}, device_scale_factor=1)
    page.goto("http://localhost:3000/", wait_until="networkidle")
    page.evaluate("document.fonts.ready")
    page.wait_for_timeout(1200)

    page.screenshot(path=f"{OUT}/hero.png")

    for sel, name in [
        ("#proyecto", "problem"),
        ("#identidad", "identity"),
        ("#pantalla-inicio .screen-block__stage", "screen1"),
        ("#pantalla-grabacion .screen-block__stage", "screen2"),
        ("#pantalla-cotizacion .screen-block__stage", "screen3"),
        ("#pantalla-tienda .screen-block__stage", "screen4"),
        ("#pantalla-tecnico .screen-block__stage", "screen5"),
        ("#accesibilidad", "acc"),
        ("#texto", "text"),
    ]:
        el = page.locator(sel).first
        el.scroll_into_view_if_needed()
        page.wait_for_timeout(400)
        el.screenshot(path=f"{OUT}/{name}.png")

    # Pantallas a tamaño completo para revisar el detalle interno
    for sel, name in [
        ("#pantalla-inicio .phone", "phone1"),
        ("#pantalla-grabacion .phone", "phone2"),
        ("#pantalla-cotizacion .phone", "phone3"),
        ("#pantalla-tienda .phone", "phone4"),
        ("#pantalla-tecnico .phone", "phone5"),
        ("#pantalla-inicio .tablet", "tab1"),
        ("#pantalla-tecnico .tablet", "tab5"),
    ]:
        el = page.locator(sel).first
        el.scroll_into_view_if_needed()
        page.wait_for_timeout(300)
        el.screenshot(path=f"{OUT}/{name}.png")

    mobile = browser.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=2)
    mobile.goto("http://localhost:3000/", wait_until="networkidle")
    mobile.evaluate("document.fonts.ready")
    mobile.wait_for_timeout(800)
    mobile.screenshot(path=f"{OUT}/m-hero.png")
    for sel, name in [("#pantalla-inicio .screen-block__stage", "m-screen1"), ("#identidad", "m-identity")]:
        el = mobile.locator(sel).first
        el.scroll_into_view_if_needed()
        mobile.wait_for_timeout(300)
        el.screenshot(path=f"{OUT}/{name}.png")

    browser.close()

print("done")
