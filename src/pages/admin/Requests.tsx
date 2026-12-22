import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { useApp } from "../../stores/app";
import {
  matches,
  eligible,
  review,
  type Choice,
} from "../../services/enrollment";
import { admissionState, pkr } from "../../utils/fees";
import { PackageFields, message } from "../../features/Enrollment";
import type { SubscriptionRequest } from "../../types";
export default function Requests() {
  const d = useApp((s) => s.data!),
    [params, set] = useSearchParams();
  const status = params.get("status") ?? "pending",
    id = params.get("request"),
    search = params.get("search") ?? "";
  const r = d.subscriptionRequests.find((x) => x.id === id);
  const rows = d.subscriptionRequests
    .filter(
      (x) =>
        x.status === status &&
        [x.fullName, x.phone, x.requestCode]
          .join(" ")
          .toLowerCase()
          .includes(search.toLowerCase()),
    )
    .reverse();
  function update(key: string, value: string) {
    params.set(key, value);
    set(params, { replace: key === "search" });
  }
  return (
    <div className="members stack">
      {r ? (
        <>
          <button className="link" onClick={() => update("request", "")}>
            ← All requests
          </button>
          <Review key={r.id} r={r} />
        </>
      ) : (
        <>
          <div className="eyebrow">Membership</div>
          <h1>Subscription requests</h1>
          <div className="tabs">
            {["pending", "approved", "rejected", "cancelled"].map((x) => (
              <button
                aria-pressed={status === x}
                key={x}
                onClick={() => update("status", x)}
              >
                {x} ·{" "}
                {d.subscriptionRequests.filter((a) => a.status === x).length}
              </button>
            ))}
          </div>
          <input
            type="search"
            aria-label="Search requests"
            placeholder="Search applicant, phone or request ID"
            value={search}
            onChange={(e) => update("search", e.target.value)}
          />
          {rows.length ? (
            <div className="card">
              {rows.map((x) => (
                <div className="line" key={x.id}>
                  <div>
                    <strong>{x.fullName}</strong>
                    <small>
                      {x.requestCode} · {x.phone}
                    </small>
                  </div>
                  <div>
                    {d.plans.find((p) => p.id === x.planId)?.name}
                    <small>Preferred start · {x.requestedStartDate}</small>
                  </div>
                  <button
                    className="outlineBtn"
                    onClick={() => update("request", x.id)}
                  >
                    View request
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="card">
              No {status} applications match this view.
            </div>
          )}
        </>
      )}
    </div>
  );
}
function Review({ r }: { r: SubscriptionRequest }) {
  const d = useApp((s) => s.data!),
    pref = d.trainers.find((t) => t.id === r.preferredTrainerId),
    plan = d.plans.find((p) => p.id === r.planId)!;
  const [memberId, link] = useState(""),
    [error, setError] = useState(""),
    [action, setAction] = useState("approve"),
    [start, setStart] = useState(r.requestedStartDate);
  const [choice, change] = useState<Choice>({
    planId: r.planId,
    training: r.personalTrainingRequested && d.settings.personalTrainingEnabled,
    trainerId:
      pref && eligible(d, pref) && d.settings.personalTrainingEnabled
        ? pref.id
        : undefined,
  });
  const possible = matches(d, r.phone);
  const candidates = d.members.filter(
    (m) =>
      possible.includes(m) ||
      m.fullName.toLowerCase() === r.fullName.toLowerCase() ||
      (r.email && m.email?.toLowerCase() === r.email.toLowerCase()),
  );
  const existing = d.members.find((m) => m.id === memberId);
  const a = d.admissionObligations.some((x) => x.memberId === memberId)
    ? admissionState(d, memberId)
    : undefined;
  return (
    <>
      <div className="eyebrow">
        {r.requestCode} · {r.status}
      </div>
      <h1>{r.fullName}</h1>
      <div className="columns">
        <div className="card stack">
          <h2>Application details</h2>
          {Object.entries({
            Phone: r.phone,
            Email: r.email,
            "Date of birth": r.dateOfBirth,
            Gender: r.gender,
            Address: r.address,
            Message: r.message,
            Plan: plan.name,
            "Preferred start": r.requestedStartDate,
            "Personal training": r.personalTrainingRequested ? "Yes" : "No",
            "Preferred trainer": pref?.fullName,
            Terms: "Accepted",
            "Membership estimate": pkr(r.quotedMembershipFee),
            "Admission estimate": pkr(r.quotedAdmissionFee),
            "Training estimate": pkr(r.quotedTrainingFee),
            Applied: r.createdAt.slice(0, 10),
          }).map(([key, v]) => (
            <div key={key}>
              <small>{key}</small>
              {v || "—"}
            </div>
          ))}
        </div>
        {r.status === "pending" ? (
          <form
            className="card stack"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              try {
                useApp
                  .getState()
                  .commit((draft) =>
                    review(
                      draft,
                      r.id,
                      action === "approve"
                        ? {
                            status: "approved",
                            confirmed: f.has("confirm"),
                            memberId: memberId || undefined,
                            choice,
                            start,
                          }
                        : {
                            status:
                              action === "reject" ? "rejected" : "cancelled",
                            reason: String(f.get("reason") ?? ""),
                          },
                    ),
                  );
                toast.success("Request updated");
              } catch (err) {
                setError(message(err));
              }
            }}
          >
            <h2>Review request</h2>
            <div className="tabs">
              {["approve", "reject", "cancel"].map((x) => (
                <button
                  type="button"
                  key={x}
                  aria-pressed={action === x}
                  onClick={() => {
                    setAction(x);
                    setError("");
                  }}
                >
                  {x[0].toUpperCase() + x.slice(1)}
                </button>
              ))}
            </div>
            {action === "approve" ? (
              <>
                {candidates.length > 0 && (
                  <div className="warning">
                    Possible existing members{" "}
                    {candidates.map((m) => (
                      <Link key={m.id} to={"/admin/members/" + m.id}>
                        {m.memberCode} · {m.fullName} · {m.phone}
                        {m.archived ? " (archived)" : ""}
                      </Link>
                    ))}
                  </div>
                )}
                <label>
                  Member record
                  <select
                    value={memberId}
                    onChange={(e) => link(e.target.value)}
                  >
                    <option value="">Create a new member</option>
                    {[
                      ...candidates,
                      ...d.members.filter((x) => !candidates.includes(x)),
                    ]
                      .filter((m) => !m.archived)
                      .map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.memberCode} · {m.fullName} · {m.phone}
                        </option>
                      ))}
                  </select>
                </label>
                {existing && (
                  <small>
                    Linking keeps the existing contact details.{" "}
                    {a &&
                      "Admission paid " +
                        pkr(a.allocated) +
                        " · Outstanding " +
                        pkr(a.balance) +
                        " · Already billed " +
                        pkr(a.billed)}
                  </small>
                )}
                <label>
                  Requested start
                  <input
                    type="date"
                    required
                    value={start}
                    onChange={(e) => setStart(e.target.value)}
                  />
                </label>
                {!plan.active && (
                  <div className="warning">
                    Original plan unavailable. Confirm a replacement with the
                    applicant.
                  </div>
                )}
                {r.personalTrainingRequested && !choice.training && (
                  <div className="warning">
                    The applicant requested training. Confirm this change before
                    approval.
                  </div>
                )}
                <PackageFields
                  choice={choice}
                  change={change}
                  memberId={memberId}
                />
                <label key={JSON.stringify([choice, start, memberId])}>
                  <input type="checkbox" name="confirm" required /> I verified
                  the applicant,{" "}
                  {possible.length && !memberId
                    ? "confirmed a new record despite the duplicate phone, "
                    : ""}
                  and confirmed the plan, training and final price.
                </label>
              </>
            ) : action === "reject" ? (
              <label>
                Rejection reason
                <textarea name="reason" required maxLength={500} />
              </label>
            ) : (
              <label>
                <input type="checkbox" required /> Confirm cancellation of this
                pending request.
              </label>
            )}
            {error && <div role="alert">{error}</div>}
            <button className="btn">
              {action === "approve"
                ? "Approve application"
                : action === "reject"
                  ? "Reject application"
                  : "Cancel application"}
            </button>
          </form>
        ) : (
          <section className="card stack">
            <h2 className="capitalize">
              {r.status[0].toUpperCase() + r.status.slice(1)}
            </h2>
            {r.rejectionReason}
            {r.approvedMemberId && (
              <Link to={"/admin/members/" + r.approvedMemberId}>
                View member profile →
              </Link>
            )}
          </section>
        )}
      </div>
    </>
  );
}
