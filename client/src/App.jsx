import { useMemo, useState } from "react";
import axios from "axios";

const PAGES = ["offers", "chennai", "kochi", "bengaluru", "hyderabad", "bhubaneswar"];
const COLORS = {
  offers: "#d6336c", chennai: "#0b7a75", kochi: "#2b6cb0",
  bengaluru: "#7b3fb5", hyderabad: "#b45309", bhubaneswar: "#2f855a",
};

// Placeholder rows for demo only. Not real prices.
const DEMO = [
  { page: "chennai", title: "Sample Day Ticket", price: "₹1000", priceNum: 1000, details: "Demo data | Weekday entry", link: "" },
  { page: "chennai", title: "Sample Combo Offer", price: "₹1500", priceNum: 1500, details: "Demo data | Ticket + meal", link: "" },
  { page: "kochi", title: "Sample Weekend Ticket", price: "₹1200", priceNum: 1200, details: "Demo data | Weekend entry", link: "" },
  { page: "offers", title: "Sample Group Offer", price: "₹800", priceNum: 800, details: "Demo data | Groups of 10+", link: "" },
];

const css = `
@import url('https://fonts.googleapis.com/css2?family=Bungee&family=Nunito:wght@600;800&display=swap');
.wd{--bg:#14143f;--paper:#fff4d6;--ink:#1a1a4a;--yel:#ffd400;--pink:#ff4f7b;--teal:#1fc8b4;
min-height:100vh;color:#fff;font-family:Nunito,"Trebuchet MS",sans-serif;font-weight:600;
background:radial-gradient(circle at 15% 5%,#2c2c80 0,transparent 40%),radial-gradient(circle at 90% 0,#4d1f70 0,transparent 35%),var(--bg)}
.wd *{box-sizing:border-box}
.wd .bulbs{height:16px;background:radial-gradient(circle,var(--yel) 4px,transparent 5px) 0 0/26px 16px repeat-x}
@media (prefers-reduced-motion:no-preference){.wd .bulbs{animation:tw 1.4s steps(2) infinite}}
@keyframes tw{50%{background-position:13px 0}}
.wd header{text-align:center;padding:26px 20px 18px}
.wd h1{font-family:Bungee,Impact,sans-serif;font-weight:400;font-size:clamp(28px,6vw,52px);margin:0;color:var(--yel);text-shadow:3px 3px 0 var(--pink);letter-spacing:1px}
.wd header p{margin:10px 0 0;opacity:.85}
.wd main{max-width:1100px;margin:0 auto;padding:20px 22px 48px}
.wd .bar{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-bottom:16px}
.wd label.chip{display:inline-flex;align-items:center;gap:8px;padding:7px 14px;border-radius:999px;border:2px solid rgba(255,255,255,.35);background:rgba(255,255,255,.06);cursor:pointer;text-transform:capitalize}
.wd label.chip::before{content:"";width:10px;height:10px;border-radius:50%;background:rgba(255,255,255,.3)}
.wd label.chip.on{border-color:var(--yel);background:rgba(255,212,0,.15);color:var(--yel)}
.wd label.chip.on::before{background:var(--yel);box-shadow:0 0 8px var(--yel)}
.wd label.chip input{position:absolute;opacity:0;pointer-events:none}
.wd label.chip:focus-within{outline:3px solid var(--teal);outline-offset:2px}
.wd button,.wd select,.wd input[type=text]{font:inherit;font-weight:800;padding:10px 16px;border-radius:10px;border:2px solid var(--yel);background:transparent;color:#fff}
.wd select option{color:#000}
.wd input::placeholder{color:rgba(255,255,255,.65)}
.wd button{cursor:pointer}
.wd button.go{background:var(--yel);color:var(--ink);box-shadow:0 4px 0 var(--pink)}
.wd button.go:active:not(:disabled){transform:translateY(3px);box-shadow:0 1px 0 var(--pink)}
.wd button:disabled{opacity:.55;cursor:wait}
.wd button:focus-visible,.wd select:focus-visible,.wd input:focus-visible{outline:3px solid var(--teal);outline-offset:2px}
.wd .note{padding:10px 14px;border-radius:10px;background:rgba(31,200,180,.15);border:1px solid var(--teal);margin:0 0 14px}
.wd .err{background:rgba(255,79,123,.18);border-color:var(--pink)}
.wd .stats{display:flex;gap:14px;flex-wrap:wrap;margin:6px 0 18px}
.wd .stat{flex:1;min-width:140px;background:rgba(255,255,255,.07);border:2px solid rgba(255,255,255,.2);border-radius:16px;padding:12px 18px}
.wd .stat span{font-size:12px;letter-spacing:2px;text-transform:uppercase;opacity:.8}
.wd .stat b{display:block;font-family:Bungee,Impact,sans-serif;font-weight:400;font-size:30px;color:var(--teal)}
.wd .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(310px,1fr));gap:22px}
.wd .tk{position:relative;display:grid;grid-template-columns:1fr 118px;background:var(--paper);color:var(--ink);border-radius:14px;overflow:hidden;box-shadow:0 8px 0 rgba(0,0,0,.28)}
.wd .tk::before,.wd .tk::after{content:"";position:absolute;right:107px;width:22px;height:22px;border-radius:50%;background:var(--bg)}
.wd .tk::before{top:-11px}
.wd .tk::after{bottom:-11px}
.wd .main2{padding:16px 14px 16px 18px}
.wd .pk{display:inline-block;padding:3px 10px;border-radius:6px;font-size:12px;font-weight:800;letter-spacing:1px;text-transform:uppercase;color:#fff}
.wd .main2 h3{margin:10px 0 6px;font-size:19px;line-height:1.2}
.wd .main2 p{margin:0;font-size:13px;opacity:.75}
.wd .stub{border-left:3px dashed #c9b27a;background:#ffe9a8;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;padding:10px;text-align:center}
.wd .stub small{font-size:10px;letter-spacing:2px;font-weight:800}
.wd .stub b{font-family:Bungee,Impact,sans-serif;font-weight:400;font-size:24px}
.wd .stub a{margin-top:6px;background:var(--ink);color:#fff;text-decoration:none;font-size:12px;padding:5px 12px;border-radius:6px}
.wd .stub a:focus-visible{outline:3px solid var(--pink)}
.wd .empty{border:3px dashed rgba(255,255,255,.35);border-radius:16px;padding:44px 20px;text-align:center;font-size:18px}
`;

export default function App() {
  const [selected, setSelected] = useState(["offers", "chennai"]);
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState("none");
  const [log, setLog] = useState([]);

  const toggle = (p) =>
    setSelected((s) => (s.includes(p) ? s.filter((x) => x !== p) : [...s, p]));

  const scrape = async (refresh = false) => {
    if (!selected.length) return setError("Select at least one park or page first.");
    setLoading(true);
    setError("");
    try {
      const { data } = await axios.get("http://localhost:5000/api/scrape", {
        params: { pages: selected.join(","), refresh: refresh ? 1 : undefined },
        timeout: 180000,
      });
      setRows(data.data);
      setLog(data.log || []);
      setMeta(
        `Live data from wonderla.com, scraped ${new Date(data.scrapedAt).toLocaleTimeString()}` +
          (data.cached ? " (cached)" : "")
      );
      if (!data.data.length)
        setError("The pages loaded but no items were found. Check the server terminal.");
    } catch (e) {
      setError(e.response?.data?.error || "Could not reach the backend. Is `node index.js` running?");
    }
    setLoading(false);
  };

  const loadDemo = () => {
    setRows(DEMO);
    setMeta("Demo data (not real prices)");
    setError("");
  };

  const view = useMemo(() => {
    let r = rows.filter((x) =>
      `${x.title} ${x.details} ${x.page}`.toLowerCase().includes(q.toLowerCase())
    );
    if (sort === "asc") r = [...r].sort((a, b) => a.priceNum - b.priceNum);
    if (sort === "desc") r = [...r].sort((a, b) => b.priceNum - a.priceNum);
    return r;
  }, [rows, q, sort]);

  const prices = view.map((r) => r.priceNum).filter(Boolean);
  const cheapest = prices.length ? Math.min(...prices) : null;
  const average = prices.length ? Math.round(prices.reduce((a, b) => a + b, 0) / prices.length) : null;

  const exportCsv = () => {
    const esc = (v) => `"${String(v).replace(/"/g, '""')}"`;
    const head = ["Page", "Title", "Price", "Details", "Link"];
    const lines = view.map((r) => [r.page, r.title, r.price, r.details, r.link].map(esc).join(","));
    const blob = new Blob(["\uFEFF" + [head.join(","), ...lines].join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "wonderla-tickets.csv";
    a.click();
  };

  return (
    <div className="wd">
      <style>{css}</style>
      <div className="bulbs" />
      <header>
        <h1>🎡 Wonderla Ticket Booth</h1>
        <p>Public tickets and offers, scraped live from wonderla.com</p>
      </header>
      <div className="bulbs" />
      <main>
        <div className="bar" style={{ marginTop: 8 }}>
          {PAGES.map((p) => (
            <label key={p} className={`chip ${selected.includes(p) ? "on" : ""}`}>
              <input type="checkbox" checked={selected.includes(p)} onChange={() => toggle(p)} />
              {p}
            </label>
          ))}
        </div>
        <div className="bar">
          <button className="go" onClick={() => scrape(false)} disabled={loading}>
            {loading ? "Printing tickets…" : "Scrape selected pages"}
          </button>
          <button onClick={() => scrape(true)} disabled={loading}>Refresh (skip cache)</button>
          <button onClick={loadDemo} disabled={loading}>Load demo data</button>
        </div>

        {meta && <div className="note">{meta}</div>}
        {error && <div className="note err">{error}</div>}
                {log.length > 0 && (
          <details className="note">
            <summary>Scrape log (tap to open)</summary>
            <pre style={{ whiteSpace: "pre-wrap", fontSize: 12 }}>{log.join("\n")}</pre>
          </details>
        )}

        {rows.length === 0 ? (
          <div className="empty">🎟️ Pick your parks, then press <b>Scrape</b> to print the tickets.</div>
        ) : (
          <>
            <div className="stats">
              <div className="stat"><span>Tickets</span><b>{view.length}</b></div>
              <div className="stat"><span>Cheapest</span><b>{cheapest ? `₹${cheapest}` : "-"}</b></div>
              <div className="stat"><span>Average</span><b>{average ? `₹${average}` : "-"}</b></div>
            </div>
            <div className="bar">
              <input type="text" placeholder="Search tickets or offers" value={q} onChange={(e) => setQ(e.target.value)} />
              <select value={sort} onChange={(e) => setSort(e.target.value)}>
                <option value="none">Sort: default</option>
                <option value="asc">Price: low to high</option>
                <option value="desc">Price: high to low</option>
              </select>
              <button onClick={exportCsv}>Export CSV</button>
            </div>
            <div className="grid">
              {view.map((r, i) => (
                <div className="tk" key={i}>
                  <div className="main2">
                    <span className="pk" style={{ background: COLORS[r.page] || "#444" }}>{r.page}</span>
                    <h3>{r.title}</h3>
                    {r.details && <p>{r.details}</p>}
                  </div>
                  <div className="stub">
                    <small>ADMIT ONE</small>
                    <b>{r.price}</b>
                    {r.link && <a href={r.link} target="_blank" rel="noreferrer">Open</a>}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </main>
    </div>
  );
}