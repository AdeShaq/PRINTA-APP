import re
import time
from playwright.sync_api import sync_playwright, Page, expect

def run(playwright):
    """Runs a targeted test of the authentication flow."""
    browser = playwright.chromium.launch(headless=True)
    context = browser.new_context()
    page = context.new_page()

    # Use a unique email for each run to avoid "user already exists" errors
    unique_email = f"test-auth-flow-{int(time.time())}@example.com"
    password = "password123"

    try:
        print("--- Verifying Authentication Flow ---")

        # Step 1: Sign Up
        print("  - Step 1: Signing up a new user...")
        page.goto("http://localhost:5173/")
        page.get_by_role("button", name="Create Account").click()

        # Fill the form
        page.get_by_label("Full Name").fill("Auth Flow Tester")
        page.get_by_label("Phone Number").fill("1231231234")
        page.get_by_label("Email Address").fill(unique_email)
        page.get_by_label("Password").fill(password)
        page.get_by_label("Business Address").fill("123 Main St")
        # Note: The second 'Address' field should not exist in the base code.
        page.get_by_label("Bank Name").fill("Test Bank")
        page.get_by_label("Account Number").fill("1234567890")

        page.get_by_role("button", name="Create Account").click()

        # Verify successful login and redirection
        expect(page).to_have_url(re.compile(r'/#/dashboard$'), timeout=15000)
        expect(page.get_by_role("heading", name="Dashboard")).to_be_visible()
        print("  - [PASS] Sign-up successful.")

        # Step 2: Sign Out
        print("  - Step 2: Signing out...")
        page.get_by_role("button", name="Sign Out").click()
        expect(page.get_by_role("button", name="Create Account")).to_be_visible(timeout=10000)
        print("  - [PASS] Sign-out successful.")

        # Step 3: Sign In
        print("  - Step 3: Signing back in...")
        page.get_by_role("button", name="Sign In").click()
        page.get_by_label("Email address").fill(unique_email)
        page.get_by_label("Password").fill(password)
        page.get_by_role("button", name="Sign In").click()

        # Verify successful login and redirection
        expect(page).to_have_url(re.compile(r'/#/dashboard$'), timeout=15000)
        expect(page.get_by_role("heading", name="Dashboard")).to_be_visible()
        print("  - [PASS] Sign-in successful.")

        print("\n✅ Authentication flow test passed successfully!")

    finally:
        context.close()
        browser.close()

if __name__ == "__main__":
    with sync_playwright() as p:
        run(p)