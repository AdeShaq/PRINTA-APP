# PRINTA brand identity

**Idea:** every job starts with a scan. The logo is the one already in the app: an ink tile, rounded like a QR code's corner square, with the blue P. On every counter poster the code's corners are drawn as tiles and the centre carries the P, so the logo is the thing people scan.

| What | Where |
| --- | --- |
| Guidelines book (19 pages) | `PRINTA-brand-guidelines.pdf`, pages as PNG in `pages/` |
| Logo files | `logo/`: tile on light, tile on ink, one-colour ink and white, lockups |
| Mockups (renders, not photos) | `mockups/`: counter poster, stickers, phone and pickup pass, campus wall, shop sign, mug |
| Social | `social/feed/` 8 posts (1080 x 1350) in posting order, mixing generated photography with 3D-illustrated posts (files ending `-3d`); `social/stories/` 2 stories (1080 x 1920) |
| Print | `print/PRINTA-counter-poster-A4.png`, with the real, tested QR |
| Source | `photo/` (`photo.js`, images in `photo/img/`) for the photo pieces; `campaign/` (`mix.html`, `objects.js`, `printa.js`) for the 3D-illustrated posts |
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
# 3D posts: run inside campaign/ with K = the campaign-art skill's scripts folder
node $K/render.mjs still mix.html --at 100,101,102 --size 1080x1350 --out out/mix
# social and print: run inside photo/
node $S/render.mjs still post.html --at 100,101,102,103,104 --size 1080x1350 --out out/post
node $S/render.mjs still story.html --at 100,101 --size 1080x1920 --out out/story
node $S/render.mjs still print.html --at 100 --size 2480x3508 --out out/print
```

## Before anything goes to a printer
These are screen files. A printer needs bleed (usually 3 mm), dielines for round stickers, and CMYK or spot colours matched to these hex values. Ask them for a proof. `K7P-29Q` and `Final_Project_Ch3.pdf` are sample values, not a real shop or customer.

## About the images
The photos and renders in `photo/img/` were generated with Unicorn Studio's image model (1K resolution). The people, shops and objects in them are illustrative, not real customers or a real shop. At A4 the photo area is upscaled about 2.8 times and looks soft up close; the type, logo and QR are sharp because they are set in code. For large prints, regenerate the images at a higher resolution or use real photography.
