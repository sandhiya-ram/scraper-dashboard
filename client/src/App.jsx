/* =====================================================================
   WONDERLA TICKET BOOTH (React dashboard)
   Buttons: Scrape / Refresh / Saved data / Demo / Select all / Clear /
            Copy link / Export CSV / Reset, plus search, park filter, sort.
   ===================================================================== */
import { useEffect, useMemo, useState } from "react";
import axios from "axios";

/* ---------- Settings ---------- */
// In development the backend is on port 5000. When the backend serves this page, use the same address.
const API = import.meta.env.DEV ? "http://localhost:5000" : "";
const PARKS = ["offers", "chennai", "kochi", "bengaluru", "hyderabad", "bhubaneswar"];
// Colour + emoji for each park's ticket
const THEME = { offers: ["#ff3d81", "🎪"], chennai: ["#ff7a18", "🎢"], kochi: ["#0fa88f", "🛶"],
  bengaluru: ["#7b4bd6", "🎡"], hyderabad: ["#e0402a", "🎠"], bhubaneswar: ["#1a7de0", "🌊"] };
// Placeholder rows for the Demo button (NOT real prices)
const DEMO = [
  { page: "chennai", title: "Sample Day Ticket", price: "₹1000", priceNum: 1000, details: "Demo data | Weekday entry", link: "" },
  { page: "kochi", title: "Sample Weekend Ticket", price: "₹1200", priceNum: 1200, details: "Demo data | Weekend entry", link: "" },
  { page: "offers", title: "Sample Group Offer", price: "₹800", priceNum: 800, details: "Demo data | Groups of 10+", link: "" },
];

/* ---------- Styles (theme-park scene + ticket cards) ---------- */
const css = `
@import url('https://fonts.googleapis.com/css2?family=Bungee&family=Nunito:wght@600;800&display=swap');
.wd{position:relative;min-height:100vh;color:#fff;font-family:Nunito,"Trebuchet MS",sans-serif;font-weight:600}
.wd *{box-sizing:border-box}
/* --- background scene: sunset sky, clouds, ferris wheel, coaster, balloons, tent stripe --- */
.scene{position:fixed;inset:0;z-index:0;overflow:hidden;pointer-events:none;
 background:linear-gradient(180deg,#4b1fc4 0%,#c13cc0 34%,#ff6f61 60%,#ffc247 84%,#ffe98a 100%)}
.cloud{position:absolute;left:-260px;width:120px;height:36px;border-radius:40px;background:#ffffffd9;
 box-shadow:50px -14px 0 8px #ffffffd9,-30px -8px 0 0 #ffffffd9;animation:drift linear infinite}
@keyframes drift{to{transform:translateX(calc(100vw + 400px))}}
.wheel{position:absolute;right:2vw;bottom:24px;width:min(48vw,400px);opacity:.9}
.spin{transform-origin:100px 100px;animation:spin 70s linear infinite}
@keyframes spin{to{transform:rotate(360deg)}}
.coaster{position:absolute;left:0;bottom:22px;width:100%;height:170px;opacity:.9}
.balloon{position:absolute;bottom:-70px;font-size:42px;animation:rise linear infinite}
@keyframes rise{to{transform:translateY(-115vh) rotate(8deg)}}
.tent{position:absolute;left:0;right:0;bottom:0;height:24px;background:repeating-linear-gradient(90deg,#ff3d81 0 44px,#fff 44px 88px)}
@media (prefers-reduced-motion:reduce){.scene *{animation:none!important}}
/* --- page --- */
.page{position:relative;z-index:1}
.bulbs{height:16px;background:radial-gradient(circle,#ffd400 4px,transparent 5px) 0 0/26px 16px repeat-x}
.wd header{text-align:center;padding:24px 16px 14px}
.wd h1{font-family:Bungee,Impact,sans-serif;font-weight:400;font-size:clamp(26px,6vw,50px);margin:0;color:#ffd400;text-shadow:3px 3px 0 #ff3d81}
.wd header p{margin:8px 0 0}
.wd main{max-width:1100px;margin:0 auto;padding:16px 18px 80px}
.panel{background:rgba(24,10,70,.78);border:2px solid rgba(255,255,255,.28);border-radius:18px;padding:16px;margin-bottom:16px;backdrop-filter:blur(6px)}
.bar{display:flex;flex-wrap:wrap;gap:10px;align-items:center}
.bar+.bar{margin-top:12px}
.chip{display:inline-flex;align-items:center;gap:8px;padding:7px 14px;border-radius:999px;border:2px solid rgba(255,255,255,.4);cursor:pointer;text-transform:capitalize;background:rgba(255,255,255,.08)}
.chip::before{content:"";width:10px;height:10px;border-radius:50%;background:rgba(255,255,255,.4)}
.chip.on{border-color:#ffd400;color:#ffd400;background:rgba(255,212,0,.16)}
.chip.on::before{background:#ffd400;box-shadow:0 0 8px #ffd400}
.chip input{position:absolute;opacity:0;pointer-events:none}
.chip:focus-within,.wd button:focus-visible,.wd select:focus-visible,.wd input:focus-visible{outline:3px solid #1fe0c8;outline-offset:2px}
.wd button,.wd select,.wd input[type=text]{font:inherit;font-weight:800;padding:10px 16px;border-radius:10px;border:2px solid #ffd400;background:rgba(0,0,0,.25);color:#fff}
.wd select option{color:#000}
.wd input::placeholder{color:#ffffffb0}
.wd button{cursor:pointer}
.wd button.go{background:#ffd400;color:#26164f;box-shadow:0 4px 0 #ff3d81}
.wd button.go:active:not(:disabled){transform:translateY(3px);box-shadow:0 1px 0 #ff3d81}
.wd button:disabled{opacity:.5;cursor:wait}
.note{padding:10px 14px;border-radius:10px;margin-bottom:12px;background:rgba(31,224,200,.18);border:1px solid #1fe0c8}
.note.err{background:rgba(255,61,129,.25);border-color:#ff3d81}
.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin-bottom:16px}
.stat{background:rgba(24,10,70,.78);border:2px solid rgba(255,255,255,.28);border-radius:16px;padding:10px 16px}
.stat span{font-size:12px;letter-spacing:2px;text-transform:uppercase;opacity:.85}
.stat b{display:block;font-family:Bungee,Impact,sans-serif;font-weight:400;font-size:28px;color:#1fe0c8}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(310px,1fr));gap:22px}
.tk{display:grid;grid-template-columns:1fr 120px;background:#fff4d6;color:#26164f;border-radius:14px;border-top:8px solid var(--c);box-shadow:0 8px 0 rgba(0,0,0,.3);overflow:hidden;position:relative}
.main2{padding:14px 12px 14px 16px;position:relative}
.pk{display:inline-block;padding:3px 10px;border-radius:6px;font-size:12px;font-weight:800;letter-spacing:1px;text-transform:uppercase;color:#fff;background:var(--c)}
.main2 h3{margin:10px 0 6px;font-size:18px;line-height:1.2}
.main2 p{margin:0;font-size:13px;opacity:.78}
.emo{position:absolute;right:6px;bottom:-12px;font-size:60px;opacity:.22}
.stub{border-left:3px dashed #c9a85a;background:#ffe39a;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;padding:10px;text-align:center}
.stub small{font-size:10px;letter-spacing:2px;font-weight:800}
.stub b{font-family:Bungee,Impact,sans-serif;font-weight:400;font-size:21px;word-break:break-all}
.stub a{margin-top:6px;background:#26164f;color:#fff;text-decoration:none;font-size:12px;padding:6px 12px;border-radius:6px}
.empty{border:3px dashed rgba(255,255,255,.5);border-radius:16px;padding:40px 16px;text-align:center;font-size:18px;background:rgba(24,10,70,.55)}
pre{white-space:pre-wrap;font-size:12px;margin:8px 0 0}
`;

/* ---------- Background scene (pure SVG/CSS, decorative) ---------- */
function Scene() {
  return (
    <div className="scene" aria-hidden="true">
      <div className="cloud" style={{ top: "10%", animationDuration: "90s" }} />
      <div className="cloud" style={{ top: "24%", animationDuration: "130s", animationDelay: "-50s" }} />
      <div className="cloud" style={{ top: "40%", animationDuration: "110s", animationDelay: "-80s" }} />
      <svg className="wheel" viewBox="0 0 200 200">
        <g className="spin">
          <circle cx="100" cy="100" r="80" fill="none" stroke="#fff" strokeWidth="4" />
          <circle cx="100" cy="100" r="50" fill="none" stroke="#ffffff90" strokeWidth="2" />
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
            const a = (i * Math.PI) / 4, x = 100 + 80 * Math.cos(a), y = 100 + 80 * Math.sin(a);
            return (<g key={i}><line x1="100" y1="100" x2={x} y2={y} stroke="#fff" strokeWidth="2" />
              <circle cx={x} cy={y} r="8" fill={["#ff3d81", "#ffd400", "#1fe0c8", "#7b4bd6"][i % 4]} /></g>);
          })}
        </g>
        <path d="M100 100 L62 198 M100 100 L138 198" stroke="#fff" strokeWidth="5" />
      </svg>
      <svg className="coaster" viewBox="0 0 600 170" preserveAspectRatio="none">
        <path d="M0 160 C60 160 80 30 140 30 S230 160 290 160 S370 20 430 20 S530 160 600 160"
          fill="none" stroke="#ffd400" strokeWidth="7" />
        <path d="M0 160 C60 160 80 30 140 30 S230 160 290 160 S370 20 430 20 S530 160 600 160"
          fill="none" stroke="#26164f" strokeWidth="2" strokeDasharray="3 12" />
      </svg>
      {[["8%", "26s", "0s", "🎈"], ["30%", "34s", "-12s", "🎈"], ["58%", "30s", "-5s", "🎈"], ["80%", "38s", "-20s", "🎈"]].map(
        ([l, d, dl, e], i) => (<span key={i} className="balloon" style={{ left: l, animationDuration: d, animationDelay: dl }}>{e}</span>))}
      <div className="tent" />
    </div>
  );
}

export default function App() {
  /* ---------- State ---------- */
  const [picked, setPicked] = useState(["offers", "chennai"]); // selected parks
  const [rows, setRows] = useState([]);                         // tickets shown
  const [note, setNote] = useState({ text: "", type: "ok" });   // status message
  const [log, setLog] = useState([]);                           // scrape log lines
  const [busy, setBusy] = useState("");                         // which action is running
  const [q, setQ] = useState("");                               // search text
  const [parkF, setParkF] = useState("all");                    // park filter
  const [sort, setSort] = useState("none");                     // price sort
  const say = (text, type = "ok") => setNote({ text, type });

  /* ---------- Button actions ---------- */
  const toggle = (p) => setPicked((s) => (s.includes(p) ? s.filter((x) => x !== p) : [...s, p]));

  // LIVE scrape (needs the backend running)
  const scrape = async (refresh = false) => {
    if (!picked.length) return say("Pick at least one park first.", "err");
    setBusy("scrape");
    say("Scraping wonderla.com... this takes 1 to 3 minutes. Please wait.");
    try {
      const { data } = await axios.get(`${API}/api/scrape`, {
        params: { pages: picked.join(","), refresh: refresh ? 1 : undefined }, timeout: 300000 });
      setRows(data.data); setLog(data.log || []);
      say(data.count
        ? `Live data from wonderla.com, scraped ${new Date(data.scrapedAt).toLocaleTimeString()}${data.cached ? " (cached)" : ""}`
        : "Pages loaded but no tickets were found. Open the scrape log below.", data.count ? "ok" : "err");
    } catch (e) {
      say(e.response?.data?.error || (API ? "Backend not reachable. Start it with: node index.js"
        : "Live scraping needs the backend running on a laptop. Use Saved data instead."), "err");
    }
    setBusy("");
  };

  // SAVED data = last real scrape (works without the scraper running)
  const loadSaved = async (silent = false) => {
    setBusy("saved");
    for (const url of [`${API}/api/snapshot`, "/data/latest.json"]) {
      try {
        const { data } = await axios.get(url);
        if (data?.data?.length) {
          setRows(data.data); setLog([]);
          say(`Saved live data from ${new Date(data.scrapedAt).toLocaleString()}`);
          setBusy(""); return;
        }
      } catch { /* try next source */ }
    }
    if (!silent) say("No saved data yet. Run one live scrape first.", "err");
    setBusy("");
  };
  useEffect(() => { loadSaved(true); }, []); // show saved data automatically on open

  const loadDemo = () => { setRows(DEMO); setLog([]); say("Demo data (not real prices)"); };
  const reset = () => { setRows([]); setLog([]); setQ(""); setParkF("all"); setSort("none"); say(""); };
  const copyLink = async () => {
    try { await navigator.clipboard.writeText(window.location.href); say("Link copied. Paste it anywhere to share."); }
    catch { say("Copy failed. Copy the address from the browser bar.", "err"); }
  };

  /* ---------- Search, filter, sort ---------- */
  const view = useMemo(() => {
    let r = rows.filter((x) => (parkF === "all" || x.page === parkF) &&
      `${x.title} ${x.details} ${x.page}`.toLowerCase().includes(q.toLowerCase()));
    if (sort === "asc") r = [...r].sort((a, b) => a.priceNum - b.priceNum);
    if (sort === "desc") r = [...r].sort((a, b) => b.priceNum - a.priceNum);
    return r;
  }, [rows, q, parkF, sort]);

  const prices = view.map((r) => r.priceNum).filter(Boolean);
  const cheapest = prices.length ? Math.min(...prices) : null;
  const average = prices.length ? Math.round(prices.reduce((a, b) => a + b, 0) / prices.length) : null;

  // CSV export (BOM keeps the ₹ symbol correct in Excel)
  const exportCsv = () => {
    if (!view.length) return say("Nothing to export yet.", "err");
    const esc = (v) => `"${String(v).replace(/"/g, '""')}"`;
    const lines = view.map((r) => [r.page, r.title, r.price, r.details, r.link].map(esc).join(","));
    const blob = new Blob(["\uFEFF" + ["Park,Title,Price,Details,Link", ...lines].join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = "wonderla-tickets.csv"; a.click();
  };

  /* ---------- Screen ---------- */
  return (
    <div className="wd">
      <style>{css}</style>
      <Scene />
      <div className="page">
        <div className="bulbs" />
        <header>
          <h1>🎡 Wonderla Ticket Booth</h1>
          <p>Public tickets and offers, scraped live from wonderla.com</p>
        </header>
        <div className="bulbs" />
        <main>
          <section className="panel">
            <div className="bar">
              {PARKS.map((p) => (
                <label key={p} className={`chip ${picked.includes(p) ? "on" : ""}`}>
                  <input type="checkbox" checked={picked.includes(p)} onChange={() => toggle(p)} />{p}
                </label>))}
              <button onClick={() => setPicked(PARKS)} disabled={!!busy}>Select all</button>
              <button onClick={() => setPicked([])} disabled={!!busy}>Clear</button>
            </div>
            <div className="bar">
              <button className="go" onClick={() => scrape(false)} disabled={!!busy}>{busy === "scrape" ? "Printing tickets..." : "Scrape selected"}</button>
              <button onClick={() => scrape(true)} disabled={!!busy}>Refresh (skip cache)</button>
              <button onClick={() => loadSaved(false)} disabled={!!busy}>Saved data</button>
              <button onClick={loadDemo} disabled={!!busy}>Demo data</button>
              <button onClick={copyLink}>Copy link</button>
              <button onClick={reset} disabled={!!busy}>Reset</button>
            </div>
          </section>

          {note.text && <div className={`note ${note.type === "err" ? "err" : ""}`}>{note.text}</div>}
          {log.length > 0 && (<details className="note"><summary>Scrape log (tap to open)</summary><pre>{log.join("\n")}</pre></details>)}

          {rows.length === 0 ? (
            <div className="empty">🎟️ Pick your parks and press <b>Scrape selected</b>, or open <b>Saved data</b>.</div>
          ) : (
            <>
              <div className="stats">
                <div className="stat"><span>Tickets</span><b>{view.length}</b></div>
                <div className="stat"><span>Cheapest</span><b>{cheapest ? `₹${cheapest}` : "-"}</b></div>
                <div className="stat"><span>Average</span><b>{average ? `₹${average}` : "-"}</b></div>
              </div>
              <section className="panel bar">
                <input type="text" placeholder="Search tickets or offers" value={q} onChange={(e) => setQ(e.target.value)} />
                <select value={parkF} onChange={(e) => setParkF(e.target.value)}>
                  <option value="all">All parks</option>
                  {PARKS.map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
                <select value={sort} onChange={(e) => setSort(e.target.value)}>
                  <option value="none">Sort: default</option>
                  <option value="asc">Price: low to high</option>
                  <option value="desc">Price: high to low</option>
                </select>
                <button onClick={exportCsv}>Export CSV</button>
              </section>
              <div className="grid">
                {view.map((r, i) => {
                  const [color, emoji] = THEME[r.page] || ["#555", "🎟️"];
                  return (
                    <div className="tk" key={i} style={{ "--c": color }}>
                      <div className="main2">
                        <span className="pk">{r.page}</span>
                        <h3>{r.title}</h3>
                        {r.details && <p>{r.details}</p>}
                        <span className="emo">{emoji}</span>
                      </div>
                      <div className="stub">
                        <small>ADMIT ONE</small><b>{r.price}</b>
                        {r.link && <a href={r.link} target="_blank" rel="noreferrer">Open</a>}
                      </div>
                    </div>);
                })}
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  );
}