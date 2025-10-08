from playwright.sync_api import sync_playwright, expect

def run_verification():
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page()

        # Go to the customer page with mock printer data in the URL
        printer_url = "http://localhost:5173/p/mock-printer-id?fullName=John's%20Prints&bankName=First%20Bank&accountNumber=1234567890&phoneNumber=1234567890"
        page.goto(printer_url)

        # Wait for the main content to be visible and take a screenshot of the initial "On-Site" view
        expect(page.get_by_text("John's Prints")).to_be_visible(timeout=10000)
        page.screenshot(path="jules-scratch/verification/01_onsite_view.png", full_page=True)

        # Click the "Remote" button
        page.get_by_role("button", name="Remote").click()

        # Wait for the "Job Description" label to be visible and scroll it into view
        job_description_label = page.get_by_label("Job Description")
        expect(job_description_label).to_be_visible()
        job_description_label.scroll_into_view_if_needed()

        # Ensure the call button is also visible and scroll it into view
        call_button = page.get_by_label("Call printer")
        expect(call_button).to_be_visible()
        call_button.scroll_into_view_if_needed()

        # Now take the full-page screenshot of the remote view
        page.screenshot(path="jules-scratch/verification/02_remote_view.png", full_page=True)

        # Click the "File History" tab and take a screenshot
        page.get_by_role("button", name="File History").click()
        expect(page.get_by_text("No File History")).to_be_visible()
        page.screenshot(path="jules-scratch/verification/03_file_history_view.png", full_page=True)

        # Click the "Scanned" tab and take a screenshot
        page.get_by_role("button", name="Scanned").click()
        # The printer we navigated to should be in the history
        expect(page.get_by_text("John's Prints")).to_be_visible()
        page.screenshot(path="jules-scratch/verification/04_scanned_history_view.png", full_page=True)

        browser.close()

if __name__ == "__main__":
    run_verification()