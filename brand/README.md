# PRINTA brand identity

**Idea:** every job starts with a scan. The logo is the one already in the app: an ink tile, rounded like a QR code's corner square, with the blue P. On every counter poster the code's corners are drawn as tiles and the centre carries the P, so the logo is the thing people scan.

| What | Where |
| --- | --- |
| Guidelines book (19 pages) | `PRINTA-brand-guidelines.pdf`, pages as PNG in `pages/` |
| Logo files | `logo/`: tile on light, tile on ink, one-colour ink and white, lockups |
| Mockups (renders, not photos) | `mockups/`: counter poster, stickers, phone and pickup pass, campus wall, shop sign, mug |
| Campaign: carousel | `social/feed/` 4 slides, 1080 x 1350, cut from one scene so the job ticket runs across the swipe |
| Campaign: stories | `social/stories/` 1080 x 1920 |
| Posters for print | `print/`: counter poster (with the real QR) and campus poster, A4 at 300 dpi |
| Campaign source | `campaign/` (`system.md`, `objects.js`, `printa.js`; feed, story and poster pages) |
| Every value | `brand.js` (colours, type, voice, lines) |
| Fonts | `assets/`: Space Grotesk and JetBrains Mono, both SIL Open Font License |

## Rules in one breath
- The tile is ink. On an ink ground it turns paper. The P is always Scan blue `#2563EB`.
- Colour shares: Ink `#0A1024` 45, Scan blue 25, Paper `#E8ECF1` (our white) 25, Canary `#FFD23F` 5, used once per layout.
- Space Grotesk 600 for headlines, JetBrains Mono for codes, prices and times, Space Grotesk 400 for everything else.
- Voice: the best attendant at the counter. Quick, exact, a price, a time or a code in the line.

## The QR code
The branded code is real and was decoded in testing: it opens `https://printa-app.vercel.app/code`. Modules are small rounded squares; round dots failed the scan test, so do not use them. For a shop's own poster, generate its code with error correction H and test it on two phones before printing.

## Rebuild
Needs Node 22, Chrome and ffmpeg. `S` is the brand-identity skill's `scripts` folder.

```bash
node $S/render.mjs still guidelines.html --at 0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18 --size 1920x1080 --out pages
node $S/pdf.mjs "pages/t*.png" --out PRINTA-brand-guidelines.pdf
node $S/render.mjs still mockups.html --at 0,1,2,3,4,5 --size 1920x1200 --out mockups
# campaign: K is the campaign-art skill's scripts folder; run inside campaign/
node $K/render.mjs still feed.html --at 100,101,102,103 --size 1080x1350 --out out/feed
node $K/render.mjs still story.html --at 100,101 --size 1080x1920 --out out/story
node $K/render.mjs still poster.html --at 100,101 --size 2480x3508 --out out/poster
```

## Before anything goes to a printer
These are screen files. A printer needs bleed (usually 3 mm), dielines for round stickers, and CMYK or spot colours matched to these hex values. Ask them for a proof. `K7P-29Q` and `Final_Project_Ch3.pdf` are sample values, not a real shop or customer.
