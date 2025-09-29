import re
import time
from playwright.sync_api import sync_playwright, Page, expect

def run(playwright):
    """
    A targeted diagnostic script to find the exact error during the sign-up process.
    """
    browser = playwright.chromium.launch(headless=True)
    context = browser.new_context()
    page = context.new_page()

    unique_email = f"diagnostic-test-{int(time.time())}@example.com"
    password = "password123"

    try:
        print("--- Running Sign-Up Diagnostic ---")

        page.goto("http://localhost:5173/", timeout=60000)
        page.get_by_role("button", name="Create Account").click()

        expect(page.get_by_label("Full Name")).to_be_visible(timeout=5000)
        print("  - Sign-up form is visible.")

        # Fill the form with valid data
        page.get_by_label("Full Name").fill("Diagnostic User")
        page.get_by_label("Phone Number").fill("1234567890")
        page.get_by_label("Email Address").fill(unique_email)
        page.get_by_label("Password").fill(password)
        page.get_by_label("Business Address").fill("123 Diagnostic Ave")
        page.get_by_label("Address", exact=True).fill("Suite 101")
        page.get_by_label("Bank Name").fill("Diagnostic Bank")
        page.get_by_label("Account Number").fill("0987654321")

        page.get_by_role("button", name="Create Account").click()

        try:
            # Expect a successful redirection
            expect(page).to_have_url(re.compile(r'/#/dashboard$'), timeout=15000)
            print("\n✅ [SUCCESS] Sign-up and redirection successful!")
            page.screenshot(path="jules-scratch/verification/diagnostic_success.png")

        except Exception as e:
            # If redirection fails, find and print the error message from the page
            print("\n❌ [FAILURE] Redirection failed. Analyzing the page for errors...")
            page.screenshot(path="jules-scratch/verification/diagnostic_failure.png")

            error_element = page.locator("p.text-red-600")
            if error_element.is_visible():
                error_text = error_element.inner_text()
                print(f"  - Visible Error Message: '{error_text}'")
            else:
                print("  - No visible error message found on the page.")

            # Re-raise the original exception to still fail the test
            raise e

    finally:
        context.close()
        browser.close()

if __name__ == "__main__":
    with sync_playwright() as p:
        run(p)