import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { useApp } from "../../stores/app";
import { paisa, pkr, admissionState, waiveAdmission } from "../../utils/fees";
import { Button, ErrorMessage } from "../../components/ui";
import type { FitZoneAppData, MembershipPlan } from "../../types";
import "./pricing.css";
function useSave(change: (d: FitZoneAppData, f: FormData) => void) {
  const [error, set] = useState("");
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    try {
      useApp.getState().commit((d) => change(d, form));
      set("");
      toast.success("Changes saved");
    } catch (e) {
      set(e instanceof Error ? e.message : "Unable to save");
    }
  }
  return { submit, error };
}
function Amount({
  label,
  name,
  value,
}: {
  label: string;
  name: string;
  value: number;
}) {
  return (
    <label>
      {label}
      <input
        name={name}
        required
        inputMode="decimal"
        defaultValue={value / 100}
      />
    </label>
  );
}
function Edit({ plan }: { plan: MembershipPlan }) {
  const { submit, error } = useSave((d, f) => {
    const p = d.plans.find((x) => x.id === plan.id)!;
    const price = paisa(String(f.get("price")));
    if (!price) throw Error("Enter a positive price.");
    Object.assign(p, {
      price,
      description: String(f.get("description")).trim(),
      benefits: String(f.get("benefits"))
        .split("\n")
        .map((x) => x.trim())
        .filter(Boolean),
      active: f.has("active"),
      featured: f.has("featured"),
      updatedAt: new Date().toISOString(),
    });
  });
  return (
    <form className="card" onSubmit={submit} aria-label={plan.name}>
      <h2>
        {plan.name} · {plan.durationMonths} month
        {plan.durationMonths === 1 ? "" : "s"}
      </h2>
      <Amount label="Price (PKR)" name="price" value={plan.price} />
      <label>
        Description
        <textarea name="description" defaultValue={plan.description} />
      </label>
      <label>
        Benefits (one per line)
        <textarea name="benefits" defaultValue={plan.benefits.join("\n")} />
      </label>
      <div className="flex flex-wrap gap-5">
        <label>
          <input type="checkbox" name="active" defaultChecked={plan.active} />{" "}
          Available
        </label>
        <label>
          <input
            type="checkbox"
            name="featured"
            defaultChecked={plan.featured}
          />{" "}
          Featured
        </label>
      </div>
      {error && <ErrorMessage>{error}</ErrorMessage>}
      <Button>Save {plan.name}</Button>
    </form>
  );
}
function Fees() {
  const d = useApp((s) => s.data!),
    s = d.settings;
  const { submit, error } = useSave(({ settings }, f) =>
    Object.assign(settings, {
      admissionFeeEnabled: f.has("admission"),
      admissionFee: paisa(String(f.get("fee"))),
      personalTrainingEnabled: f.has("training"),
      personalTrainerMonthlyFee: paisa(String(f.get("rate"))),
      updatedAt: new Date().toISOString(),
    }),
  );
  return (
    <form className="card" onSubmit={submit}>
      <h2>Membership fees</h2>
      <p className="muted">
        Changes apply to new obligations and future training selections.
      </p>
      <label>
        <input
          name="admission"
          type="checkbox"
          defaultChecked={s.admissionFeeEnabled}
        />{" "}
        Enable admission fee
      </label>
      <Amount
        label="One-time admission (PKR)"
        name="fee"
        value={s.admissionFee}
      />
      <label>
        <input
          name="training"
          type="checkbox"
          defaultChecked={s.personalTrainingEnabled}
        />{" "}
        Enable personal training
      </label>
      <Amount
        label="Monthly training rate (PKR)"
        name="rate"
        value={s.personalTrainerMonthlyFee}
      />
      {error && <ErrorMessage>{error}</ErrorMessage>}
      <Button>Save fees</Button>
    </form>
  );
}
function Waivers() {
  const d = useApp((s) => s.data!);
  const options = d.admissionObligations
    .map((a) => ({ ...a, ...admissionState(d, a.memberId) }))
    .filter((a) => a.balance > 0);
  const { submit, error } = useSave((draft, f) =>
    waiveAdmission(draft, String(f.get("member")), String(f.get("reason"))),
  );
  return (
    <form className="card" onSubmit={submit}>
      <h2>Admission waiver</h2>
      {options.length ? (
        <>
          <p className="muted">
            Waive only the remaining admission balance. Prior payments stay on
            record.
          </p>
          <label>
            Member and balance
            <select name="member" required defaultValue="">
              <option value="">Choose member</option>
              {options.map((a) => {
                const m = d.members.find((x) => x.id === a.memberId)!;
                return (
                  <option value={m.id} key={m.id}>
                    {m.memberCode} · {m.fullName} · {pkr(a.balance)}
                  </option>
                );
              })}
            </select>
          </label>
          <label>
            Waiver reason
            <textarea name="reason" required maxLength={500} />
          </label>
          <label>
            <input type="checkbox" required /> Confirm permanent waiver
          </label>
          {error && <ErrorMessage>{error}</ErrorMessage>}
          <Button>Waive outstanding admission</Button>
        </>
      ) : (
        <p className="muted">No outstanding admission fees.</p>
      )}
    </form>
  );
}
export default function Pricing({ fees }: { fees: boolean }) {
  const d = useApp((s) => s.data!);
  return (
    <div className="pricing">
      <div className="eyebrow">FitZone Fitness</div>
      <h1>{fees ? "Fee settings" : "Membership plans"}</h1>
      <Link
        className="text-blue-400 inline-block my-4"
        to={fees ? "/admin/plans" : "/admin/settings"}
      >
        {fees ? "Manage plans" : "Configure fees and waivers"} →
      </Link>
      <div className="editgrid">
        {fees ? (
          <>
            <Fees />
            <Waivers
              key={d.admissionObligations.map((a) => a.waivedAmount).join(",")}
            />
          </>
        ) : (
          d.plans.map((p) => <Edit plan={p} key={p.id} />)
        )}
      </div>
    </div>
  );
}
