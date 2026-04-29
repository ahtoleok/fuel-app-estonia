import ContactForm from "@/components/ContactForm";

export const metadata = { title: "Kontakt — Kütusehind.ee" };

export default function KontaktPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-4 px-4 py-6">
      <header>
        <h1 className="text-xl font-bold">Kontakt</h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          Tagasiside, parandused tankla andmetes või äriküsimused — kirjuta
          meile ja vastame esimesel võimalusel.
        </p>
      </header>
      <ContactForm />
    </main>
  );
}
