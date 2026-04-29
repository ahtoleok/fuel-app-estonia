"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fuel, Map as MapIcon, Mail } from "lucide-react";

const TABS = [
  { href: "/", label: "Tanklad", icon: Fuel },
  { href: "/kaart", label: "Kaart", icon: MapIcon },
  { href: "/kontakt", label: "Kontakt", icon: Mail },
] as const;

export default function BottomNav() {
  const pathname = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-zinc-200 bg-white/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)] dark:border-zinc-800 dark:bg-zinc-950/95">
      <ul className="mx-auto flex max-w-2xl items-stretch">
        {TABS.map(({ href, label, icon: Icon }) => {
          const active =
            href === "/" ? pathname === href : pathname?.startsWith(href);
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                className={`flex flex-col items-center justify-center gap-0.5 py-2.5 text-[11px] font-medium transition-colors ${
                  active
                    ? "text-emerald-700 dark:text-emerald-400"
                    : "text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200"
                }`}
              >
                <Icon
                  className={`h-5 w-5 ${active ? "text-emerald-600 dark:text-emerald-400" : ""}`}
                  strokeWidth={active ? 2.4 : 2}
                />
                <span>{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
