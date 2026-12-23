import { useState, useRef } from "react";
import { DatabaseBackup, Download, Upload } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "../../stores/app";
import {
  sizeOf,
  limit,
  formatSize,
  parseBackup,
  exportBackup,
  replaceData,
  type Operation,
} from "../../services/backup";
import type { FitZoneAppData } from "../../types";
const labels = {
  restore: "Restore backup",
  reset: "Reset demo data",
  clear: "Clear all gym data",
};
export default function Backup() {
  const d = useApp((x) => x.data!),
    used = sizeOf(d),
    [preview, show] = useState<FitZoneAppData>(),
    [action, select] = useState<Operation>(),
    [error, set] = useState(""),
    [busy, loading] = useState(false),
    [phrase, type] = useState(""),
    [confirmed, confirm] = useState(false),
    file = useRef<HTMLInputElement>(null);
  function choose(op?: Operation) {
    select(op);
    set("");
    type("");
    confirm(false);
    if (op !== "restore") {
      show(undefined);
      if (file.current) file.current.value = "";
    }
  }
  function backup() {
    try {
      const stamp = exportBackup(d);
      useApp.getState().commit((x) => {
        x.settings.lastBackupAt = stamp;
      });
      set("");
      toast.success("Backup download requested. Check your downloads.");
    } catch (e) {
      set((e as Error).message);
    }
  }
  return (
    <div className="members stack">
      <div className="eyebrow">Browser storage</div>
      <h1>Data management</h1>
      <section className="card stack">
        <div className="line">
          <h2>Local data</h2>
          <span>
            {formatSize(used)} / {formatSize(limit)} target
          </span>
        </div>
        <progress
          className="w-full accent-blue-500"
          max={limit}
          value={Math.min(limit, used)}
        />
        <small>
          Estimated UTF-16 size of gym records. The browser quota varies.
          Authentication and interface preferences are excluded.
        </small>
        {used >= limit * 0.9 && (
          <div className="warning">
            Approaching or above the storage target. Back up now and limit new
            photos.
          </div>
        )}
        <div>
          Last backup export ·{" "}
          {d.settings.lastBackupAt
            ? new Date(d.settings.lastBackupAt).toLocaleString("en-GB", {
                timeZone: "Asia/Karachi",
              }) + " Karachi"
            : "Never"}
        </div>
        <small>
          Keep the downloaded JSON private. It contains personal and financial
          records. Verify the file was saved before replacing anything.
        </small>
        <button className="btn" onClick={backup}>
          <Download size={18} />
          Export JSON backup
        </button>
      </section>
      <section className="card stack">
        <h2 className="identity">
          <Upload size={18} />
          Restore from JSON
        </h2>
        <label>
          Backup file
          <input
            disabled={busy}
            ref={file}
            type="file"
            accept=".json,application/json"
            onChange={async (e) => {
              const f = e.currentTarget.files?.[0];
              show(undefined);
              select(undefined);
              set("");
              confirm(false);
              type("");
              if (!f) return;
              loading(true);
              try {
                const candidate = parseBackup(await f.text());
                show(candidate);
                choose("restore");
              } catch (err) {
                set((err as Error).message);
                e.target.value = "";
              } finally {
                loading(false);
              }
            }}
          />
        </label>
        {busy && <p>Checking backup…</p>}
        {preview && (
          <>
            <strong>
              Import preview · {preview.settings.gymName} ·{" "}
              {formatSize(sizeOf(preview))}
            </strong>
            <div className="fields">
              {Object.entries(preview)
                .filter(([, v]) => Array.isArray(v))
                .map(([key, list]) => (
                  <div className="line capitalize" key={key}>
                    {key.replace(/[A-Z]/g, (x) => " " + x)}{" "}
                    <strong>{Array.isArray(list) ? list.length : 0}</strong>
                  </div>
                ))}
            </div>
            {sizeOf(preview) >= limit * 0.9 && (
              <div className="warning">
                This backup is near or above the storage target.
              </div>
            )}
          </>
        )}
      </section>
      <section className="card stack">
        <h2 className="identity">
          <DatabaseBackup size={20} />
          Replace gym records
        </h2>
        <small>
          Reset loads fictional records and default plans. Clear removes
          operational history and restores default settings while keeping your
          four plans.
        </small>
        <div className="line">
          {(["reset", "clear"] as const).map((op) => (
            <button
              className="outlineBtn text-red-300"
              key={op}
              disabled={busy}
              onClick={() => choose(op)}
            >
              {labels[op]}
            </button>
          ))}
        </div>
      </section>
      {action && (
        <form
          key={action}
          className="card stack"
          onSubmit={(e) => {
            e.preventDefault();
            try {
              useApp
                .getState()
                .commit((x) =>
                  replaceData(x, action, confirmed, phrase, preview),
                );
              location.reload();
            } catch (err) {
              set((err as Error).message);
            }
          }}
        >
          <h2>{labels[action]}</h2>
          <div className="warning">
            This replaces the current records without merging. You cannot undo
            it here. The app will reload and temporary sessions will end.
          </div>
          <button type="button" className="link" onClick={backup}>
            Download current backup first
          </button>
          {action === "clear" && (
            <label>
              Type DELETE to clear
              <input
                autoComplete="off"
                required
                value={phrase}
                onChange={(e) => type(e.target.value)}
              />
            </label>
          )}
          <label>
            <input
              type="checkbox"
              required
              checked={confirmed}
              onChange={(e) => confirm(e.target.checked)}
            />{" "}
            I confirm replacement of the current gym records.
          </label>
          <button
            className="btn"
            disabled={!confirmed || (action === "clear" && phrase !== "DELETE")}
          >
            Confirm {labels[action].toLowerCase()}
          </button>
          <button type="button" onClick={() => choose()}>
            Cancel
          </button>
        </form>
      )}
      {error && <div role="alert">{error}</div>}
    </div>
  );
}
