# PRINTA

**Scan, upload, print. Files and payment details reach the print shop in one go.**

Every print job hits the same wall: files arrive over WhatsApp as compressed screenshots, proof of payment gets lost in the chat, and there's endless back-and-forth about formats and quotes. PRINTA cuts out everything between "I need this printed" and "Your order is ready."

**Live:** [printa-app.vercel.app](https://printa-app.vercel.app) · **Status:** live, V1

![A customer sending files to a print shop through PRINTA](docs/screenshots/customer-cover.webp)

## How it works

1. A print shop signs up once with its business and bank details and gets its own QR code.
2. The shop prints the QR code as a poster for the counter or the door.
3. A customer scans it, types their name and uploads their files in their original quality. The shop's account details are right there to pay.
4. The job lands on the shop's dashboard, ready to print.

## What it does

**For print shops**
- A personal QR code, downloadable as an image or a ready-to-print PDF poster.
- One dashboard for every job, with search, pending and completed filters, and bulk complete.
- Save, download, print or share each job's files.
- Files expire after 24 hours, with a countdown on each job, so customer files don't linger.
- A guided tour on first sign-in.

**For customers**
- No app and no account: scan, name, upload.
- Send several files at once (PDF, Word documents, images), with live upload progress.
- Copy the shop's account number, or open your bank app to pay, from the same screen.

| Shop sign-up | Customer upload on a phone |
| --- | --- |
| ![Shop sign-up](docs/screenshots/signup-desk.webp) | ![Customer upload on a phone](docs/screenshots/customer-mobile.webp) |

## Built with

React, TypeScript and Appwrite.

## Rights

© Shadrach Adejare ([XENODESIGNS](https://xenodesigns-portfolio.vercel.app)). All rights reserved.

This repository is shared so the work can be seen. It is not open source: the code, design and content may not be copied, modified, redistributed or deployed, in whole or in part, without written permission. For enquiries, email xenodesigns1@gmail.com.
