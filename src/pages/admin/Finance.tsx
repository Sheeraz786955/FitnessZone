import { download } from "../../services/analytics";
import { WhatsApp } from "../../features/WhatsApp";
import { useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { useApp } from "../../stores/app";
import { pay, voidPayment, cancel, term, shift } from "../../services/ledger";
import { enroll, renew, type Choice } from "../../services/enrollment";
import { PackageFields, message } from "../../features/Enrollment";
import { paisa, pkr } from "../../utils/fees";
import { today } from "../../utils/date";
import { Assignment } from "../../features/Assignment";
import type {
  Payment,
  Subscription,
  FitZoneAppData as Data,
} from "../../types";
const methods = {
  cash: "Cash",
  bank_transfer: "Bank Transfer",
  easypaisa: "Easypaisa",
  jazzcash: "JazzCash",
  card: "Card",
  other: "Other",
};
function useAction(run: (d: Data, f: FormData) => string) {
  const [error, set] = useState("");
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget,
      f = new FormData(form);
    try {
      let result = "";
      useApp.getState().commit((d) => {
        result = run(d, f);
      });
      set("");
      form.reset();
      toast.success(result);
    } catch (e) {
      set(message(e));
    }
  }
  return { submit, error };
}
function Receipt({ p }: { p: Payment }) {
  const dId = useApp(
    (x) => x.data!.invoices.find((i) => i.id === p.invoiceId)!.subscriptionId,
  );
  const r = p.receiptSnapshot;
  const { submit, error } = useAction((d, f) => {
    voidPayment(d, p.id, String(f.get("reason") ?? ""));
    return "Payment voided";
  });
  return (
    <details className="card">
      <summary className="line">
        <span>
          {p.receiptNumber} · {r.memberName}
          <small>
            {p.paymentCode} · {p.paymentDate} · {methods[p.method]}
          </small>
        </span>
        <strong>
          {p.voidedAt ? "VOID · " : ""}
          {pkr(p.amount)} ▾
        </strong>
      </summary>
      <div className="stack mt-5">
        <Link to={"/admin/payments/" + p.id + "/receipt"}>
          Print / reprint receipt
        </Link>
        <div>
          <Link to={"/admin/subscriptions?id=" + dId}>{r.invoiceNumber}</Link> ·{" "}
          {r.planName} · {r.memberCode}
          <small>
            Reference · {p.transactionReference || "—"} · {p.notes}
          </small>
        </div>
        <div className="bill">
          {Object.entries({
            Membership: r.membershipFee,
            Admission: r.admissionFee,
            Training: r.personalTrainingFee,
            Discount: r.discount,
            "Original total": r.totalPayable,
            "Closed or carried": r.closedAmount ?? 0,
            "Previously paid": r.previousPayments,
            "This payment": p.amount,
            "Balance at issue": r.balanceAfterPayment,
          }).map(([k, v]) => (
            <div key={k}>
              {k}
              <span>{pkr(v)}</span>
            </div>
          ))}
        </div>
        {p.voidedAt ? (
          <div role="status">
            VOID · {p.voidedAt.slice(0, 10)} · {p.voidReason}
          </div>
        ) : (
          <form onSubmit={submit} className="stack">
            <label>
              Void reason
              <input required name="reason" maxLength={500} />
            </label>
            <label>
              <input required type="checkbox" /> Confirm reversal of this
              payment
            </label>
            {error && <div role="alert">{error}</div>}
            <button className="outlineBtn">Void payment</button>
          </form>
        )}
      </div>
    </details>
  );
}
function InvoiceView({ s }: { s: Subscription }) {
  const d = useApp((x) => x.data!),
    m = d.members.find((x) => x.id === s.memberId)!;
  const { invoice: i, status, lines, paid, due, closed, payment } = term(d, s);
  const [choice, change] = useState<Choice>({
    planId: d.plans.find((p) => p.active && p.id === s.planId)?.id ?? "",
    training: s.personalTrainingEnabled && d.settings.personalTrainingEnabled,
  });
  const paymentForm = useAction((draft, f) => {
    const p = pay(
      draft,
      i.id,
      paisa(String(f.get("amount"))),
      f.get("method") as Payment["method"],
      String(f.get("date")),
      String(f.get("reference")),
      String(f.get("notes")),
    );
    return "Payment recorded · " + p.receiptNumber;
  });
  const cancellation = useAction((draft, f) => {
    cancel(draft, s.id, String(f.get("reason")), f.has("confirm"));
    return "Membership cancelled";
  });
  const renewal = useAction((draft, f) => {
    if (s.cancelledAt) enroll(draft, m, String(f.get("start")), choice);
    else renew(draft, s.id, choice, String(f.get("start")));
    return "Subscription and invoice created";
  });
  const latest = !d.subscriptions
    .slice(d.subscriptions.indexOf(s) + 1)
    .some((x) => x.memberId === m.id && !x.cancelledAt);
  const active = ["Active", "Expiring soon"].includes(status);
  return (
    <div className="stack">
      <div className="line">
        <Link to={"/admin/members/" + m.id}>
          {m.fullName} · {m.memberCode}
        </Link>
        <WhatsApp member={m} subscription={s} />
        <span className="badge" data-status={status}>
          {status}
        </span>
      </div>
      <div className="columns">
        <div className="stack">
          <div className="card stack">
            <h2>
              {s.planNameSnapshot} · {i.invoiceNumber}
            </h2>
            <small>
              {s.personalTrainingEnabled
                ? "Trainer · " + (term(d, s).trainer?.fullName ?? "Unassigned")
                : "No personal training"}
            </small>
            <small>
              {s.subscriptionCode} · Requested {s.requestedStartDate} · Start{" "}
              {s.actualStartDate ?? "Pending"} · Expiry {s.expiryDate ?? "—"}
            </small>
            <div className="bill">
              {lines.map(({ item, due }) => (
                <div key={item.id}>
                  {item.description}
                  <span>
                    {pkr(item.originalAmount)} · {pkr(due)} due
                  </span>
                </div>
              ))}
              {Object.entries({
                Subtotal: i.subtotal,
                Discount: i.totalDiscount,
                "Total payable": i.totalPayable,
                "Closed or carried": closed,
                Paid: paid,
                Balance: due,
              }).map(([k, v]) => (
                <div key={k}>
                  {k}
                  <span>{pkr(v)}</span>
                </div>
              ))}
            </div>
            <strong>{payment}</strong>
            {s.cancelledAt && <p>Cancelled · {s.cancellationReason}</p>}
          </div>
          {d.payments
            .filter((p) => p.invoiceId === i.id)
            .reverse()
            .map((p) => (
              <Receipt key={p.id} p={p} />
            ))}
        </div>
        <div className="stack">
          {!!due && (
            <form
              className="card stack"
              key={due}
              onSubmit={paymentForm.submit}
            >
              <h2>Record payment</h2>
              <small>
                Record money received externally. No funds are transferred.
              </small>
              <label>
                Amount (PKR)
                <input
                  name="amount"
                  type="number"
                  min=".01"
                  step=".01"
                  max={due / 100}
                  defaultValue={due / 100}
                  required
                />
              </label>
              <label>
                Payment date
                <input
                  name="date"
                  type="date"
                  required
                  defaultValue={today()}
                  max={today()}
                />
              </label>
              <label>
                Payment method
                <select name="method">
                  {Object.entries(methods).map(([k, v]) => (
                    <option value={k} key={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Transaction reference
                <input name="reference" />
              </label>
              <label>
                Payment notes
                <textarea name="notes" maxLength={500} />
              </label>
              {paymentForm.error && <div role="alert">{paymentForm.error}</div>}
              <button className="btn">Record payment</button>
            </form>
          )}
          <Assignment s={s} />
          {latest &&
            !m.archived &&
            (active || s.cancelledAt || status === "Expired") && (
              <form className="card stack" onSubmit={renewal.submit}>
                <h2>
                  {s.cancelledAt ? "New subscription" : "Renew membership"}
                </h2>
                <label>
                  Start date
                  <input
                    type="date"
                    name="start"
                    required
                    min={today()}
                    readOnly={active}
                    defaultValue={active ? shift(s.expiryDate!, 1) : today()}
                  />
                </label>
                <PackageFields
                  choice={choice}
                  change={change}
                  memberId={m.id}
                />
                {renewal.error && <div role="alert">{renewal.error}</div>}
                <button disabled={!choice.planId} className="btn">
                  {s.cancelledAt ? "Create subscription" : "Create renewal"}
                </button>
              </form>
            )}
          {!s.cancelledAt && status !== "Expired" && (
            <details className="card">
              <summary>Cancel membership ▾</summary>
              <form onSubmit={cancellation.submit}>
                <label>
                  Cancellation reason
                  <textarea required name="reason" maxLength={500} />
                </label>
                <label>
                  <input type="checkbox" name="confirm" required /> End access
                  without refund. Outstanding admission remains due.
                </label>
                {cancellation.error && (
                  <div role="alert">{cancellation.error}</div>
                )}
                <button className="outlineBtn">Confirm cancellation</button>
              </form>
            </details>
          )}
        </div>
      </div>
    </div>
  );
}
export default function Finance({ mode }: { mode: string }) {
  const d = useApp((x) => x.data!),
    [params, set] = useSearchParams(),
    [search, find] = useState(""),
    [filter, select] = useState("All");
  const selected = d.subscriptions.find((s) => s.id === params.get("id"));
  const history = mode === "payments" && filter === "History";
  const match = (text: string) =>
    text.toLowerCase().includes(search.trim().toLowerCase());
  const rows = d.subscriptions
    .slice()
    .reverse()
    .map((s) => ({
      ...term(d, s),
      m: d.members.find((x) => x.id === s.memberId)!,
    }))
    .filter(
      ({ s, invoice: i, m, due, status }) =>
        match(
          [
            m.fullName,
            m.memberCode,
            m.phone,
            s.subscriptionCode,
            s.planNameSnapshot,
            i.invoiceNumber,
          ].join(" "),
        ) &&
        (mode !== "dues" || due > 0) &&
        (filter === "All" ||
          (filter === "Unpaid" && due > 0) ||
          (filter === "Scheduled" &&
            s.renewedFromId &&
            !s.cancelledAt &&
            !s.actualStartDate) ||
          status === filter),
    );
  const payments = d.payments
    .slice()
    .reverse()
    .filter((p) =>
      match(
        [
          p.paymentCode,
          p.receiptNumber,
          p.receiptSnapshot.memberName,
          p.receiptSnapshot.memberCode,
          p.receiptSnapshot.invoiceNumber,
          p.transactionReference,
        ].join(" "),
      ),
    );
  return (
    <div className="members stack">
      <div className="eyebrow">Membership finance</div>
      <h1 className="capitalize">{mode === "dues" ? "Pending dues" : mode}</h1>
      {selected ? (
        <>
          <button className="link" onClick={() => set({})}>
            ← Back to {mode}
          </button>
          <InvoiceView key={selected.id} s={selected} />
        </>
      ) : (
        <>
          {mode === "payments" && (
            <div className="tabs">
              {["All", "History"].map((x) => (
                <button
                  key={x}
                  aria-pressed={filter === x}
                  onClick={() => {
                    select(x);
                    find("");
                  }}
                >
                  {x === "All" ? "Invoices" : "History"}
                </button>
              ))}
            </div>
          )}
          {mode === "renewals" && (
            <div className="tabs">
              {[
                "All",
                "Active",
                "Expiring soon",
                "Expired",
                "Unpaid",
                "Scheduled",
              ].map((x) => (
                <button
                  key={x}
                  aria-pressed={filter === x}
                  onClick={() => select(x)}
                >
                  {x}
                </button>
              ))}
            </div>
          )}
          <input
            type="search"
            aria-label="Search records"
            placeholder={
              history
                ? "Search receipt, payment, reference or member"
                : "Search member, subscription or invoice"
            }
            value={search}
            onChange={(e) => find(e.target.value)}
          />
          {history && (
            <button
              className="outlineBtn"
              disabled={!payments.length}
              onClick={() =>
                download(
                  payments.map((p) => ({
                    Date: p.paymentDate,
                    Receipt: p.receiptNumber,
                    Payment: p.paymentCode,
                    Member: p.receiptSnapshot.memberName,
                    ID: p.receiptSnapshot.memberCode,
                    Invoice: p.receiptSnapshot.invoiceNumber,
                    Method: p.method,
                    Amount: p.amount,
                    Status: p.voidedAt ? "VOID" : "Valid",
                    Reference: p.transactionReference ?? "",
                  })),
                  "Payments",
                )
              }
            >
              Export CSV
            </button>
          )}
          {history ? (
            payments.length ? (
              payments.map((p) => <Receipt key={p.id} p={p} />)
            ) : (
              "No payments found."
            )
          ) : rows.length ? (
            <div className="card">
              {rows.map(({ s, m, status, invoice, due, payment }) => (
                <div className="line" key={s.id}>
                  <div>
                    <strong>{m.fullName}</strong>
                    <small>
                      {m.memberCode} · {invoice.invoiceNumber}
                    </small>
                  </div>
                  <div>
                    {s.planNameSnapshot} · {status}
                    <small>
                      {s.subscriptionCode} ·{" "}
                      {s.expiryDate
                        ? "Expires " + s.expiryDate
                        : "Requested " + s.requestedStartDate}
                    </small>
                  </div>
                  <div>
                    {pkr(due)} due<small>{payment}</small>
                  </div>
                  <div>
                    <WhatsApp
                      member={m}
                      subscription={s}
                      initial={
                        due
                          ? "Payment due"
                          : status === "Expired"
                            ? "Expired"
                            : "Expiry"
                      }
                    />
                  </div>
                  <button
                    className="outlineBtn"
                    onClick={() => {
                      set({ id: s.id });
                      window.scrollTo(0, 0);
                    }}
                  >
                    View invoice
                  </button>
                </div>
              ))}
            </div>
          ) : (
            "No matching invoices."
          )}
        </>
      )}
    </div>
  );
}
