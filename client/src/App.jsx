import { useMemo, useState } from "react";
import axios from "axios";

const PAGES = ["offers", "chennai", "kochi", "bengaluru", "hyderabad", "bhubaneswar"];

// Placeholder rows for demo only. Not real prices.
const DEMO = [
  { page: "chennai", title: "Sample Day Ticket", price: "₹1000", priceNum: 1000, details: "Demo data | Weekday entry", link: "" },
  { page: "chennai", title: "Sample Combo Offer", price: "₹1500", priceNum: 1500, details: "Demo data | Ticket + meal", link: "" },
  { page: "kochi", title: "Sample Weekend Ticket", price: "₹1200", priceNum: 1200, details: "Demo data | Weekend entry", link: "" },
  { page: "offers", title: "Sample Group Offer", price: "₹800", priceNum: 800, details: "Demo data | Groups of 10+", link: "" },
];

const css = `
.wd{font-family:"Trebuchet MS",Verdana,sans-serif;background:#f6f3ea;color:#1b1f3b;min-height:100vh;margin:0}
.wd *{box-sizing:border-box}
.wd header{background:#ffd400;padding:20px 28px;border-bottom:4px solid #1b1f3b}
.wd h1{margin:0;font-size:28px}
.wd header p{margin:4px 0 0;font-size:14px}
.wd main{max-width:1100px;margin:0 auto;padding:20px 28px}
.wd .bar{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-bottom:16px}
.wd label.chip{border:2px solid #1b1f3b;border-radius:20px;padding:5px 12px;cursor:pointer;font-size:14px;background:#fff}
.wd label.chip.on{background:#1b1f3b;color:#fff}
.wd label.chip input{display:none}
.wd button,.wd input[type=text],.wd select{font:inherit;padding:8px 14px;border:2px solid #1b1f3b;border-radius:6px;background:#fff;color:#1b1f3b}
.wd button.go{background:#1b1f3b;color:#fff;cursor:pointer}
.wd button:disabled{opacity:.5;cursor:wait}
.wd button:focus-visible,.wd select:focus-visible,.wd input:focus-visible{outline:3px solid #ffd400;outline-offset:2px}
.wd .stats{display:flex;gap:12px;flex-wrap:wrap;margin:16px 0}
.wd .stat{background:#fff;border:2px solid #1b1f3b;border-radius:6px;padding:10px 16px;min-width:140px}
.wd .stat b{display:block;font-size:22px}
.wd .note{padding:10px 14px;border-left:5px solid #1b1f3b;background:#fff;margin-bottom:12px;font-size:14px}
.wd .err{border-color:#c0392b;color:#c0392b}
.wd .scroll{overflow-x:auto}
.wd table{width:100%;border-collapse:collapse;background:#fff}
.wd th,.wd td{text-align:left;padding:10px 12px;border-bottom:1px solid #ddd;font-size:14px;vertical-align:top}
.wd th{background:#1b1f3b;color:#fff}
.wd td.p{font-weight:bold;white-space:nowrap}
.wd a{color:#1b1f3b}
`;

export default function App() {
  const [selected, setSelected] = useState(["offers", "chennai"]);
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState("none");

  const toggle = (p) =>
    setSelected((s) => (s.includes(p) ? s.filter((x) => x !== p) : [...s, p]));

  const scrape = async (refresh = false) => {
    if (!selected.length) return setError("Select at least one page to scrape.");
    setLoading(true);
    setError("");
    try {
      const { data } = await axios.get("http://localhost:5000/api/scrape", {
        params: { pages: selected.join(","), refresh: refresh ? 1 : undefined },
        timeout: 180000,
      });
      setRows(data.data);
      setMeta(
        `Live data from wonderla.com, scraped ${new Date(data.scrapedAt).toLocaleTimeString()}` +
          (data.cached ? " (cached)" : "")
      );
      if (!data.data.length)
        setError("The pages loaded but no priced items were found. The site layout may differ; check the server terminal.");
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
      <header>
        <h1>Wonderla Ticket Dashboard</h1>
        <p>Public ticket and offer listings, collected from wonderla.com</p>
      </header>
      <main>
        <div className="bar">
          {PAGES.map((p) => (
            <label key={p} className={`chip ${selected.includes(p) ? "on" : ""}`}>
              <input type="checkbox" checked={selected.includes(p)} onChange={() => toggle(p)} />
              {p}
            </label>
          ))}
        </div>
        <div className="bar">
          <button className="go" onClick={() => scrape(false)} disabled={loading}>
            {loading ? "Scraping, please wait..." : "Scrape selected pages"}
          </button>
          <button onClick={() => scrape(true)} disabled={loading}>Refresh (skip cache)</button>
          <button onClick={loadDemo} disabled={loading}>Load demo data</button>
        </div>

        {meta && <div className="note">{meta}</div>}
        {error && <div className="note err">{error}</div>}

        {rows.length > 0 && (
          <>
            <div className="stats">
              <div className="stat">Items<b>{view.length}</b></div>
              <div className="stat">Cheapest<b>{cheapest ? `₹${cheapest}` : "-"}</b></div>
              <div className="stat">Average<b>{average ? `₹${average}` : "-"}</b></div>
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
            <div className="scroll">
              <table>
                <thead>
                  <tr><th>Park / page</th><th>Name</th><th>Price</th><th>Details</th><th>Link</th></tr>
                </thead>
                <tbody>
                  {view.map((r, i) => (
                    <tr key={i}>
                      <td>{r.page}</td>
                      <td>{r.title}</td>
                      <td className="p">{r.price}</td>
                      <td>{r.details}</td>
                      <td>{r.link ? <a href={r.link} target="_blank" rel="noreferrer">Open</a> : "-"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </main>
    </div>
  );
}