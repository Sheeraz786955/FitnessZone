import { useState, useRef, type FormEvent } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { CheckCircle2 } from "lucide-react";
import { ZodError } from "zod";
import { useApp } from "../stores/app";
import {
  apply,
  eligible,
  enroll,
  savePerson,
  matches,
  quote,
  type Choice,
  type Person,
} from "../services/enrollment";
import { today } from "../utils/date";
import { compressPhoto } from "../utils/photo";
import { paisa, pkr, calculatePersonalTrainingFee } from "../utils/fees";
import type { Member, Payment } from "../types";
import "./members.css";
export function message(e: unknown) {
  if (!(e instanceof ZodError))
    return e instanceof Error ? e.message : "Unable to save.";
  const errors: Record<string, string> = {
    fullName: "Enter a full name between 2 and 80 characters.",
    phone:
      "Enter 10 to 15 phone digits. Spaces, hyphens and a leading + are allowed.",
    emergencyPhone: "Check the emergency phone number. Use 10 to 15 digits.",
    dateOfBirth: "Date of birth must be in the past.",
    email: "Enter a valid email address or leave it blank.",
    joiningDate: "Select a valid joining date.",
  };
  const issue = e.issues[0];
  return (
    errors[String(issue.path.at(-1))] ??
    "Check " + issue.path.join(" ") + ". " + issue.message
  );
}
export function PackageFields({
  choice: c,
  change,
  visitor = false,
  memberId,
}: {
  choice: Choice;
  change: (c: Choice) => void;
  visitor?: boolean;
  memberId?: string;
}) {
  const d = useApp((s) => s.data!),
    g = d.settings;
  const plan = d.plans.find((x) => x.id === c.planId);
  let q, problem;
  try {
    if (plan) q = quote(d, c, memberId);
  } catch (e) {
    problem = message(e);
  }
  return (
    <>
      {!visitor && (
        <label>
          Membership plan
          <select
            aria-label="Membership plan"
            value={c.planId}
            onChange={(e) =>
              change({ planId: e.target.value, training: false })
            }
          >
            <option value="">No plan selected</option>
            {d.plans
              .filter((x) => x.active)
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} · {pkr(p.price)}
                </option>
              ))}
          </select>
        </label>
      )}
      {plan && (
        <>
          {g.personalTrainingEnabled ? (
            <>
              <label>
                Personal training *
                <select
                  value={c.training ? "yes" : "no"}
                  onChange={(e) =>
                    change({
                      ...c,
                      training: e.target.value === "yes",
                      trainerId: undefined,
                    })
                  }
                >
                  <option value="no">No training</option>
                  <option value="yes">Include personal training</option>
                </select>
              </label>
              <small>
                Optional training for the full term ·{" "}
                {pkr(calculatePersonalTrainingFee(g, plan.durationMonths))}
              </small>
              {c.training && (
                <label>
                  {visitor ? "Preferred trainer" : "Assign trainer"}
                  <select
                    value={c.trainerId ?? ""}
                    onChange={(e) =>
                      change({ ...c, trainerId: e.target.value || undefined })
                    }
                  >
                    <option value="">
                      {visitor ? "No preference" : "Assign later"}
                    </option>
                    {d.trainers
                      .filter(
                        (t) => (!visitor || t.publicVisible) && eligible(d, t),
                      )
                      .map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.fullName}
                        </option>
                      ))}
                  </select>
                </label>
              )}
            </>
          ) : (
            <small>Personal training unavailable</small>
          )}
          {!visitor && (
            <>
              <label>
                Discount
                <select
                  aria-label="Discount"
                  value={c.discountType ?? "none"}
                  onChange={(e) =>
                    change({
                      ...c,
                      discountType: e.target.value as Choice["discountType"],
                      discountValue: 0,
                    })
                  }
                >
                  <option value="none">None</option>
                  <option value="fixed">Fixed amount</option>
                  <option value="percentage">Percentage</option>
                </select>
              </label>
              {c.discountType && c.discountType !== "none" && (
                <label>
                  Discount {c.discountType === "fixed" ? "(PKR)" : "(%)"}
                  <input
                    key={c.discountType}
                    type="number"
                    min="0"
                    step={c.discountType === "fixed" ? ".01" : "1"}
                    required
                    defaultValue="0"
                    onChange={(e) =>
                      change({
                        ...c,
                        discountValue: Math.round(
                          Number(e.target.value) *
                            (c.discountType === "fixed" ? 100 : 1),
                        ),
                      })
                    }
                  />
                </label>
              )}
            </>
          )}
          {problem && <div role="alert">{problem}</div>}
          {q && (
            <div className="bill" aria-live="polite">
              <h3>{visitor ? "Cost estimate" : "Invoice preview"}</h3>
              <div>
                Membership fee <span>{pkr(plan.price)}</span>
              </div>
              <div>
                {visitor ? "Estimated admission" : "Admission due"}{" "}
                <span>{pkr(q.admission)}</span>
              </div>
              <div>
                Personal training <span>{pkr(q.training)}</span>
              </div>
              {!!q.discount && (
                <div>
                  Discount <span>− {pkr(q.discount)}</span>
                </div>
              )}
              <div>
                {visitor ? "Estimated total payable" : "Total payable"}{" "}
                <span>{pkr(q.total)}</span>
              </div>
            </div>
          )}
        </>
      )}
    </>
  );
}
export function Application() {
  const { planId } = useParams(),
    { pathname, state } = useLocation(),
    d = useApp((s) => s.data!);
  const plan = d.plans.find((p) => p.id === planId);
  return (
    <div className="wrap blockspace members">
      {pathname === "/subscription-success" ? (
        <div className="card stack">
          <CheckCircle2 size={42} className="text-blue-400" />
          {state?.code ? (
            <>
              <h2>Application received</h2>
              <p>
                {state.code} · Pending administrator review. Your membership is
                not active.
              </p>
            </>
          ) : (
            <h2>No application selected</h2>
          )}
          <Link to="/">Return home</Link>
        </div>
      ) : plan?.active && d.settings.publicSubscriptionsEnabled ? (
        <Registration key={plan.id} publicPlan={plan.id} />
      ) : (
        <>
          <h1>Membership unavailable</h1>
          {!d.settings.publicSubscriptionsEnabled && (
            <p>
              Online applications are closed. Contact the gym for membership
              enquiries.
            </p>
          )}
        </>
      )}
      <Link className="accent" to="/plans">
        Back to plans
      </Link>
    </div>
  );
}
export function Registration({
  member: m,
  publicPlan,
}: {
  member?: Member;
  publicPlan?: string;
}) {
  const visitor = !!publicPlan,
    d = useApp((s) => s.data!),
    navigate = useNavigate();
  const [phone, setPhone] = useState(m?.phone ?? ""),
    [choice, setChoice] = useState<Choice>({
      planId: publicPlan ?? "",
      training: false,
    }),
    [photo, setPhoto] = useState(m?.profilePhoto),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    lock = useRef(false);
  const duplicates = visitor ? [] : matches(d, phone, m?.id);
  const plan = d.plans.find((p) => p.id === choice.planId);
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (lock.current || busy) return;
    lock.current = true;
    const f = new FormData(e.currentTarget),
      get = (key: string) => String(f.get(key) ?? "").trim();
    const person: Person = {
      fullName: get("fullName"),
      phone: phone.trim(),
      joiningDate: get("joiningDate"),
      address: get("address") || undefined,
      email: get("email") || undefined,
      gender: get("gender") || undefined,
      dateOfBirth: get("dateOfBirth") || undefined,
      emergencyContact: get("emergencyContact") || undefined,
      emergencyPhone: get("emergencyPhone") || undefined,
      notes: get("notes") || undefined,
      profilePhoto: photo,
    };
    try {
      let result = "";
      useApp.getState().commit((draft) => {
        if (visitor)
          result = apply(
            draft,
            person,
            choice,
            f.has("terms"),
            get("message") || undefined,
          );
        else {
          const saved = savePerson(draft, person, f.has("duplicate"), m?.id);
          result = saved.id;
          if (!m && choice.planId)
            enroll(draft, saved, person.joiningDate, {
              ...choice,
              initial: paisa(get("initial") || "0"),
              method: get("method") as Payment["method"],
            });
        }
      });
      if (visitor)
        navigate("/subscription-success", {
          replace: true,
          state: { code: result },
        });
      else navigate("/admin/members/" + result, { replace: true });
    } catch (e) {
      lock.current = false;
      setError(message(e));
    }
  }
  return (
    <>
      <div className="eyebrow">
        {visitor ? "Membership application" : "Member records"}
      </div>
      <h1>
        {visitor
          ? plan?.name + " membership"
          : m
            ? "Edit member"
            : "Add member"}
      </h1>
      <form onSubmit={submit} className="columns">
        <section className="card stack">
          <h2>Personal details</h2>
          {!visitor && (
            <div className="stack">
              {photo && (
                <img
                  src={photo}
                  alt="Profile preview"
                  className="size-20 rounded-full"
                />
              )}
              <label>
                Profile photo
                <input
                  type="file"
                  disabled={busy}
                  accept="image/jpeg,image/png,image/webp"
                  onChange={async (e) => {
                    const input = e.currentTarget,
                      file = input.files?.[0];
                    if (!file) return;
                    setBusy(true);
                    setError("");
                    try {
                      setPhoto(await compressPhoto(file));
                    } catch (err) {
                      setError(message(err));
                      input.value = "";
                    } finally {
                      setBusy(false);
                    }
                  }}
                />
              </label>
              {photo && (
                <button
                  className="text-blue-300 justify-self-start"
                  type="button"
                  onClick={(e) => {
                    setPhoto(undefined);
                    e.currentTarget.form!.querySelector<HTMLInputElement>(
                      "input[type=file]",
                    )!.value = "";
                  }}
                >
                  Remove photo
                </button>
              )}
            </div>
          )}
          <div className="fields">
            <label>
              Full name *
              <input
                required
                name="fullName"
                minLength={2}
                maxLength={80}
                defaultValue={m?.fullName}
              />
            </label>
            <label>
              Phone number *
              <input
                required
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="03001234567"
              />
            </label>
            <label>
              Email address
              <input type="email" name="email" defaultValue={m?.email} />
            </label>
            <label>
              Gender
              <input name="gender" defaultValue={m?.gender} />
            </label>
            <label>
              Date of birth
              <input
                type="date"
                name="dateOfBirth"
                defaultValue={m?.dateOfBirth}
              />
            </label>
            <label>
              {visitor ? "Preferred joining date" : "Joining date"} *
              <input
                required
                type="date"
                name="joiningDate"
                min={visitor ? today() : undefined}
                defaultValue={m?.joiningDate ?? today()}
              />
            </label>
            {!visitor && (
              <>
                <label>
                  Emergency contact
                  <input
                    name="emergencyContact"
                    defaultValue={m?.emergencyContact}
                  />
                </label>
                <label>
                  Emergency phone
                  <input
                    name="emergencyPhone"
                    type="tel"
                    defaultValue={m?.emergencyPhone}
                  />
                </label>
              </>
            )}
          </div>
          <label>
            Address
            <input name="address" defaultValue={m?.address} />
          </label>
          <label>
            {visitor ? "Additional message" : "Notes"}
            <textarea
              name={visitor ? "message" : "notes"}
              defaultValue={m?.notes}
              maxLength={500}
            />
          </label>
          {!!duplicates.length && (
            <label key={phone} className="warning">
              <input name="duplicate" required type="checkbox" /> Duplicate
              phone used by{" "}
              {duplicates
                .map((x) => x.memberCode + " " + x.fullName)
                .join(", ")}
              . I confirm this number is shared.
            </label>
          )}
        </section>
        <section className="card stack">
          <h2>
            {visitor ? plan?.name + " plan" : m ? m.memberCode : "Membership"}
          </h2>
          {!m && (
            <PackageFields
              choice={choice}
              change={setChoice}
              visitor={visitor}
            />
          )}
          {visitor ? (
            <>
              <small>
                Final fees are confirmed by the administrator. This demo shares
                applications only on this browser profile and site. No online
                payment.
              </small>
              <label>
                <input required name="terms" type="checkbox" /> I accept the
                membership terms. My details are accurate and membership
                requires approval and full payment.
              </label>
            </>
          ) : !m && plan ? (
            <>
              <label>
                Initial payment (PKR)
                <input
                  type="number"
                  name="initial"
                  min="0"
                  step=".01"
                  defaultValue="0"
                />
              </label>
              <label>
                Payment method
                <select name="method">
                  {[
                    "cash",
                    "bank_transfer",
                    "easypaisa",
                    "jazzcash",
                    "card",
                    "other",
                  ].map((x) => (
                    <option key={x} value={x}>
                      {x.replace("_", " ")}
                    </option>
                  ))}
                </select>
              </label>
              <small>
                Record only payments already received. Full payment is required
                for activation.
              </small>
            </>
          ) : (
            <small>
              {m
                ? "Editing contact details preserves membership and payment history."
                : "Choose a plan to include a subscription and invoice."}
            </small>
          )}
          {error && <div role="alert">{error}</div>}
          <button disabled={busy} className="btn">
            {busy
              ? "Compressing…"
              : visitor
                ? "Submit application"
                : m
                  ? "Save changes"
                  : "Register member"}
          </button>
          {!visitor && (
            <Link to={m ? "/admin/members/" + m.id : "/admin/members"}>
              Cancel
            </Link>
          )}
        </section>
      </form>
    </>
  );
}
