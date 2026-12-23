import { useState } from "react";
import { toast } from "sonner";
import { assignTrainer, eligible, trainable } from "../services/trainers";
import { useApp } from "../stores/app";
import type { Subscription } from "../types";
export function Assignment({ s }: { s: Subscription }) {
  const d = useApp((x) => x.data!),
    [error, setError] = useState("");
  if (!trainable(s)) return null;
  const current = d.trainerAssignments.find(
    (a) => a.subscriptionId === s.id && !a.endedAt,
  );
  const t = d.trainers.find((x) => x.id === current?.trainerId);
  function save(id?: string) {
    try {
      useApp.getState().commit((x) => assignTrainer(x, s.id, id));
      setError("");
      toast.success(id ? "Assignment saved" : "Assignment ended");
    } catch (e) {
      setError((e as Error).message);
    }
  }
  return (
    <form
      key={current?.id ?? "empty"}
      className="card stack"
      onSubmit={(e) => {
        e.preventDefault();
        save(String(new FormData(e.currentTarget).get("trainer")));
      }}
    >
      <strong>
        {s.subscriptionCode} · {t?.fullName ?? "Unassigned"}
      </strong>
      {t?.status !== "active" && (
        <div className="warning">
          {s.activatedAt
            ? "Replacement required · General access is unchanged."
            : "Eligible trainer required before activation."}
        </div>
      )}
      <label>
        Trainer assignment
        <select
          aria-label="Trainer assignment"
          name="trainer"
          defaultValue=""
          required
        >
          <option value="">Select trainer</option>
          {d.trainers
            .filter((x) => eligible(d, x) && x.id !== t?.id)
            .map((x) => (
              <option key={x.id} value={x.id}>
                {x.fullName} · {x.trainerCode}
              </option>
            ))}
        </select>
      </label>
      {error && <div role="alert">{error}</div>}
      <button className="btn">
        {current ? "Reassign trainer" : "Assign trainer"}
      </button>
      {current && (
        <button
          type="button"
          className="outlineBtn"
          onClick={() => {
            if (
              confirm(
                "End this assignment? Training charges will stay unchanged.",
              )
            )
              save();
          }}
        >
          Remove assignment
        </button>
      )}
    </form>
  );
}
