import Image from "next/image";
import {
  getBrandStyle,
  getBrandInitial,
  getBrandLogoSrc,
} from "@/lib/brandColors";

export default function BrandBadge({
  brand,
  name,
  size = "md",
}: {
  brand: string | null;
  name: string;
  size?: "sm" | "md";
}) {
  const logo = getBrandLogoSrc(brand, name);
  const sizeCls = size === "sm" ? "h-7 w-7" : "h-12 w-12";
  const imgPx = size === "sm" ? 28 : 48;

  if (logo) {
    return (
      <span
        className={`grid shrink-0 place-items-center overflow-hidden rounded-lg border border-zinc-200 bg-white ${sizeCls}`}
      >
        <Image
          src={logo}
          alt={brand ?? name}
          width={imgPx}
          height={imgPx}
          className="h-full w-full object-contain p-1"
        />
      </span>
    );
  }

  // Fallback: brand-coloured chip with the brand initial.
  const style = getBrandStyle(brand, name);
  const initial = getBrandInitial(brand, name);
  const textCls = size === "sm" ? "text-xs" : "text-lg";
  return (
    <span
      className={`grid shrink-0 place-items-center rounded-lg font-bold ${sizeCls} ${textCls} ${style.bg} ${style.text}`}
      aria-hidden
    >
      {initial}
    </span>
  );
}
