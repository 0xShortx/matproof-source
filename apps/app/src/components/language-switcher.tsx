"use client";

import { useLocale } from "next-intl";
import { useRouter, usePathname } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";

const locales = routing.locales;

// Compact inline switcher for use inside dropdown menus
export function LanguageSwitcherButtons() {
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();

  const handleChange = (newLocale: string) => {
    if (newLocale !== locale) {
      router.push(pathname, { locale: newLocale as Locale });
    }
  };

  return (
    <div className="flex items-center gap-1">
      {locales.map((loc) => (
        <button
          key={loc}
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            handleChange(loc);
          }}
          className={`inline-flex items-center justify-center rounded-md px-1.5 py-1 text-xs transition-colors ${
            loc === locale
              ? "bg-primary text-primary-foreground"
              : "hover:bg-muted text-muted-foreground"
          }`}
        >
          {loc.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
