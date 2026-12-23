import { useApp } from "../../stores/app";
import { useRef, useEffect, type ComponentProps, type ReactNode } from "react";
import { Dumbbell, LoaderCircle } from "lucide-react";
export function Brand({ mini = false }) {
  const s = useApp((x) => x.data!.settings);
  return (
    <div className="brand" title={s.gymName}>
      <span>
        {s.logo ? (
          <img className="size-10 object-contain" alt="" src={s.logo} />
        ) : (
          <Dumbbell size={24} />
        )}
      </span>
      {!mini && (
        <div>
          {s.gymName === "FitZone Fitness" ? (
            <>
              Fit<b>Zone</b>
              <small>FITNESS</small>
            </>
          ) : (
            <strong className="gymbrand">{s.gymName}</strong>
          )}
        </div>
      )}
    </div>
  );
}
export function Button(props: ComponentProps<"button">) {
  return <button {...props} className={"btn " + (props.className ?? "")} />;
}
export function Card({ children }: ComponentProps<"section">) {
  return <section className="card">{children}</section>;
}
export function Badge({ children }: { children: ReactNode }) {
  return <span className="badge">{children}</span>;
}
export function ErrorMessage({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="text-red-400">
      {children}
    </p>
  );
}
export function Loading() {
  return <LoaderCircle className="animate-spin" aria-label="Loading" />;
}
export function Empty({ children }: { children: ReactNode }) {
  return (
    <Card>
      <p className="text-zinc-400">{children}</p>
    </Card>
  );
}
export function Dialog({
  children,
  close,
  label,
}: {
  children: ReactNode;
  close: () => void;
  label: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      aria-label={label}
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      {children}
    </dialog>
  );
}
