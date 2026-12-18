# Setting up and upgrading the PRINTA backend

PRINTA runs on Appwrite Cloud (project `68bdcae500280a7b05b9`, Frankfurt). The
web app is a static Vite build deployed on Vercel. This guide is the order to
follow for a new project or when upgrading an existing one to this version.

> **Upgrading from the previous version?** Do every step, in order, in one
> sitting. Between step 2 and step 4, printers cannot see older jobs, because
> step 2 removes the old open table permissions and step 4 adds per-job
> permissions. Old QR codes keep working: they contain the printer ID, and the
> account details they used to carry are now ignored.

## 1. Console-only settings

In the Appwrite console for the project:

1. **Auth → Settings → Auth methods:** enable *Email/Password* and *Anonymous*
   (customers get an anonymous session; it has no personal data and is deleted
   after 7 days by the cleanup function). Disable methods you do not use.
2. **Auth → Security:**
   - *Password dictionary*: on (blocks the most common passwords).
   - *Password history*: 5.
   - *Personal data check*: on (blocks passwords containing name/email/phone).
   - *Session limit*: 10. *Session length*: 30 days or shorter.
   - *Session alerts*: on (emails printers when a new device signs in).
3. **Overview → Platforms:** keep only the Web platforms you actually use, e.g.
   your Vercel production domain and `localhost`. Remove any stray hostnames:
   this list controls CORS and which URLs email links may redirect to.
4. **Messaging/SMTP (recommended):** configure your own SMTP sender and
   customise the verification and password-recovery email templates with your
   brand, so emails do not come from a generic Appwrite address.

## 2. Tables, bucket and functions

Create a temporary server API key (**Overview → Integrations → API keys**,
all scopes is fine for this one-off), then from the repo root:

```bash
npm ci
```

```bash
APPWRITE_API_KEY=<your key> npm run provision
```

This is safe to re-run. It:

- creates the `printer_public` table and adds the new columns and indexes to
  `printers` and `jobs` (never deletes columns or rows);
- turns on row security and removes all table-level permissions, so access is
  decided per row;
- locks down the uploads bucket: authenticated sessions may upload, nobody can
  read except through per-file permissions, 25 MB limit, document/image
  extensions only, encryption, and antivirus where your plan supports it;
- creates/updates the four functions (`submit-job`, `save-profile`,
  `delete-account`, `cleanup`) with least-privilege scopes, generates the
  secret `IP_HASH_SALT` variable, and deploys the code in `functions/`.

**Delete the API key afterwards.** Never commit it or put it in a `VITE_`
variable.

Wait until all four functions show an active, ready deployment under
**Functions** in the console.

## 3. One-off migration (upgrades only)

In the console open **Functions → cleanup → Executions → Execute now**, set the
body to:

```json
{"mode":"migrate"}
```

and run it. It adds per-row permissions to existing jobs, makes existing files
readable only by their printer (previously anyone with the link could open
them), and makes legacy profile rows owner-read-only.

Existing printers will see a **"Finish setting up your profile"** form the next
time they sign in: they must choose their bank from the list, enter their
account name and accept the Terms. This moves their profile to the new secure
storage and makes their page visible to customers again. Until they do it,
customers scanning their code see "Printer not found". Printers who have not
confirmed their email also need to do so before they can receive files.

## 4. Deploy the web app

Vercel picks up `vercel.json` (build command, security headers). If you serve
the app from another host, copy the headers from `vercel.json`. The CSP allows
connections only to `fra.cloud.appwrite.io`: update it if the endpoint changes.

## 5. Before launch

- Fill in the business details in `services/legal.ts` (legal entity name, CAC
  number, address, support and privacy emails, DPO, dispute venue). The Terms
  and Privacy pages show a "Draft" banner until every placeholder is filled.
- Have the Terms of Service and Privacy Policy reviewed by a Nigerian lawyer.
- Decide whether PRINTA must register with the Nigeria Data Protection
  Commission as a data controller of major importance (depends on the number
  of data subjects; review annually).
- Run `npm run check` (typecheck, tests, audit, build).

## Day-to-day

- `npm run dev` runs the app locally against the live Appwrite project.
- After editing `shared/` or `functions/_lib/`, run `npm run sync:functions`
  (tests fail if the copies drift), then redeploy functions with
  `APPWRITE_API_KEY=… npm run provision -- --only=functions`.
- Function logs: **Functions → (function) → Executions**. Cleanup runs hourly at
  minute 17.
