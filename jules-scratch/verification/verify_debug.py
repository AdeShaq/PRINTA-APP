import time
from playwright.sync_api import sync_playwright, expect

def run(playwright):
    browser = playwright.chromium.launch(headless=True)
    context = browser.new_context()
    page = context.new_page()

    # Generate unique credentials for this test run
    timestamp = int(time.time())
    email = f"final_user_{timestamp}@test.com"
    password = "password123"
    customer_name_for_upload = "Ada Lovelace"

    try:
        print("Script started.")
        # --- 1. Sign Up a New User ---
        print("Navigating to home page...")
        page.goto("http://localhost:5173/")

        print("Clicking 'Create Account' button...")
        page.get_by_role("button", name="Create Account").click()

        print("Expecting 'Create your Account' heading...")
        expect(page.get_by_role("heading", name="Create your Account")).to_be_visible()

        print("Filling out sign-up form...")
        page.get_by_label("Full Name").fill("Final Test Printer")
        page.get_by_label("Phone Number").fill("1122334455")
        page.get_by_label("Email Address").fill(email)
        page.locator('#password-signup').fill(password)
        page.locator('#confirm-password-signup').fill(password)
        page.get_by_label("Business Address").fill("789 Final Street")
        page.get_by_label("Bank Name").fill("Final Bank")
        page.get_by_label("Account Number").fill("1122334455")

        print("Submitting sign-up form...")
        page.get_by_role("button", name="Create Account").click()

        # --- 2. Dashboard Verification ---
        print("Expecting dashboard page to be visible...")
        dashboard_page = page.locator('[data-testid="dashboard-page"]')
        expect(dashboard_page).to_be_visible(timeout=15000)

        print("Handling user tour...")
        tour_skip_button = page.get_by_role("button", name="Skip")
        expect(tour_skip_button).to_be_visible(timeout=5000)
        tour_skip_button.click()

        print("Verifying 'Save' button is gone...")
        expect(page.locator('[aria-label*="Save job"]')).to_have_count(0)

        print("Toggling dark mode...")
        page.get_by_role("button", name="Toggle theme").click()
        time.sleep(0.5)
        expect(page.locator('html')).to_have_class('dark')

        print("Taking dashboard screenshot...")
        page.screenshot(path="jules-scratch/verification/01_dashboard_dark_final.png")

        print("Getting printer ID from data attribute...")
        printer_id = dashboard_page.get_attribute("data-user-id")
        expect(printer_id).not_to_be_null()
        print(f"Printer ID found: {printer_id}")

        # --- 3. Customer Page Verification ---
        print("Navigating to customer page...")
        page.goto(f"http://localhost:5173/#/p/{printer_id}")

        print("Verifying file input is disabled...")
        file_input = page.locator('input[type="file"]')
        expect(file_input).to_be_disabled()

        print("Filling customer name...")
        page.get_by_label("Your Name").fill(customer_name_for_upload)

        print("Verifying file input is enabled...")
        expect(file_input).to_be_enabled()

        print("Testing copy account number toast...")
        page.get_by_role("button", name="Copy account number").click()
        expect(page.locator('div[role="status"]:has-text("Account number copied to clipboard.")')).to_be_visible()

        print("Taking customer page screenshot...")
        page.screenshot(path="jules-scratch/verification/02_customer_page_toast.png")

        # --- 4. Logout and Login Verification ---
        print("Navigating back to dashboard to log out...")
        page.goto("http://localhost:5173/")

        print("Expecting dashboard to be visible for logout...")
        expect(page.get_by_role("heading", name="Dashboard")).to_be_visible(timeout=10000)

        print("Clicking 'Sign Out'...")
        page.get_by_role("button", name="Sign Out").click()

        print("Verifying theme persistence on auth page...")
        expect(page.get_by_role("button", name="Sign In")).to_be_visible(timeout=10000)
        expect(page.locator('html')).to_have_class('dark')

        print("Logging back in...")
        page.get_by_role("button", name="Sign In").click()
        page.get_by_label("Email Address").fill(email)
        page.locator('#password-signin').fill(password)
        page.get_by_role("button", name="Sign In").click()

        print("Expecting dashboard after re-login...")
        expect(page.get_by_role("heading", name="Dashboard")).to_be_visible(timeout=10000)

        print("Verification script completed successfully.")

    except Exception as e:
        print(f"An error occurred: {e}")
        page.screenshot(path="jules-scratch/verification/error.png")

    finally:
        print("Closing browser.")
        browser.close()

with sync_playwright() as playwright:
    run(playwright)