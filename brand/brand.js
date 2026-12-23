// One brand, one file. The guidelines pages and the mockups read everything from here.
export const B = {
  name: "PRINTA",
  what: "Send files from your phone to the print shop. Pay, then pick up.",
  domain: "printa-app.vercel.app",
  // The one idea that everything comes from.
  idea: "Every job starts with a scan.",
  ideaMore: "The PRINTA tile is the corner square of a QR code with our P inside it. On every counter poster, three tiles become the corners of the code, so the logo is the thing people scan.",
  // The mark is the logo already on the site: an ink tile, rounded like a QR corner, with the blue P.
  // tile and p are drawn in two colours; mark is the one-colour version with the P cut out of the tile.
  tile: "M23 0H77A23 23 0 0 1 100 23V77A23 23 0 0 1 77 100H23A23 23 0 0 1 0 77V23A23 23 0 0 1 23 0Z",
  p: "M35 25H53.33C60.7 25 66.67 30.97 66.67 38.33C66.67 45.7 60.7 51.67 53.33 51.67H45V75H35Z",
  get mark() { return this.tile + " " + this.p; },
  // How the idea becomes the mark: a QR corner, filled in, with the P put in.
  steps: [
    "M23 0H77A23 23 0 0 1 100 23V77A23 23 0 0 1 77 100H23A23 23 0 0 1 0 77V23A23 23 0 0 1 23 0Z M25 14H75A11 11 0 0 1 86 25V75A11 11 0 0 1 75 86H25A11 11 0 0 1 14 75V25A11 11 0 0 1 25 14Z M36 29H64A7 7 0 0 1 71 36V64A7 7 0 0 1 64 71H36A7 7 0 0 1 29 64V36A7 7 0 0 1 36 29Z",
    "M23 0H77A23 23 0 0 1 100 23V77A23 23 0 0 1 77 100H23A23 23 0 0 1 0 77V23A23 23 0 0 1 23 0Z",
  ],
  stepNames: ["A QR corner", "Filled in", "With our P"],
  // share: how much of a layout each colour takes. They add up to 100. on: the colour of type on top.
  colours: [
    { name: "Ink", hex: "#0A1024", share: 45, on: "#E8ECF1", use: "Grounds, type, the tile. Toner black with blue in it.", from: "The app's dark mode and a fresh toner cartridge" },
    { name: "Scan blue", hex: "#2563EB", share: 25, on: "#FFFFFF", use: "The P, buttons, loud posters.", from: "The app's accent and the glow of a scanner bar" },
    { name: "Paper", hex: "#E8ECF1", share: 25, on: "#0A1024", use: "Quiet pages. Our white: a sheet of 80 gsm, never pure white.", from: "The app's dimmed light mode, A4 under shop lights" },
    { name: "Canary", hex: "#FFD23F", share: 5, on: "#0A1024", use: "One thing per layout: a price, a code, a sticker.", from: "Canary copy paper and the yellow danfo outside the shop" },
  ],
  type: [
    { font: "Display", name: "Space Grotesk", weight: 600, tracking: -0.04, use: "Headlines, the name, posters. Five words or fewer.", sample: "Scan. Send. Pick up." },
    { font: "Mono", name: "JetBrains Mono", weight: 500, tracking: 0, use: "Shop codes, prices, times, pickup passes. Anything a person reads out loud at the counter.", sample: "K7P-29Q  ·  ₦1,200  ·  Ready 2:40pm" },
    { font: "Text", name: "Space Grotesk", weight: 400, tracking: -0.01, use: "Everything else. Sentence case." },
  ],
  voiceRule: "Talk like the best attendant at the counter: quick, exact, and with a price, a time or a code in the line when there is one.",
  voice: [
    ["Payment arrives", "Paid. You're next.", "Your transaction was successful"],
    ["Job is ready", "Ready at the counter. Code K7P-29Q.", "Your order status has been updated"],
    ["Shop is closed", "Closed till 8am. Your file waits.", "Service currently unavailable"],
    ["File expired", "Files clear after 24 hours. Send it again.", "Error: resource not found"],
    ["Poster line", "No more “send am to my WhatsApp”.", "Seamless printing solutions"],
  ],
  // Lines for posters and social, each with who it is for.
  lines: [
    { head: "Scan. Send.\nPick up.", sub: "Print from your phone at this shop.", for: "Counter poster" },
    { head: "No more “send am\nto my WhatsApp”.", sub: "Send your file straight to the shop's queue.", for: "Students" },
    { head: "Your files.\nNot your chats.", sub: "Every job in one queue, paid before you print.", for: "Shop owners" },
    { head: "Project season?\nSend it once.", sub: "Upload tonight. Bound copies at 9am.", for: "Final years" },
  ],
  poster: ["Scan. Send.", "Pick up."],
  shopCode: "K7P-29Q",
};
