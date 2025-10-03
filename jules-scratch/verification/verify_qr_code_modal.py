import asyncio
from playwright.async_api import async_playwright, expect
import random
import string
import re

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        page = await browser.new_page()

        try:
            # 1. Navigate to the auth page
            await page.goto("http://localhost:5173/auth")

            # 2. Click "Create Account" to show the form
            await page.get_by_role("button", name="Create Account").first.click()

            # 3. Fill out the sign-up form
            await expect(page.get_by_label("Full Name")).to_be_visible()

            random_string = ''.join(random.choices(string.ascii_lowercase + string.digits, k=8))
            email = f"testuser_{random_string}@example.com"

            await page.get_by_label("Full Name").fill("Test User")
            await page.get_by_label("Phone Number").fill("1234567890")
            await page.get_by_label("Email Address").fill(email)
            await page.get_by_label("Password", exact=True).fill("password123")
            await page.get_by_label("Confirm Password").fill("password123")
            await page.get_by_label("Business Address").fill("123 Test Street")
            await page.get_by_label("Bank Name").select_option("Zenith Bank")
            await page.get_by_label("Account Number").fill("1234567890")

            # 4. Submit the form
            await page.get_by_role("button", name="Create Account").click()

            # 5. Wait for dashboard and open QR modal
            await expect(page.get_by_role("heading", name="Dashboard")).to_be_visible(timeout=10000)
            await page.get_by_role("button", name="My QR Code").click()
            await expect(page.locator('div[data-id="print-card"]')).to_be_visible()

            # 6. Click the "Download" button to trigger canvas rendering
            await page.get_by_role("button", name="Download").click()

            # 7. Wait for the debug image to be populated and take a screenshot of it
            debug_image = page.locator('img[data-id="debug-output"]')
            await expect(debug_image).to_have_attribute("src", re.compile(r"^data:image/png;base64,"), timeout=5000)
            await asyncio.sleep(1)
            await debug_image.screenshot(path="jules-scratch/verification/verification.png")

            print("Screenshot of the debug output image taken successfully.")

        except Exception as e:
            print(f"An error occurred: {e}")
            await page.screenshot(path="jules-scratch/verification/error.png")
        finally:
            await browser.close()

if __name__ == "__main__":
    asyncio.run(main())