"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarCheck, Home, Map as MapIcon, Plus, User } from "lucide-react";
import { motion } from "motion/react";
import { cn } from "@/lib/cn";

const ITEMS = [
  { href: "/", label: "Início", icon: Home },
  { href: "/map", label: "Mapa", icon: MapIcon },
  { href: "/my-games", label: "Rachas", icon: CalendarCheck },
  { href: "/profile", label: "Perfil", icon: User },
] as const;

export function BottomNav() {
  const pathname = usePathname();
  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));
  // Event screens have their own sticky action bar.
  if (pathname.startsWith("/events/")) return null;

  return (
    <nav
      aria-label="Navegação principal"
      className="fixed inset-x-0 bottom-0 z-40 mx-auto max-w-md border-t border-line bg-nav pb-safe backdrop-blur-xl"
    >
      <div className="grid h-16 grid-cols-5 items-center px-2">
        {ITEMS.slice(0, 2).map((item) => (
          <NavItem key={item.href} {...item} active={isActive(item.href)} />
        ))}
        <div className="grid place-items-center">
          <Link
            href="/events/new"
            aria-label="Criar racha"
            data-tour="create"
            className="grid size-12 place-items-center rounded-2xl bg-brand text-white shadow-[0_10px_24px_-8px_var(--brand)] transition-transform active:scale-95"
          >
            <Plus className="size-6" strokeWidth={2.6} />
          </Link>
        </div>
        {ITEMS.slice(2).map((item) => (
          <NavItem key={item.href} {...item} active={isActive(item.href)} />
        ))}
      </div>
    </nav>
  );
}

function NavItem({ href, label, icon: Icon, active }: { href: string; label: string; icon: typeof Home; active: boolean }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn("relative flex flex-col items-center gap-1 py-1 text-[11px] font-semibold", active ? "text-brand" : "text-muted")}
    >
      {active ? (
        <motion.span layoutId="nav-dot" className="absolute -top-1 h-1 w-6 rounded-full bg-brand" transition={{ type: "spring", bounce: 0.25, duration: 0.4 }} />
      ) : null}
      <Icon className="size-[22px]" strokeWidth={active ? 2.4 : 2} />
      {label}
    </Link>
  );
}
