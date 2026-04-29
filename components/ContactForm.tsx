"use client";

import { useState } from "react";
import { CheckCircle2, Send } from "lucide-react";

type Status = "idle" | "submitting" | "success" | "error";

export default function ContactForm() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus("submitting");
    setErrorMsg(null);
    const res = await fetch("/api/contact", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, message }),
    });
    if (!res.ok) {
      const j = (await res.json().catch(() => ({}))) as { error?: string };
      setErrorMsg(j.error ?? "Saatmine ebaõnnestus");
      setStatus("error");
      return;
    }
    setStatus("success");
    setName("");
    setEmail("");
    setMessage("");
  }

  if (status === "success") {
    return (
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center dark:border-emerald-900/60 dark:bg-emerald-950/40">
        <CheckCircle2
          className="mx-auto h-10 w-10 text-emerald-600"
          strokeWidth={1.6}
        />
        <h2 className="mt-2 text-base font-semibold">Aitäh!</h2>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          Sõnum on saadetud. Vastame esimesel võimalusel.
        </p>
        <button
          type="button"
          onClick={() => setStatus("idle")}
          className="mt-4 text-xs font-medium text-emerald-700 underline-offset-2 hover:underline dark:text-emerald-400"
        >
          Saada uus sõnum
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3" noValidate>
      <Field label="Nimi" hint="Valikuline">
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoComplete="name"
          maxLength={200}
          className="input"
        />
      </Field>

      <Field label="E-post" required>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
          required
          maxLength={320}
          className="input"
        />
      </Field>

      <Field label="Sõnum" required>
        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          required
          rows={6}
          maxLength={5000}
          className="input resize-y"
          placeholder="Tagasiside, parandus või äriküsimus…"
        />
      </Field>

      {errorMsg ? (
        <p className="rounded-md bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-950/40 dark:text-red-400">
          {errorMsg}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={status === "submitting"}
        className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-60"
      >
        <Send className="h-4 w-4" />
        {status === "submitting" ? "Saadan…" : "Saada sõnum"}
      </button>

      <style>{`
        .input {
          width: 100%;
          border-radius: 0.625rem;
          border: 1px solid rgb(228 228 231);
          background: white;
          padding: 0.625rem 0.75rem;
          font-size: 0.875rem;
          outline: none;
        }
        .input:focus {
          border-color: rgb(16 185 129);
          box-shadow: 0 0 0 3px rgb(16 185 129 / 0.12);
        }
        .dark .input {
          background: rgb(24 24 27);
          border-color: rgb(63 63 70);
          color: rgb(244 244 245);
        }
      `}</style>
    </form>
  );
}

function Field({
  label,
  required,
  hint,
  children,
}: {
  label: string;
  required?: boolean;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1 flex items-baseline gap-2 text-xs font-medium text-zinc-700 dark:text-zinc-300">
        {label}
        {required ? <span className="text-red-500">*</span> : null}
        {hint ? (
          <span className="text-[10px] font-normal text-zinc-400">({hint})</span>
        ) : null}
      </span>
      {children}
    </label>
  );
}
