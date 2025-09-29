import time
from playwright.sync_api import sync_playwright, Page, expect

def run(playwright):
    """A simple script to navigate to the page and take a screenshot."""
    browser = playwright.chromium.launch(headless=True)
    context = browser.new_context()
    page = context.new_page()

    try:
        print("--- Verifying Page Load ---")
        page.goto("http://localhost:5173/", timeout=60000)

        # Wait for a few seconds to ensure the splash screen is gone and the page is settled.
        print("  - Waiting for page to settle...")
        time.sleep(5)

        print("  - Taking screenshot...")
        page.screenshot(path="jules-scratch/verification/diagnostic_screenshot.png")
        print("  - Screenshot taken.")

        print("\n✅ Diagnostic script completed.")

    finally:
        context.close()
        browser.close()

if __name__ == "__main__":
    with sync_playwright() as p:
        run(p)