const express = require("express");
const cors = require("cors");
const { chromium } = require("playwright");

const app = express();
app.use(cors());

const BASE = "https://www.wonderla.com/";
// Public pages only. No login, OTP, payment or /api/ URLs
const ALLOWED = ["offers", "chennai", "kochi", "bengaluru", "hyderabad", "bhubaneswar"];
const TTL = 10 * 60 * 1000; // cache for 10 minutes
const cache = new Map();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Runs inside the browser page: finds the biggest block that has exactly one price
function extractCards() {
  const priceRe = /₹\s?[\d,]+/g;
  const count = (el) => (el.innerText.match(priceRe) || []).length;
  const ok = (el) => el.innerText.length < 700 && count(el) === 1;
  const cards = [...document.querySelectorAll("div,li,article,section")].filter(
    (el) => ok(el) && !(el.parentElement && ok(el.parentElement))
  );
  return cards.map((el) => {
    const lines = el.innerText.split("\n").map((l) => l.trim()).filter(Boolean);
    const price = (el.innerText.match(priceRe) || [""])[0].replace(/\s/g, "");
    const title = lines.find((l) => l.length > 3 && !/₹/.test(l)) || "";
    const details = lines.filter((l) => l !== title && !/₹/.test(l)).join(" | ").slice(0, 200);
    return { title, price, details, link: el.querySelector("a")?.href || "" };
  });
}

app.get("/api/test", (req, res) => res.json({ message: "Backend is working" }));

app.get("/api/scrape", async (req, res) => {
  const pages = String(req.query.pages || "offers")
    .split(",")
    .filter((p) => ALLOWED.includes(p));
  if (!pages.length) return res.status(400).json({ error: "No valid pages selected" });

  const key = [...pages].sort().join(",");
  const hit = cache.get(key);
  if (hit && !req.query.refresh && Date.now() - hit.time < TTL) {
    return res.json({ ...hit.payload, cached: true });
  }

  let browser;
  try {
    browser = await chromium.launch({ headless: true });
    const ctx = await browser.newContext({
      userAgent: "Mozilla/5.0 (student learning project; public pages only)",
    });
    const page = await ctx.newPage();
    const seen = new Set();
    const data = [];

    for (const p of pages) {
      try {
        await page.goto(BASE + p, { waitUntil: "domcontentloaded", timeout: 45000 });
        await page.waitForTimeout(5000);
        const cards = await page.evaluate(extractCards);
        for (const c of cards) {
          const id = `${p}|${c.title}|${c.price}`;
          if (!c.title || seen.has(id)) continue;
          seen.add(id);
          data.push({ page: p, ...c, priceNum: parseInt(c.price.replace(/\D/g, ""), 10) || 0 });
        }
      } catch (e) {
        console.log(`Failed ${p}: ${e.message}`);
      }
      await sleep(1500);
    }

    const payload = { source: "live", scrapedAt: new Date().toISOString(), count: data.length, data };
    cache.set(key, { time: Date.now(), payload });
    res.json(payload);
  } catch (e) {
    res.status(500).json({ error: e.message });
  } finally {
    if (browser) await browser.close();
  }
});

app.listen(5000, () => console.log("Server running on port 5000"));