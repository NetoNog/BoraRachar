import Link from "next/link";
import type { ReactNode } from "react";

export function SectionHeader({ title, href, action }: { title: ReactNode; href?: string; action?: string }) {
  return (
    <div className="mb-3 flex items-center justify-between px-5">
      <h2 className="text-[17px] font-bold">{title}</h2>
      {href ? (
        <Link href={href} className="text-sm font-semibold text-brand">
          {action ?? "Ver todos"}
        </Link>
      ) : null}
    </div>
  );
}
