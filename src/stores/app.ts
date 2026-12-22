import { create } from "zustand";
import { toast } from "sonner";
import { flag, keys, load, save, raw } from "../services/storage";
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
      set({ data: save(data, change) });
      warnSize();
    }
  },
}));
export function warnSize() {
  try {
    if ((raw()?.length ?? 0) * 2 > 2700000)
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
