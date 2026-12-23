import { useSearchParams } from "react-router-dom";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { useApp } from "../../stores/app";
import {
  calculateSalary,
  generate,
  adjust,
  payrollEligible,
  paySalary,
  voidSalary,
  salaryState,
} from "../../services/salaries";
import { today } from "../../utils/date";
import { pkr, paisa } from "../../utils/fees";
import { message } from "../../features/Enrollment";
import type { FitZoneAppData, TrainerSalary, SalaryPayment } from "../../types";
const get = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
function useSubmit(run: (d: FitZoneAppData, f: FormData) => string) {
  const [error, set] = useState("");
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    try {
      let result = "";
      useApp.getState().commit((d) => {
        result = run(d, f);
      });
      set("");
      toast.success(result);
    } catch (err) {
      set(message(err));
    }
  }
  return { submit, alert: error ? <div role="alert">{error}</div> : null };
}
function Amounts({
  id,
  month,
  s,
}: {
  id: string;
  month: string;
  s?: TrainerSalary;
}) {
  const trainer = useApp((x) => x.data!.trainers.find((t) => t.id === id))!;
  const [fields, update] = useState({
    baseSalary: String((s?.baseSalary ?? trainer.monthlySalary) / 100),
    bonus: String((s?.bonus ?? 0) / 100),
    deduction: String((s?.deduction ?? 0) / 100),
  });
  function amounts() {
    return {
      baseSalary: paisa(fields.baseSalary),
      bonus: paisa(fields.bonus || "0"),
      deduction: paisa(fields.deduction || "0"),
    };
  }
  let preview;
  try {
    const a = amounts();
    preview = pkr(calculateSalary(a.baseSalary, a.bonus, a.deduction));
  } catch (e) {
    preview = message(e);
  }
  const { submit, alert } = useSubmit((d, f) => {
    const values = { ...amounts(), notes: get(f, "notes") };
    if (s) adjust(d, s.id, values);
    else generate(d, month, id, values);
    return s ? "Salary adjusted" : "Salary generated";
  });
  return (
    <form className="card stack" onSubmit={submit}>
      <h2>{s ? "Adjust before payment" : "Generate salary"}</h2>
      <small>
        {trainer.fullName} · {month} · Adjust manually for a partial month.
      </small>
      {(["baseSalary", "bonus", "deduction"] as const).map((key, i) => (
        <label key={key}>
          {["Base salary", "Bonus", "Deduction"][i]} (PKR)
          <input
            type="number"
            min="0"
            step=".01"
            required={!i}
            value={fields[key]}
            onChange={(e) => update({ ...fields, [key]: e.target.value })}
          />
        </label>
      ))}
      <label>
        Salary notes
        <textarea name="notes" maxLength={500} defaultValue={s?.notes} />
      </label>
      <strong>Net salary · {preview}</strong>
      {alert}
      <button className="btn">
        {s ? "Save adjustment" : "Generate salary"}
      </button>
    </form>
  );
}
function History({ p }: { p: SalaryPayment }) {
  const { submit, alert } = useSubmit((d, f) => {
    voidSalary(d, p.id, get(f, "reason"));
    return "Salary payment voided";
  });
  return (
    <details className="card">
      <summary className="line">
        {p.paymentDate} · {p.method.replace("_", " ")}
        <strong>
          {p.voidedAt ? "VOID · " : ""}
          {pkr(p.amount)} ▾
        </strong>
      </summary>
      <small>{p.notes || "No payment notes"}</small>
      {p.voidedAt ? (
        <p>
          Voided {p.voidedAt.slice(0, 10)} · {p.voidReason}
        </p>
      ) : (
        <form className="stack" onSubmit={submit}>
          <label>
            Void reason
            <input required name="reason" maxLength={500} />
          </label>
          <label>
            <input type="checkbox" required /> Confirm salary payment reversal
          </label>
          {alert}
          <button className="outlineBtn">Void salary payment</button>
        </form>
      )}
    </details>
  );
}
function Salary({ s }: { s: TrainerSalary }) {
  const d = useApp((x) => x.data!),
    { payments, paid, balance, status } = salaryState(d, s);
  const { submit, alert } = useSubmit((draft, f) => {
    paySalary(
      draft,
      s.id,
      paisa(get(f, "amount")),
      get(f, "method") as SalaryPayment["method"],
      get(f, "date"),
      get(f, "notes"),
    );
    return "Salary payment recorded";
  });
  return (
    <div className="columns">
      <div className="stack">
        <section className="card stack">
          <h2>{d.trainers.find((t) => t.id === s.trainerId)?.fullName}</h2>
          <small>
            {s.salaryMonth} · {status}
          </small>
          <div className="bill">
            {Object.entries({
              "Base salary": s.baseSalary,
              Bonus: s.bonus,
              Deduction: s.deduction,
              "Net salary": s.netSalary,
              Paid: paid,
              Outstanding: balance,
            }).map(([name, x]) => (
              <div key={name}>
                {name}
                <span>{pkr(x)}</span>
              </div>
            ))}
          </div>
          {s.notes}
        </section>
        <h2>Salary payment history</h2>
        {payments.length ? (
          payments.reverse().map((p) => <History key={p.id} p={p} />)
        ) : (
          <small>No payments recorded</small>
        )}
      </div>
      <div className="stack">
        {balance > 0 && (
          <form key={balance} className="card stack" onSubmit={submit}>
            <h2>Record salary payment</h2>
            <label>
              Amount (PKR)
              <input
                name="amount"
                required
                type="number"
                step=".01"
                min=".01"
                max={balance / 100}
                defaultValue={balance / 100}
              />
            </label>
            <label>
              Payment date
              <input
                name="date"
                required
                type="date"
                defaultValue={today()}
                max={today()}
              />
            </label>
            <label>
              Payment method
              <select name="method">
                {Object.entries({
                  cash: "Cash",
                  bank_transfer: "Bank Transfer",
                  easypaisa: "Easypaisa",
                  jazzcash: "JazzCash",
                  card: "Card",
                  other: "Other",
                }).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Payment notes
              <textarea name="notes" maxLength={500} />
            </label>
            {alert}
            <button className="btn">Record salary payment</button>
          </form>
        )}
        {!payments.length && (
          <Amounts id={s.trainerId} month={s.salaryMonth} s={s} />
        )}
      </div>
    </div>
  );
}
export default function Salaries() {
  const [params] = useSearchParams();
  const d = useApp((x) => x.data!),
    [month, setMonth] = useState(params.get("month") ?? today().slice(0, 7)),
    [id, select] = useState(params.get("trainer") ?? "");
  const rows = d.trainerSalaries.filter((x) => x.salaryMonth === month);
  const missing = d.trainers.filter(
    (t) => payrollEligible(t, month) && !rows.some((x) => x.trainerId === t.id),
  );
  const selected = rows.find((s) => s.trainerId === id);
  const { submit, alert } = useSubmit(
    (draft) => generate(draft, month) + " salary records generated",
  );
  return (
    <div className="members stack">
      <div className="eyebrow">Payroll</div>
      <h1>Trainer salaries</h1>
      <div className="card fields">
        <label>
          Salary month
          <input
            type="month"
            value={month}
            required
            onChange={(e) => setMonth(e.target.value)}
          />
        </label>
        <label>
          Trainer
          <select
            aria-label="Select trainer"
            value={id}
            onChange={(e) => select(e.target.value)}
          >
            <option value="">All trainers</option>
            {d.trainers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.fullName} · {t.trainerCode}
              </option>
            ))}
          </select>
        </label>
      </div>
      {!month ? (
        <p>Select a salary month.</p>
      ) : id ? (
        <>
          <button className="link" onClick={() => select("")}>
            ← Monthly overview
          </button>
          {selected ? (
            <Salary key={selected.id} s={selected} />
          ) : missing.some((t) => t.id === id) ? (
            <Amounts key={month + id} id={id} month={month} />
          ) : (
            <p>Trainer inactive or joining after this month.</p>
          )}
        </>
      ) : (
        <>
          <div className="card stack">
            <div className="line">
              <h2>{rows.length} salary records</h2>
              <strong>
                Outstanding ·{" "}
                {pkr(rows.reduce((n, s) => n + salaryState(d, s).balance, 0))}
              </strong>
            </div>
            {rows.map((s) => {
              const t = d.trainers.find((t) => t.id === s.trainerId)!,
                v = salaryState(d, s);
              return (
                <div key={s.id} className="line">
                  <div>
                    {t.fullName}
                    <small>
                      {t.trainerCode} · {s.salaryMonth}
                    </small>
                  </div>
                  <div>
                    {pkr(s.netSalary)} net
                    <small>{pkr(v.balance)} outstanding</small>
                  </div>
                  <span className="badge">{v.status}</span>
                  <button className="outlineBtn" onClick={() => select(t.id)}>
                    View salary
                  </button>
                </div>
              );
            })}
          </div>
          <form key={month} className="card stack" onSubmit={submit}>
            <h2>Missing salaries · {missing.length}</h2>
            <small>
              Active trainers who joined by this month. Select one to adjust
              their base before generation.
            </small>
            {missing.map((t) => (
              <button
                key={t.id}
                type="button"
                className="link"
                onClick={() => select(t.id)}
              >
                {t.fullName} · {pkr(t.monthlySalary)}
              </button>
            ))}
            {alert}
            {!!missing.length && (
              <button className="btn">Generate missing salaries</button>
            )}
          </form>
        </>
      )}
    </div>
  );
}
