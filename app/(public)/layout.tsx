import Header from "@/components/layout/Header";
import BottomNav from "@/components/layout/BottomNav";
import { LocationProvider } from "@/lib/location/LocationContext";

export default function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <LocationProvider>
      <Header />
      <div className="flex flex-1 flex-col pb-20">{children}</div>
      <BottomNav />
    </LocationProvider>
  );
}
