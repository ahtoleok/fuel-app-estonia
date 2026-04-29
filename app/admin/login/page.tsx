import { Suspense } from "react";
import LoginForm from "./LoginForm";
import Logo from "@/components/brand/Logo";

export const metadata = {
  title: "Admin sisselogimine — Kütusehind.ee",
  robots: { index: false, follow: false },
};

export default function AdminLoginPage() {
  return (
    <main className="flex min-h-svh flex-1 flex-col items-center justify-center p-6">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex justify-center">
          <Logo />
        </div>
        <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
          <h1 className="text-lg font-bold text-zinc-900">Admin</h1>
          <p className="mt-1 text-xs text-zinc-500">
            Sisestage administraatori andmed.
          </p>
          <Suspense>
            <LoginForm />
          </Suspense>
        </div>
      </div>
    </main>
  );
}
