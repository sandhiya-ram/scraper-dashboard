const express = require("express");
const cors = require("cors");
const { chromium } = require("playwright");

const app = express();
app.use(cors());

const BASE = "https://www.wonderla.com/";
// Public pages only. Read-only: no clicking, no forms, no login, no payment, no /api/ URLs
const ALLOWED = ["offers", "chennai", "kochi", "bengaluru", "hyderabad", "bhubaneswar"];
const MAX_OFFERS = 15;
const TTL = 10 * 60 * 1000;
const cache = new Map();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function autoScroll(page) {
  for (let i = 0; i < 8; i++) {
    await page.mouse.wheel(0, 1500);
    await page.waitForTimeout(700);
  }
}

// Runs in the browser: reads ticket tiers from an offer page's visible text
function readOffer() {
  const text = document.body.innerText
    .split("\n").map((l) => l.trim()).filter(Boolean).join(" | ");
  const re =
    /([A-Z][A-Za-z0-9&'-]*(?: [A-Za-z0-9&'-]+){0,3} Ticket)\b([^₹]{0,90}?)₹\s?([\d,]+(?:\.\d+)?)\*?(?:[\s|]*₹\s?([\d,]+(?:\.\d+)?))?(?:[\s|]*(\d+% off))?/g;
  const tiers = [];
  const names = new Set();
  let m;
  while ((m = re.exec(text))) {
    if (names.has(m[1])) continue;
    names.add(m[1]);
    tiers.push({
      name: m[1],
      note: m[2].replace(/\|/g, " ").replace(/\s+/g, " ").trim(),
      price: m[3],
      mrp: m[4] || "",
      off: m[5] || "",
    });
  }
  const all = (text.match(/₹\s?[\d,]+(?:\.\d+)?/g) || [])
    .map((p) => parseFloat(p.replace(/[^\d.]/g, "")))
    .filter(Boolean);
  return { tiers, low: all.length ? Math.min(...all) : 0, sample: text.slice(0, 350) };
}

// Fallback for pages without offer links: blocks that show 1 to 3 prices
function priceBlocks() {
  const re = /₹\s?[\d,.]+/g;
  const ok = (el) => {
    const n = (el.innerText.match(re) || []).length;
    return el.innerText.length < 800 && n >= 1 && n <= 3;
  };
  const found = [...document.querySelectorAll("div,li,article,section")].filter(ok);
  const set = new Set(found);
  return found
    .filter((el) => !(el.parentElement && set.has(el.parentElement)))
    .map((el) => {
      const lines = el.innerText.split("\n").map((l) => l.trim()).filter(Boolean);
      const nums = (el.innerText.match(re) || []).map((p) => parseFloat(p.replace(/[^\d.]/g, ""))).filter(Boolean);
      return {
        title: lines.find((l) => l.length > 3 && !/₹/.test(l)) || "",
        price: nums.length ? `₹${Math.min(...nums)}` : "",
        details: lines.filter((l) => !/₹/.test(l)).slice(1, 4).join(" | "),
        link: el.querySelector("a")?.href || "",
      };
    });
}

const toNum = (p) => Math.round(parseFloat(String(p).replace(/[^\d.]/g, ""))) || 0;

app.get("/api/test", (req, res) => res.json({ message: "Backend is working" }));

app.get("/api/scrape", async (req, res) => {
  const pages = String(req.query.pages || "offers").split(",").filter((p) => ALLOWED.includes(p));
  if (!pages.length) return res.status(400).json({ error: "No valid pages selected" });

  const key = [...pages].sort().join(",");
  const hit = cache.get(key);
  if (hit && !req.query.refresh && Date.now() - hit.time < TTL) {
    return res.json({ ...hit.payload, cached: true });
  }

  const logs = [];
  const log = (m) => { console.log(m); logs.push(m); };

  let browser;
  try {
    browser = await chromium.launch({ headless: true });
    const ctx = await browser.newContext({
      userAgent: "Mozilla/5.0 (student learning project; public pages only)",
    });
    const page = await ctx.newPage();
    const seen = new Set();
    const visited = new Set();
    const data = [];
    const add = (p, r) => {
      const id = `${r.title}|${r.price}|${r.link}`;
      if (!r.title || !r.price || seen.has(id)) return;
      seen.add(id);
      data.push({ page: p, ...r, priceNum: toNum(r.price) });
    };

    for (const p of pages) {
      try {
        await page.goto(BASE + p, { waitUntil: "domcontentloaded", timeout: 45000 });
        await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
        await page.waitForTimeout(3000);
        await autoScroll(page);
        const links = await page.$$eval('a[href*="/offer/"]', (as) => [...new Set(as.map((a) => a.href))]);
        const offers = links.filter((l) => l.startsWith(BASE) && !visited.has(l)).slice(0, MAX_OFFERS);
        log(`${p}: ${offers.length} offer links`);

        if (!offers.length) {
          const blocks = await page.evaluate(priceBlocks);
          log(`  ${p}: fallback price blocks = ${blocks.length}`);
          for (const r of blocks) add(p, r);
        }
        for (const url of offers) {
          visited.add(url);
          await sleep(1500);
          try {
            await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45000 });
            await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
            await page.waitForTimeout(3000);
            const offerName = (await page.title()).split("|")[0].trim();
            const { tiers, low, sample } = await page.evaluate(readOffer);
            log(`  ${url.replace(BASE, "")}: ${tiers.length} ticket types, lowest price ${low}`);
            if (!tiers.length) log(`    text sample: ${sample}`);
            for (const t of tiers) {
              add(p, {
                title: t.name,
                price: `₹${t.price}`,
                details: [offerName, t.mrp ? `MRP ₹${t.mrp}` : "", t.off, t.note].filter(Boolean).join(" | "),
                link: url,
              });
            }
            if (!tiers.length && low) {
              add(p, { title: offerName, price: `₹${low}`, details: "Lowest price on this offer page", link: url });
            }
          } catch (e) {
            log(`  Failed ${url}: ${e.message}`);
          }
        }
      } catch (e) {
        log(`Failed ${p}: ${e.message}`);
      }
      await sleep(1500);
    }

    const payload = { source: "live", scrapedAt: new Date().toISOString(), count: data.length, data, log: logs };
    cache.set(key, { time: Date.now(), payload });
    res.json(payload);
  } catch (e) {
    res.status(500).json({ error: e.message });
  } finally {
    if (browser) await browser.close();
  }
});

app.listen(5000, () => console.log("Server running on port 5000"));