import { useState, useEffect, useRef, type ReactNode } from "react";
import { useBlocker } from "react-router-dom";
export function saved(form: HTMLFormElement) {
  form.dispatchEvent(new Event("settings-saved", { bubbles: true }));
}
export default function SettingsGuard({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null),
    dirty = useRef(new Set<HTMLFormElement>()),
    [count, set] = useState(0),
    [version, reset] = useState(0);
  const blocker = useBlocker(count > 0);
  useEffect(() => {
    if (blocker.state === "blocked") {
      if (confirm("Discard unsaved settings and leave?")) blocker.proceed();
      else blocker.reset();
    }
  }, [blocker]);
  useEffect(() => {
    const node = ref.current!;
    function clear(e: Event) {
      dirty.current.delete(e.target as HTMLFormElement);
      set(dirty.current.size);
    }
    function protect(e: BeforeUnloadEvent) {
      if (dirty.current.size) {
        e.preventDefault();
        e.returnValue = true;
      }
    }
    function logout(e: MouseEvent) {
      const button = (e.target as HTMLElement).closest(".profile button");
      if (
        button &&
        dirty.current.size &&
        !confirm("Discard unsaved changes and log out?")
      ) {
        e.preventDefault();
        e.stopPropagation();
      }
    }
    function mark(e: Event) {
      dirty.current.add(e.target as HTMLFormElement);
      set(dirty.current.size);
    }
    node.addEventListener("draft-change", mark);
    node.addEventListener("settings-saved", clear);
    window.addEventListener("beforeunload", protect);
    document.addEventListener("click", logout, true);
    return () => {
      node.removeEventListener("draft-change", mark);
      node.removeEventListener("settings-saved", clear);
      window.removeEventListener("beforeunload", protect);
      document.removeEventListener("click", logout, true);
    };
  }, []);
  return (
    <div
      ref={ref}
      onChangeCapture={(e) => {
        const form = (e.target as HTMLElement).closest("form");
        if (form) {
          dirty.current.add(form);
          set(dirty.current.size);
        }
      }}
    >
      {count > 0 && (
        <div className="pending-settings">
          <strong>
            Unsaved changes · {count} {count === 1 ? "section" : "sections"}
          </strong>
          <button
            type="button"
            onClick={() => {
              dirty.current.clear();
              set(0);
              reset((v) => v + 1);
            }}
          >
            Discard changes
          </button>
        </div>
      )}
      <div key={version}>{children}</div>
    </div>
  );
}
