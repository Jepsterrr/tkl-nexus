"use client";

import { useSettings } from "@/components/providers/SettingsProvider";
import { usePathname } from "next/navigation";

// Sajtövergripande meddelande som admin slår på i settings/banner (via SettingsProvider).
export function GlobalBanner() {
  const { banner } = useSettings();
  const pathname = usePathname();

  if (!banner?.active || !banner.text) return null;
  if (!pathname || pathname.startsWith("/admin")) return null;

  return (
    // role="status" (inte "banner" — det är ett landmärke för sidhuvud).
    // Default-färgen är AA-säker med vit text; admin-valda färger ska vara mörka.
    // Fixerad under navbaren: i flödet hamnade den under navbaren och sköt
    // 100svh-scrollcontainern nedanför viewporten (footerns botten onåbar).
    <div
      className="fixed z-40 left-1/2 -translate-x-1/2 top-(--navbar-height) w-max max-w-[calc(100%-2rem)] rounded-full px-4 py-2 text-sm text-center text-white shadow-lg"
      style={{ backgroundColor: banner.color ?? "#1D4ED8" }}
      role="status"
    >
      {banner.text}
    </div>
  );
}
