# PRINTA

PRINTA lets customers send files to Nigerian print shops by scanning a QR code.
Printers get a real-time dashboard of incoming jobs; customers get the shop's
payment details and a job reference to use as their transfer description.

## How it works

- **Printers** sign up, confirm their email and print their QR code poster.
- **Customers** scan the code, upload files (PDF, Office, images, text), choose
  copies and colour, and receive a reference such as `PR-7K3F9Q`. They can see
  their job's status (received, payment confirmed, ready) on the same page.
- **Files are private and temporary:** only the chosen printer can open them,
  and they are deleted automatically after 24 hours (7 days if the printer
  saves the job for a reprint).

## Stack

- React 19 + TypeScript + Vite + Tailwind CSS, deployed on Vercel.
- Appwrite Cloud: auth (email/password for printers, anonymous sessions for
  customers), database, storage and four Functions in `functions/`:
  - `submit-job`: validates uploads (ownership, size, real file type, rate
    limits) and creates jobs with per-row permissions;
  - `save-profile`: validates and writes printer profiles;
  - `delete-account`: erases an account and all its data;
  - `cleanup`: hourly retention enforcement.

## Development

```bash
npm ci
```

```bash
npm run dev
```

```bash
npm run check   # typecheck, tests, dependency audit, production build
```

Configuration defaults live in `shared/config.js`; override them with
`.env.local` (see `.env.example`). None of them are secrets.

## Docs

- [SETUP.md](SETUP.md): backend provisioning, console settings, upgrade/migration steps.
- [SECURITY.md](SECURITY.md): threat model, data inventory, privacy rights, reporting.
- Terms of Service and Privacy Policy: `/#/terms` and `/#/privacy` in the app
  (business details to fill in: `services/legal.ts`).
