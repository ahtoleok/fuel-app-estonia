import Image from "next/image";

export default function Logo({ className = "" }: { className?: string }) {
  return (
    <Image
      src="/logo.png"
      alt="Kütusehind.ee"
      width={472}
      height={180}
      priority
      className={`h-20 w-auto ${className}`}
    />
  );
}
