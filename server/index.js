/* =====================================================================
   WONDERLA SCRAPER BACKEND (Node + Express + Playwright)
   - Opens public Wonderla pages in a headless browser, READ-ONLY.
   - Never logs in, fills forms, pays, or calls wonderla.com/api/ (robots.txt).
   - Saves every successful scrape to client/public/data/latest.json
     so the dashboard can show "Saved data" even when the scraper is off.
   - Also serves the built dashboard, so ONE address shows everything.
   ===================================================================== */
const express = require("express");
const cors = require("cors");
const path = require("path");
const fs = require("fs");
const { chromium } = require("playwright");

const app = express();
app.use(cors());

/* ---------- Settings ---------- */
const PORT = process.env.PORT || 5000;
const BASE = "https://www.wonderla.com/";
const ALLOWED = ["offers", "chennai", "kochi", "bengaluru", "hyderabad", "bhubaneswar"]; // allow-list
const MAX_OFFERS = 15;                      // offer pages opened per listing page
const CACHE_MS = 10 * 60 * 1000;            // reuse results for 10 minutes
const SNAPSHOT = path.join(__dirname, "../client/public/data/latest.json");
const DIST = path.join(__dirname, "../client/docs");
const cache = new Map();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const toNum = (p) => Math.round(parseFloat(String(p).replace(/[^\d.]/g, ""))) || 0;

/* ---------- Helpers that run INSIDE the browser page ---------- */
// Reads ticket types (name + price + MRP + % off) from an offer page's visible text.
function readOffer() {
  const text = document.body.innerText.split("\n").map((l) => l.trim()).filter(Boolean).join(" | ");
  const re = /([A-Z][A-Za-z0-9&'-]*(?: [A-Za-z0-9&'-]+){0,3} Ticket)\b([^₹]{0,90}?)₹\s?([\d,]+(?:\.\d+)?)\*?(?:[\s|]*₹\s?([\d,]+(?:\.\d+)?))?(?:[\s|]*(\d+% off))?/g;
  const tiers = [], names = new Set();
  let m;
  while ((m = re.exec(text))) {
    if (names.has(m[1])) continue;
    names.add(m[1]);
    tiers.push({ name: m[1], note: m[2].replace(/\|/g, " ").replace(/\s+/g, " ").trim(), price: m[3], mrp: m[4] || "", off: m[5] || "" });
  }
  const all = (text.match(/₹\s?[\d,]+(?:\.\d+)?/g) || []).map((p) => parseFloat(p.replace(/[^\d.]/g, ""))).filter(Boolean);
  return { tiers, low: all.length ? Math.min(...all) : 0, sample: text.slice(0, 300) };
}
// Fallback for pages with no offer links: biggest blocks showing 1 to 3 prices.
function priceBlocks() {
  const re = /₹\s?[\d,.]+/g;
  const ok = (el) => { const n = (el.innerText.match(re) || []).length; return el.innerText.length < 800 && n >= 1 && n <= 3; };
  const found = [...document.querySelectorAll("div,li,article,section")].filter(ok);
  const set = new Set(found);
  return found.filter((el) => !(el.parentElement && set.has(el.parentElement))).map((el) => {
    const lines = el.innerText.split("\n").map((l) => l.trim()).filter(Boolean);
    const nums = (el.innerText.match(re) || []).map((p) => parseFloat(p.replace(/[^\d.]/g, ""))).filter(Boolean);
    return { title: lines.find((l) => l.length > 3 && !/₹/.test(l)) || "", price: nums.length ? `₹${Math.min(...nums)}` : "",
             details: lines.filter((l) => !/₹/.test(l)).slice(1, 4).join(" | "), link: el.querySelector("a")?.href || "" };
  });
}
async function scrollDown(page) { // some sites load cards only when scrolled
  for (let i = 0; i < 8; i++) { await page.mouse.wheel(0, 1500); await page.waitForTimeout(600); }
}
async function settle(page) { // wait for the page to finish loading
  await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(3000);
}

/* ---------- API routes ---------- */
app.get("/api/health", (req, res) => res.json({ ok: true }));

// Last saved real scrape (used by the "Saved data" button)
app.get("/api/snapshot", (req, res) =>
  fs.existsSync(SNAPSHOT) ? res.sendFile(SNAPSHOT) : res.status(404).json({ error: "No saved data yet" }));

// Live scrape: /api/scrape?pages=offers,chennai&refresh=1
app.get("/api/scrape", async (req, res) => {
  const pages = String(req.query.pages || "offers").split(",").filter((p) => ALLOWED.includes(p));
  if (!pages.length) return res.status(400).json({ error: "No valid pages selected" });

  const key = [...pages].sort().join(",");
  const hit = cache.get(key);
  if (hit && !req.query.refresh && Date.now() - hit.time < CACHE_MS) return res.json({ ...hit.payload, cached: true });

  const log = [];
  const say = (m) => { console.log(m); log.push(m); };
  let browser;
  try {
    browser = await chromium.launch({ headless: true });
    const ctx = await browser.newContext({ userAgent: "Mozilla/5.0 (student learning project; public pages only)" });
    const page = await ctx.newPage();
    const data = [], seen = new Set(), visited = new Set();
    const add = (park, r) => {
      const id = `${r.title}|${r.price}|${r.link}`;
      if (!r.title || !r.price || seen.has(id)) return;
      seen.add(id);
      data.push({ page: park, ...r, priceNum: toNum(r.price) });
    };

    for (const park of pages) {
      try {
        await page.goto(BASE + park, { waitUntil: "domcontentloaded", timeout: 45000 });
        await settle(page); await scrollDown(page);
        const links = await page.$$eval('a[href*="/offer/"]', (as) => [...new Set(as.map((a) => a.href))]);
        const offers = links.filter((l) => l.startsWith(BASE) && !visited.has(l)).slice(0, MAX_OFFERS);
        say(`${park}: ${offers.length} offer links`);
        if (!offers.length) { const b = await page.evaluate(priceBlocks); say(`  fallback blocks: ${b.length}`); b.forEach((r) => add(park, r)); }

        for (const url of offers) {
          visited.add(url); await sleep(1500);            // be polite between requests
          try {
            await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45000 });
            await settle(page);
            const offerName = (await page.title()).split("|")[0].trim();
            const { tiers, low, sample } = await page.evaluate(readOffer);
            say(`  ${url.replace(BASE, "")}: ${tiers.length} ticket types, lowest ₹${low}`);
            if (!tiers.length) say(`    text sample: ${sample}`);
            tiers.forEach((t) => add(park, { title: t.name, price: `₹${t.price}`, link: url,
              details: [offerName, t.mrp && `MRP ₹${t.mrp}`, t.off, t.note].filter(Boolean).join(" | ") }));
            if (!tiers.length && low) add(park, { title: offerName, price: `₹${low}`, details: "Lowest price on this offer page", link: url });
          } catch (e) { say(`  Failed ${url}: ${e.message}`); }
        }
      } catch (e) { say(`Failed ${park}: ${e.message}`); }
      await sleep(1500);
    }

    const payload = { scrapedAt: new Date().toISOString(), count: data.length, data };
    if (data.length) { // keep the last good result for "Saved data"
      fs.mkdirSync(path.dirname(SNAPSHOT), { recursive: true });
      fs.writeFileSync(SNAPSHOT, JSON.stringify(payload, null, 2));
    }
    cache.set(key, { time: Date.now(), payload: { ...payload, log } });
    res.json({ ...payload, log });
  } catch (e) {
    res.status(500).json({ error: e.message });
  } finally {
    if (browser) await browser.close();
  }
});

/* ---------- Serve the built dashboard (run `npm run build` in /client first) ---------- */
app.use(express.static(DIST));
app.listen(PORT, () => console.log(`Server running on port ${PORT}  ->  http://localhost:${PORT}`));