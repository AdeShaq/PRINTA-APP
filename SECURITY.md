# Security and privacy

## Reporting a vulnerability

Email the support address in `services/legal.ts` rather than opening a public issue.

## How access works

| Who | How they prove it | What they can do |
|---|---|---|
| Customer | Anonymous Appwrite session (no account) | Upload files privately, then submit jobs, identity photos and receipts through the `api` function (`customer` scope). Read only their own jobs and payment requests. |
| Printer | Email + password | Read their own profile, jobs and receipts; update job status/verification; everything else (profile changes, payment requests and confirmations, appeals, account deletion) through `api` (`printer` scope). |
| Staff admin | Name + 6-digit access code, checked by `api` (`admin` scope), rate limited (5 failures / 15 min per network) | A real Appwrite session on a dedicated `adm_…` user. Only the actions their code's permissions allow. Codes are stored as an HMAC (secret pepper), shown once at creation. |
| Master admin | Email + password of an Appwrite account labelled `admin` + `master` | Everything, including access codes. |

No admin credential or admin flag lives in the browser: every admin action is checked and audit-logged on the server.

## Data rules

- Tables have **no table-level access** (row security only), except `admin_broadcasts` (readable by signed-in users). Rows get per-row permissions when the server creates them.
- The uploads bucket is private: anyone signed in may upload, nobody can list or read others' files. Each file is readable only by its uploader until the server hands it to the printer it was sent to. Files are fetched with a 15-minute JWT, never a public link.
- Every upload is checked server-side: owner, age (< 1 h), size (≤ 25 MB), extension allowlist and **real content type** (magic bytes). HTML/SVG are refused. Photo metadata (e.g. GPS) is stripped.
- Payment details shown to customers always come from the server (`printer_public`), never from the URL. Customers see the account name and a warning if bank details changed in the last 72 h.
- Profiles are written only by the server: bank allowlist, 10-digit account number, phone format; printers cannot change their own status or printer code.

## Retention (enforced hourly by the `cleanup` function)

| Data | Kept |
|---|---|
| Jobs, files, identity photos, pickup codes | 24 h after upload |
| Receipt images | 7 days; payment records 90 days |
| Uploads never submitted | 2 h |
| Anonymous customer sessions | 30 days without use |
| Audit log | 365 days |

## Data-subject rights (NDPA 2023)

Printers: edit profile, **Export** and **Delete my account** (deletes jobs, receipts, files, profiles and the user). Customers: data expires on the schedule above; other requests by email. Breaches likely to risk individuals are notified to the NDPC within 72 hours.

## Engineering rules

- Never put an Appwrite API key in client code or a `VITE_` variable. Functions use the per-execution dynamic key.
- `shared/validation.js` is the single source of validation rules; run `npm run sync:functions` after editing it.
- Keep the CSP in `vercel.json` strict. Run `npm run check` before releasing.

## Password and sign-in protection

| Layer | What it does |
| --- | --- |
| Appwrite firewall | Max 20 email/password sign-in attempts per network per 10 minutes, and 5 password-reset requests per 15 minutes (rules `rl-password-signin`, `rl-password-recovery`). Over the limit the server answers 429. |
| Admin login function | Locks a name or email after repeated failures for 15 minutes, and logs every failure to the audit log. |
| Device guard (`services/authGuard.ts`) | After 5 wrong passwords on a device, sign-in pauses for 30 s, then 1, 2, 5 and 15 minutes. Errors never say whether the email or the password was wrong. |
| Password policy | At least 8 characters, not one of the 10,000 most common passwords, no name/email/phone in it, not one of the last 5 used, and not in a known data breach (Have I Been Pwned, k-anonymity). Sign-in with a breached password is refused until it is reset. |
| Sessions | Expire after 30 days, at most 5 signed-in devices per account, an email alert on each new sign-in, and all sessions end when the password changes. |
| Attack surface | GraphQL is turned off; only REST and realtime are open. |
