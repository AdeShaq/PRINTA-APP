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
        # --- 1. Sign Up a New User ---
        page.goto("http://localhost:5173/")
        page.get_by_role("button", name="Create Account").click()

        expect(page.get_by_role("heading", name="Create your Account")).to_be_visible()
        page.get_by_label("Full Name").fill("Final Test Printer")
        page.get_by_label("Phone Number").fill("1122334455")
        page.get_by_label("Email Address").fill(email)
        # Use specific locators for password fields
        page.locator('#password-signup').fill(password)
        page.locator('#confirm-password-signup').fill(password)
        page.get_by_label("Business Address").fill("789 Final Street")
        page.get_by_label("Bank Name").fill("Final Bank")
        page.get_by_label("Account Number").fill("1122334455")

        page.get_by_role("button", name="Create Account").click()

        # --- 2. Dashboard Verification ---
        dashboard_page = page.locator('[data-testid="dashboard-page"]')
        expect(dashboard_page).to_be_visible(timeout=15000)

        # Handle the first-time user tour
        tour_skip_button = page.get_by_role("button", name="Skip")
        expect(tour_skip_button).to_be_visible(timeout=5000)
        tour_skip_button.click()

        # Verify the "Save" button is gone
        expect(page.locator('[aria-label*="Save job"]')).to_have_count(0)

        # Toggle to dark mode and verify header time visibility
        page.get_by_role("button", name="Toggle theme").click()
        time.sleep(0.5)
        expect(page.locator('html')).to_have_class('dark')
        page.screenshot(path="jules-scratch/verification/01_dashboard_dark_final.png")

        # Get the new printer's user ID
        printer_id = dashboard_page.get_attribute("data-user-id")
        expect(printer_id).not_to_be_null()

        # --- 3. Customer Page Verification ---
        page.goto(f"http://localhost:5173/#/p/{printer_id}")

        # Verify file input is disabled initially
        file_input = page.locator('input[type="file"]')
        expect(file_input).to_be_disabled()

        page.get_by_label("Your Name").fill(customer_name_for_upload)
        expect(file_input).to_be_enabled()

        page.get_by_role("button", name="Copy account number").click()
        expect(page.locator('div[role="status"]:has-text("Account number copied to clipboard.")')).to_be_visible()
        page.screenshot(path="jules-scratch/verification/02_customer_page_toast.png")

        # --- 4. Logout and Login Verification ---
        page.goto("http://localhost:5173/")
        expect(page.get_by_role("heading", name="Dashboard")).to_be_visible(timeout=10000)
        page.get_by_role("button", name="Sign Out").click()

        expect(page.get_by_role("button", name="Sign In")).to_be_visible(timeout=10000)
        expect(page.locator('html')).to_have_class('dark')

        page.get_by_role("button", name="Sign In").click()
        # Use specific locator for login password field
        page.get_by_label("Email Address").fill(email)
        page.locator('#password-signin').fill(password)
        page.get_by_role("button", name="Sign In").click()

        expect(page.get_by_role("heading", name="Dashboard")).to_be_visible(timeout=10000)
        print("Verification script completed successfully.")

    except Exception as e:
        print(f"An error occurred: {e}")
        page.screenshot(path="jules-scratch/verification/error.png")

    finally:
        browser.close()

with sync_playwright() as playwright:
    run(playwright)