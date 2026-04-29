import Link from "next/link";
import LogoutButton from "./LogoutButton";
import Logo from "@/components/brand/Logo";

export const metadata = {
  title: "Admin — Kütusehind.ee",
  robots: { index: false, follow: false },
};

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-svh flex-col">
      <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center gap-4 px-4 py-3">
          <Logo />
          <span className="hidden rounded bg-zinc-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-zinc-700 sm:inline">
            Admin
          </span>
          <nav className="ml-2 flex items-center gap-1 text-sm">
            <Link
              href="/admin/stations"
              className="rounded-lg px-3 py-1.5 font-medium text-zinc-700 hover:bg-zinc-100"
            >
              Tanklad
            </Link>
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <Link
              href="/"
              className="text-xs text-zinc-500 hover:text-zinc-900"
            >
              Avaleht ↗
            </Link>
            <LogoutButton />
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">
        {children}
      </main>
    </div>
  );
}
