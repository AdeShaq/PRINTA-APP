# Security and privacy

## Reporting a vulnerability

Please email the security contact listed in `services/legal.ts` (support email)
rather than opening a public issue. Include steps to reproduce. We aim to
acknowledge within 3 working days.

## Threat model (summary)

| Asset | Threat | Control |
|---|---|---|
| Customers' documents (may contain IDs, CVs, certificates) | Read by anyone with a link; read by other printers | Bucket has no public read. Each file is readable only by the uploading session, then (after `submit-job`) only by the printer it was sent to. Printers download with a 15-minute JWT, not a public URL. |
| Customers' money | Payment details swapped via a crafted link or fake QR code | QR codes carry only the printer ID; the upload page always loads bank details from the server. Customers are shown the account name to check in their bank app, and warned if details changed in the last 72 hours. |
| Payment details integrity | Account takeover → bank details changed | Profiles are written only by `save-profile` (server-side validation, bank allowlist, 10-digit NUBAN). Changes are timestamped and shown to customers. Session alerts, password policy and "sign out on all devices" are available. |
| Job records | Created, read or altered by others | Tables have no table-level permissions; rows are created only by `submit-job` with per-row permissions (printer: read/update/delete; submitter: read). |
| Service availability / cost | Upload spam, storage abuse | Anonymous sessions (Appwrite rate limits session creation); per-session, per-IP (salted hash) and per-printer limits in `submit-job`; 25 MB and 10-file caps; orphan uploads deleted after 2 h. |
| Printers' devices | Malicious files (scripts, malware) | Extension allowlist (no HTML/SVG), real content type checked from magic bytes, filenames sanitised, antivirus on the bucket where available. Printing uses same-origin blob URLs. |
| Personal data generally | Kept longer than needed | Hourly `cleanup` function enforces retention from `$createdAt` (24 h, 7 days if saved), deletes orphan files and stale anonymous accounts. |

## Data inventory

| Data | Class | Where | Retention |
|---|---|---|---|
| Printer email, phone, address, terms acceptance | PII | `printers` (owner-read only) | Until account deletion |
| Business name, address, bank, account number/name, prices | PII (published by the printer) | `printer_public` (public read) | Until changed / account deletion |
| Customer files | Potentially sensitive PII | Uploads bucket (encrypted) | 24 h; max 7 days if saved |
| Customer name, notes, options, reference | PII | `jobs` | Same as files |
| Salted IP hash | Pseudonymous | `jobs.ipHash` | Same as files |
| Anonymous session user | Pseudonymous | Appwrite users | 7 days |

## Data-subject rights (NDPA 2023 / GDPR)

- **Access / portability:** dashboard → Edit profile → Export (JSON).
- **Rectification:** dashboard → Edit profile.
- **Erasure:** dashboard → Edit profile → Delete my account (`delete-account`
  function deletes jobs, files, profiles and the user). Customers' data expires
  automatically; manual requests go to the privacy email.
- **Breach notification:** notify the Nigeria Data Protection Commission within
  72 hours of becoming aware of a breach likely to risk individuals' rights, and
  affected individuals without undue delay (NDPA s.40).

## Engineering rules

- Never put an Appwrite API key in client code or a `VITE_` variable. Functions
  use the per-execution dynamic key; `npm run provision` reads a key from the
  environment only.
- Validate on the server. `shared/validation.js` is the single source of rules;
  the browser copy is for user feedback only.
- Keep the CSP in `vercel.json` strict; do not add `unsafe-eval` or new hosts
  without review.
- Run `npm run check` before releasing; CI runs it on every push. Dependabot
  opens weekly dependency updates.
