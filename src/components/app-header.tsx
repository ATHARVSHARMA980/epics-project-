"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Info, Sprout, Tractor, ShoppingBag } from "lucide-react";
import { useAppContext } from "./app-context";
import { cn } from "@/lib/utils";

const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/crops", label: "Crops" },
  { href: "/chat", label: "Chat" },
  { href: "/scan", label: "Scan" },
  { href: "/market", label: "Market" },
  { href: "/about", label: "About" },
];

export function AppHeader() {
  const { role, setRole } = useAppContext();
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-40 border-b bg-card/95 backdrop-blur">
      <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
            <Sprout className="h-6 w-6" />
          </div>
          <div>
            <span className="block text-lg font-extrabold leading-none tracking-tight text-foreground">
              KisanSaathi
            </span>
            <span className="text-xs font-medium text-muted-foreground">
              Madhya Pradesh
            </span>
          </div>
        </Link>

        <nav className="hidden items-center gap-1 md:flex" aria-label="Primary">
          {NAV_LINKS.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "rounded-lg px-3 py-2 text-sm font-semibold transition-colors",
                  active
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <Link
            href="/about"
            aria-label="About KisanSaathi"
            title="About KisanSaathi"
            className={cn(
              "flex h-10 w-10 items-center justify-center rounded-xl border transition-colors md:hidden",
              pathname === "/about"
                ? "border-primary bg-primary/10 text-primary"
                : "bg-muted/60 text-muted-foreground hover:text-foreground"
            )}
          >
            <Info className="h-5 w-5" />
          </Link>

          <div
            className="flex items-center rounded-xl border bg-muted p-1"
            role="group"
            aria-label="Switch role"
          >
            <button
              type="button"
              onClick={() => setRole("farmer")}
              className={cn(
                "flex min-h-[38px] items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition-all sm:px-3 sm:text-sm",
                role === "farmer"
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Tractor className="h-4 w-4" />
              <span>Farmer</span>
            </button>
            <button
              type="button"
              onClick={() => setRole("buyer")}
              className={cn(
                "flex min-h-[38px] items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition-all sm:px-3 sm:text-sm",
                role === "buyer"
                  ? "bg-amber-600 text-white shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <ShoppingBag className="h-4 w-4" />
              <span>Buyer</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
