import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowRight,
  Eye,
  EyeOff,
  Mail,
  LockKeyhole,
  Info,
  ArrowLeft,
} from "lucide-react";
import { Link } from "react-router-dom";
import { Field, Input } from "../components/forms/Field";
import { Button, ErrorMessage } from "../components/ui";
import { useApp } from "../stores/app";
const schema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password."),
  remember: z.boolean(),
});
const email = "admin@fitzone.com",
  password = "FitZone@123";
export function Login() {
  const gymName = useApp((s) => s.data!.settings.gymName);
  const [visible, show] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { remember: false },
  });
  return (
    <div className="login">
      <div className="eyebrow">Administrator portal</div>
      <h1>Welcome back</h1>
      <p className="muted">Sign in to manage {gymName}.</p>
      <form
        noValidate
        onSubmit={handleSubmit((v) => {
          if (v.email.toLowerCase() !== email || v.password !== password)
            return setError("root", {
              message: "Incorrect email or password.",
            });
          try {
            useApp.getState().session(true, v.remember);
          } catch {
            setError("root", {
              message:
                "Session storage unavailable. Check browser permissions.",
            });
          }
        })}
      >
        <Field id="email" label="Email address" error={errors.email?.message}>
          <Mail />
          <Input
            id="email"
            type="email"
            autoComplete="username"
            placeholder="you@example.com"
            aria-describedby="email-error"
            {...register("email")}
          />
        </Field>
        <Field id="password" label="Password" error={errors.password?.message}>
          <LockKeyhole />
          <Input
            id="password"
            type={visible ? "text" : "password"}
            autoComplete="current-password"
            placeholder="Enter your password"
            aria-describedby="password-error"
            {...register("password")}
          />
          <button
            type="button"
            className="eye"
            aria-label={visible ? "Hide password" : "Show password"}
            onClick={() => show(!visible)}
          >
            {visible ? <EyeOff /> : <Eye />}
          </button>
        </Field>
        <label className="flex items-center gap-2 cursor-pointer">
          <input type="checkbox" {...register("remember")} />
          Remember me
        </label>
        {errors.root && <ErrorMessage>{errors.root.message}</ErrorMessage>}
        <Button disabled={isSubmitting}>
          Sign in <ArrowRight size={18} />
        </Button>
      </form>
      <div className="demo">
        <div className="flex items-center gap-2 mb-2 text-blue-300 font-semibold">
          <Info size={16} />
          Demo credentials
        </div>
        <div>
          Email <strong>{email}</strong>
        </div>
        <div>
          Password <strong>{password}</strong>
        </div>
        <p className="mt-2 text-xs">
          Browser-only demo. No production security.
        </p>
      </div>
      <Link className="back" to="/">
        <ArrowLeft size={16} />
        Back to public website
      </Link>
    </div>
  );
}
