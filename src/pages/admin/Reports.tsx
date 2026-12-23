import { useMemo, useState } from "react";
import { useApp } from "../../stores/app";
import {
  reports,
  reportRows,
  range,
  periods,
  filterRows,
  groupRows,
  display,
  download,
  type Report,
} from "../../services/analytics";
export default function Reports() {
  const [name, choose] = useState<Report>("Revenue");
  return (
    <div className="members stack">
      <div className="eyebrow">Analytics</div>
      <h1>Reports</h1>
      <label>
        Report
        <select
          aria-label="Report"
          value={name}
          onChange={(e) => choose(e.target.value as Report)}
        >
          {reports.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </label>
      <Result name={name} key={name} />
    </div>
  );
}
function Result({ name }: { name: Report }) {
  const d = useApp((x) => x.data!),
    raw = useMemo(() => reportRows(d, name), [d, name]);
  const [period, setPeriod] = useState(periods[0]),
    [from, start] = useState(""),
    [to, end] = useState(""),
    [filters, set] = useState<Record<string, string>>({}),
    [text, search] = useState(""),
    [size, resize] = useState(10),
    [page, go] = useState(0),
    [order, sort] = useState(""),
    [desc, reverse] = useState(true);
  const [lo, hi] = range(period, from, to),
    invalid = period === "Custom" && (!lo || !hi || lo > hi);
  const matches = invalid ? [] : filterRows(raw, filters, lo, hi, text);
  const rows = groupRows(matches, name);
  const keys = Object.keys(rows[0] ?? {}),
    key = order || keys[0];
  rows.sort(
    (a, b) =>
      (desc ? -1 : 1) *
      String(a[key]).localeCompare(String(b[key]), "en", { numeric: true }),
  );
  const pages = Math.ceil(rows.length / size);
  return (
    <>
      <div className="card stack" onChange={() => go(0)}>
        <div className="fields">
          <label>
            Date range
            <select
              aria-label="Date range"
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
            >
              {periods.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          {period === "Custom" && (
            <>
              <label>
                From
                <input
                  type="date"
                  value={from}
                  onChange={(e) => start(e.target.value)}
                />
              </label>
              <label>
                To
                <input
                  type="date"
                  value={to}
                  onChange={(e) => end(e.target.value)}
                />
              </label>
            </>
          )}
          {["Plan", "Trainer", "Method", "Status", "Archived"]
            .filter((k) => k in (raw[0] ?? {}))
            .map((k) => (
              <label key={k}>
                {k}
                <select
                  aria-label={k}
                  value={filters[k] ?? ""}
                  onChange={(e) => set({ ...filters, [k]: e.target.value })}
                >
                  <option value="">All</option>
                  {Array.from(new Set(raw.map((r) => String(r[k]))))
                    .sort()
                    .map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                </select>
              </label>
            ))}
          <label>
            Search
            <input
              type="search"
              value={text}
              onChange={(e) => search(e.target.value)}
              placeholder="Search report records"
            />
          </label>
        </div>
        {invalid && <div role="alert">Choose a valid start and end date.</div>}
        <small>
          {name === "Salary"
            ? "Dates use the first day of the salary month."
            : name === "Trainer assignments"
              ? "Dates use assignment start or joining date for unassigned trainers. Capacity and assigned counts are current."
              : ["Membership", "Member growth"].includes(name)
                ? "Dates use member registration. Status is current."
                : ["Renewals", "Discounts", "Outstanding dues"].includes(name)
                  ? "Dates use invoice issue. Balances are current."
                  : name === "Cancellations"
                    ? "Dates use the cancellation day."
                    : "Valid payments by collection date. Amounts in PKR."}
        </small>
      </div>
      <div className="card stack">
        <div className="line">
          <h2>
            {name} · {rows.length}
          </h2>
          <button
            className="btn"
            disabled={!rows.length}
            onClick={() => download(rows, name)}
          >
            Export CSV
          </button>
        </div>
        <div className="filters">
          {["Collected", "Balance", "Net", "Paid", "Discount", "Registrations"]
            .filter((k) => keys.includes(k))
            .map((k) => (
              <div key={k}>
                <small>{k}</small>
                <strong>
                  {display(
                    k,
                    rows.reduce((n, r) => n + Number(r[k]), 0),
                  )}
                </strong>
              </div>
            ))}
        </div>
        {rows.length ? (
          <>
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    {keys.map((k) => (
                      <th key={k}>
                        <button
                          onClick={() => {
                            sort(k);
                            reverse(key === k ? !desc : false);
                            go(0);
                          }}
                        >
                          {k} {key === k ? (desc ? "↓" : "↑") : "↕"}
                        </button>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.slice(page * size, (page + 1) * size).map((r, i) => (
                    <tr key={i}>
                      {keys.map((k) => (
                        <td key={k}>{display(k, r[k])}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="line">
              <label>
                Rows per page
                <select
                  value={size}
                  onChange={(e) => {
                    resize(+e.target.value);
                    go(0);
                  }}
                >
                  {[10, 25, 50].map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
              </label>
              <button disabled={!page} onClick={() => go(page - 1)}>
                Previous
              </button>
              {page + 1} / {pages}
              <button disabled={page + 1 >= pages} onClick={() => go(page + 1)}>
                Next
              </button>
            </div>
          </>
        ) : (
          <p>No matching records. Try a different range or filter.</p>
        )}
      </div>
    </>
  );
}
