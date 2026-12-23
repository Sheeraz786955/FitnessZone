import { Link, useParams } from "react-router-dom";
import { Dumbbell, Printer } from "lucide-react";
import { useApp } from "../../stores/app";
import { memberView } from "../../utils/memberView";
import { active } from "../../services/analytics";
import { pkr } from "../../utils/fees";
import { today } from "../../utils/date";
import "./print.css";
export default function Print({ card }: { card: boolean }) {
  const { id } = useParams(),
    d = useApp((x) => x.data!);
  const p = d.payments.find((x) => x.id === id),
    m = d.members.find((x) => x.id === id);
  if (card ? !m : !p)
    return (
      <Link to={card ? "/admin/members" : "/admin/payments"}>
        Record unavailable · Return to directory
      </Link>
    );
  function renderCard() {
    if (!m) return null;
    const v = memberView(d, m),
      valid = !m.archived && active(v.status);
    return (
      <article className="idprint">
        <header>
          {d.settings.logo ? (
            <img
              className="size-6 object-contain"
              src={d.settings.logo}
              alt=""
            />
          ) : (
            <Dumbbell size={20} />
          )}
          <strong>{d.settings.gymName}</strong>
        </header>
        <div className="idperson">
          {m.profilePhoto ? (
            <img src={m.profilePhoto} alt="Member" />
          ) : (
            <span>
              {m.fullName
                .split(/\s+/)
                .slice(0, 2)
                .map((x) => x[0])
                .join("")
                .toUpperCase()}
            </span>
          )}
          <div>
            <h2
              style={{
                fontSize:
                  m.fullName.length > 44
                    ? "8pt"
                    : m.fullName.length > 22
                      ? "10pt"
                      : "12pt",
              }}
            >
              {m.fullName}
            </h2>
            <small>
              {m.memberCode} · {v.plan}
            </small>
          </div>
        </div>
        <div className="iddates">
          <span>Issued {today()}</span>
          <span>Expiry {v.expiry}</span>
        </div>
        <strong className="idstate">
          {valid
            ? v.status.toUpperCase()
            : "NOT ACTIVE · " + (m.archived ? "Archived" : v.status)}
        </strong>
        <footer>Snapshot only · Verify current status with the gym.</footer>
      </article>
    );
  }
  function receipt() {
    if (!p) return null;
    const r = p.receiptSnapshot;
    return (
      <article className="paper">
        <header>
          <h2>
            {r.gymLogo ? (
              <img className="size-12 object-contain" src={r.gymLogo} alt="" />
            ) : (
              <Dumbbell />
            )}
            {r.gymName}
          </h2>
          <p>
            {r.gymAddress} · {r.gymPhone} {r.gymEmail}
          </p>
        </header>
        <h1>Payment receipt {p.voidedAt && <span>VOID</span>}</h1>
        <div className="facts">
          {Object.entries({
            "Receipt number": p.receiptNumber,
            Invoice: r.invoiceNumber,
            "Payment ID": p.paymentCode,
            Date: p.paymentDate,
            Member: r.memberName,
            "Member ID": r.memberCode,
            Plan: r.planName,
            Method: p.method.replace("_", " "),
            Reference: p.transactionReference || "—",
            "Status at issue": r.paymentStatus.replaceAll("_", " "),
          }).map(([k, v]) => (
            <div key={k}>
              <small>{k}</small>
              {v}
            </div>
          ))}
        </div>
        {Object.entries({
          "Membership fee": r.membershipFee,
          "Admission fee": r.admissionFee,
          "Personal training": r.personalTrainingFee,
          Discount: r.discount ? -r.discount : 0,
          "Invoice total": r.totalPayable,
          "Closed or carried": r.closedAmount ?? 0,
          "Previous payments": r.previousPayments,
          "Payment received": r.currentPayment,
          "Balance at issue": r.balanceAfterPayment,
        }).map(([k, v]) => (
          <div className="paperline" key={k}>
            {k}
            <strong>{pkr(v)}</strong>
          </div>
        ))}
        <footer>{r.receiptFooter}</footer>
      </article>
    );
  }
  return (
    <div className="printview">
      <style>
        {card
          ? "@page{size:85.60mm 53.98mm;margin:0}"
          : "@page{size:A4 portrait;margin:0}"}
      </style>
      <div className="printtools">
        <Link to={card ? "/admin/members/" + id : "/admin/payments"}>
          ← Back to {card ? "member" : "payments"}
        </Link>
        <button className="btn" onClick={() => window.print()}>
          <Printer size={18} />
          Print {card ? "card" : "receipt"} / Save as PDF
        </button>
      </div>
      <div className="sheet">{card ? renderCard() : receipt()}</div>
    </div>
  );
}
