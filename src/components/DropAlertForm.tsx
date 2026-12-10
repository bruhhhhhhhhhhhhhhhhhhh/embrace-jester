import { type FormEvent, useId, useState } from "react";
import { Link } from "react-router-dom";
import { apiFetch } from "@/lib/api";
import { cn } from "@/lib/utils";

type Status = { tone: "idle" | "ok" | "error"; message: string };

type DropAlertFormProps = {
  source: string;
  className?: string;
  /** Button text. */
  cta?: string;
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Email capture for drop alerts. Visible label, inline error, polite live region. */
const DropAlertForm = ({ source, className, cta = "Get alerts" }: DropAlertFormProps) => {
  const id = useId();
  const inputId = `${id}-email`;
  const noteId = `${id}-note`;
  const statusId = `${id}-status`;
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<Status>({ tone: "idle", message: "" });

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalized = email.trim().toLowerCase();
    if (!EMAIL_PATTERN.test(normalized)) {
      setStatus({ tone: "error", message: "That email looks off. Check for a typo." });
      return;
    }
    setSubmitting(true);
    setStatus({ tone: "idle", message: "" });
    try {
      await apiFetch<{ ok: boolean }>("/api/newsletter/subscribe", {
        method: "POST",
        body: JSON.stringify({ email: normalized, source }),
      });
      setStatus({ tone: "ok", message: "You're on the list. The court will write when the drop opens." });
      setEmail("");
    } catch {
      setStatus({
        tone: "error",
        message: "We couldn't save that just now. Try again in a minute.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const invalid = status.tone === "error";

  return (
    <form className={cn("w-full", className)} onSubmit={onSubmit} noValidate>
      <label htmlFor={inputId} className="label mb-2 block text-ej-bone">
        Email for drop alerts
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          id={inputId}
          type="email"
          name="email"
          inputMode="email"
          autoComplete="email"
          spellCheck={false}
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          aria-invalid={invalid || undefined}
          aria-describedby={`${statusId} ${noteId}`}
          placeholder="you@example.com"
          className="h-12 w-full min-w-0 sm:w-auto sm:flex-1 border border-ej-field bg-ej-black px-4 text-base text-ej-bone placeholder:text-[#8a857d] focus:border-ej-bone focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ej-bone aria-[invalid]:border-ej-red-text"
        />
        <button
          type="submit"
          disabled={submitting}
          className="label h-12 shrink-0 bg-ej-bone px-6 text-ej-black transition-colors hover:bg-white disabled:opacity-60"
        >
          {submitting ? "Saving…" : cta}
        </button>
      </div>
      <p
        id={statusId}
        role="status"
        aria-live="polite"
        className={cn(
          "mt-2 min-h-[1.25rem] text-sm",
          status.tone === "error" ? "text-ej-red-text" : "text-ej-bone"
        )}
      >
        {status.message}
      </p>
      <p id={noteId} className="text-xs leading-relaxed text-ej-mute">
        Drop news and the odd joke. Unsubscribe any time. See our{" "}
        <Link to="/privacy" className="underline underline-offset-2 hover:text-ej-bone">
          privacy policy
        </Link>
        .
      </p>
    </form>
  );
};

export default DropAlertForm;
