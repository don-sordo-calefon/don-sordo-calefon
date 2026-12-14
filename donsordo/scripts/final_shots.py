from playwright.sync_api import sync_playwright
import os

OUT = "/home/ubuntu/shots"
os.makedirs(OUT, exist_ok=True)

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path="/usr/bin/chromium", args=["--force-color-profile=srgb", "--no-sandbox"])
    page = browser.new_page(viewport={"width": 1440, "height": 1000}, device_scale_factor=2)
    page.goto("http://localhost:3000/", wait_until="networkidle")
    page.evaluate("document.fonts.ready")
    page.wait_for_timeout(1000)

    shop = page.locator("#pantalla-tienda").first
    shop.scroll_into_view_if_needed()
    page.wait_for_timeout(400)

    phone = shop.locator(".phone").first
    phone.locator(".prod__add").first.evaluate("el => el.click()")
    page.wait_for_timeout(700)
    phone.screenshot(path=f"{OUT}/f-phone4-cart.png")

    tablet = shop.locator(".tablet").first
    tablet.locator(".prod__add").nth(1).evaluate("el => el.click()")
    tablet.locator(".prod__add").nth(2).evaluate("el => el.click()")
    page.wait_for_timeout(700)
    tablet.screenshot(path=f"{OUT}/f-tab4-cart.png")

    home = page.locator("#pantalla-inicio").first
    home.scroll_into_view_if_needed()
    page.wait_for_timeout(300)
    home.locator(".tablet").first.screenshot(path=f"{OUT}/f-tab1.png")

    browser.close()

print("done")
