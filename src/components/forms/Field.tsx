import type { ComponentProps, ReactNode } from "react";
export function Input(props: ComponentProps<"input">) {
  return <input {...props} className="field" />;
}
export function Field({
  label,
  error,
  children,
  id,
}: {
  label: string;
  error?: string;
  children: ReactNode;
  id: string;
}) {
  return (
    <div>
      <label htmlFor={id}>{label}</label>
      <div className="relative mt-2">{children}</div>
      {error && (
        <p role="alert" id={id + "-error"} className="text-red-400 mt-1">
          {error}
        </p>
      )}
    </div>
  );
}
