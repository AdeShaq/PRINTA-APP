import re
import time
from playwright.sync_api import sync_playwright, Page, expect

def run(playwright):
    """
    This script performs a definitive end-to-end test of the authentication flow
    to confirm the critical session and loading bugs are resolved.
    """
    browser = playwright.chromium.launch(headless=True)
    context = browser.new_context()
    page = context.new_page()

    # Use a unique email for each run to avoid "user already exists" errors
    unique_email = f"final-test-{int(time.time())}@example.com"
    password = "password123"

    try:
        print("--- Verification Step 1: Sign-Up ---")
        page.goto("http://localhost:5173/", timeout=60000)

        # This is the critical missing step from previous tests.
        print("  - Clicking 'Create Account' to reveal the form...")
        page.get_by_role("button", name="Create Account").click()

        # Wait for the form to be visible before proceeding
        expect(page.get_by_label("Full Name")).to_be_visible(timeout=5000)
        print("  - Sign-up form is visible.")

        # Fill the form using the now-accessible labels
        page.get_by_label("Full Name").fill("Auth Flow Tester")
        page.get_by_label("Phone Number").fill("1231231234")
        page.get_by_label("Email Address").fill(unique_email)
        page.get_by_label("Password").fill(password)
        page.get_by_label("Business Address").fill("123 Main St")
        page.get_by_label("Address", exact=True).fill("Suite 100")
        page.get_by_label("Bank Name").fill("Test Bank")
        page.get_by_label("Account Number").fill("1234567890")

        page.get_by_role("button", name="Create Account").click()

        # Verify successful login and redirection
        print("  - Verifying redirection to dashboard...")
        expect(page).to_have_url(re.compile(r'/#/dashboard$'), timeout=15000)
        expect(page.get_by_role("heading", name="Dashboard")).to_be_visible()
        page.screenshot(path="jules-scratch/verification/1_signup_success.png")
        print("  - [PASS] Sign-up successful.")

        # --- Verification Step 2: Handle the User Tour ---
        print("\n--- Verification Step 2: Handle the default User Tour ---")
        # The default tour appears for new users. We must close it to proceed.
        tour_close_button = page.locator('button[aria-label="Close Tour"]')
        expect(tour_close_button).to_be_visible(timeout=5000)
        tour_close_button.click()
        expect(tour_close_button).not_to_be_visible()
        page.screenshot(path="jules-scratch/verification/2_tour_closed.png")
        print("  - [PASS] Default tour closed successfully.")

        # --- Verification Step 3: Sign Out ---
        print("\n--- Verification Step 3: Sign Out ---")
        page.get_by_role("button", name="Sign Out").click()
        expect(page.get_by_role("button", name="Create Account")).to_be_visible(timeout=10000)
        print("  - [PASS] Sign-out successful.")

        # --- Verification Step 4: Sign In ---
        print("\n--- Verification Step 4: Sign In ---")
        page.get_by_role("button", name="Sign In").click()
        page.get_by_label("Email address").fill(unique_email)
        page.get_by_label("Password").fill(password)
        page.get_by_role("button", name="Sign In").click()

        # Verify successful login and redirection
        expect(page).to_have_url(re.compile(r'/#/dashboard$'), timeout=15000)
        expect(page.get_by_role("heading", name="Dashboard")).to_be_visible()
        page.screenshot(path="jules-scratch/verification/3_signin_success.png")
        print("  - [PASS] Sign-in successful. Session and loading bugs are fixed.")

        print("\n✅ All core bug fix verification steps passed!")

    finally:
        context.close()
        browser.close()

if __name__ == "__main__":
    with sync_playwright() as p:
        run(p)