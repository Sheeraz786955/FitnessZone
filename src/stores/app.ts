import { reminders } from "../services/reminders";
import { evaluate } from "../services/ledger";
import { today } from "../utils/date";
import { create } from "zustand";
import { toast } from "sonner";
import { storageLimit, flag, keys, load, save, raw } from "../services/storage";
import type { FitZoneAppData } from "../types";
interface State {
  data?: FitZoneAppData;
  error?: string;
  auth: boolean;
  collapsed: boolean;
  session: (active: boolean, remember?: boolean) => void;
  toggle: () => void;
  commit: (change: (draft: FitZoneAppData) => void) => void;
}
function initial() {
  try {
    return { data: load(), auth: flag("auth"), collapsed: flag("ui") };
  } catch (e) {
    return {
      error: e instanceof Error ? e.message : "Storage unavailable",
      auth: false,
      collapsed: false,
    };
  }
}
export const useApp = create<State>((set, get) => ({
  ...initial(),
  session(active, remember = false) {
    flag("auth", active && remember);
    set({ auth: active });
  },
  toggle() {
    try {
      set({ collapsed: flag("ui", !get().collapsed) });
    } catch {
      toast.error("Unable to save sidebar preference");
    }
  },
  commit(change) {
    const data = get().data;
    if (data) {
      set({
        data: save(data, (draft) => {
          change(draft);
          evaluate(draft);
          reminders(draft);
        }),
      });
      warnSize();
    }
  },
}));
export function warnSize() {
  try {
    if ((raw()?.length ?? 0) * 2 > storageLimit * 0.9)
      toast.warning("Local records are approaching 3 MB. Back up your data.");
  } catch {
    /* handled at startup */
  }
}
window.addEventListener("storage", (e) => {
  if (e.key === keys.data || !e.key)
    toast.warning("Local records changed. Reload before editing.", {
      duration: Infinity,
      action: { label: "Reload", onClick: () => location.reload() },
    });
  if ((e.key === keys.auth || !e.key) && !e.newValue)
    useApp.setState({ auth: false });
});

let lastDay = today();
export function refreshLifecycle() {
  const { data } = useApp.getState();
  if (!data) return;
  try {
    const draft = structuredClone(data);
    const changed = evaluate(draft);
    if (reminders(draft) || changed)
      useApp.setState({ data: save(data, (x) => Object.assign(x, draft)) });
    else if (lastDay !== today()) useApp.setState({ data: draft });
    lastDay = today();
  } catch (e) {
    toast.error(
      e instanceof Error ? e.message : "Could not update memberships",
    );
  }
}
window.addEventListener("focus", refreshLifecycle);
window.setInterval(refreshLifecycle, 60000);
refreshLifecycle();
