export function formatPrice(value: number): string {
  return `${value.toFixed(3)} €`;
}

export function relativeTime(iso: string): string {
  const then = new Date(iso).getTime();
  const diff = Math.max(0, Date.now() - then);
  const min = Math.floor(diff / 60_000);
  if (min < 1) return "äsja";
  if (min < 60) return `${min} min tagasi`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} h tagasi`;
  const d = Math.floor(h / 24);
  return `${d} p tagasi`;
}
