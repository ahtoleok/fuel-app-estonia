"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import Logo from "@/components/brand/Logo";
import CitySelector from "./CitySelector";

export default function Header() {
  function onSearchClick() {
    const el = document.getElementById("station-search") as HTMLInputElement | null;
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    setTimeout(() => el.focus(), 280);
  }

  return (
    <header className="sticky top-0 z-30 border-b border-zinc-200/80 bg-white/85 backdrop-blur-md dark:border-zinc-800/80 dark:bg-zinc-950/85">
      <div className="mx-auto flex max-w-2xl items-center gap-3 px-4">
        <Link href="/" className="hover:opacity-80">
          <Logo />
        </Link>
        <div className="ml-auto flex items-center gap-1">
          <CitySelector />
          <button
            type="button"
            onClick={onSearchClick}
            className="grid h-9 w-9 place-items-center rounded-full text-zinc-600 transition-colors hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
            aria-label="Otsing"
          >
            <Search className="h-5 w-5" />
          </button>
        </div>
      </div>
    </header>
  );
}
