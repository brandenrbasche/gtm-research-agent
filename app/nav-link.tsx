"use client";

// A sidebar link that highlights itself when it points at the current page.
//
// A Client Component because it reads the current URL. With Cache Components,
// a page with a run ID can't read its URL at build time, so this renders inside
// <Suspense> (see app/sidebar.tsx).
// Doc: node_modules/next/dist/docs/app/api-reference/functions/use-pathname.md

import Link from "next/link";
import { usePathname } from "next/navigation";

export function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
  const active = usePathname() === href;

  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`flex h-8 items-center gap-2 rounded-control px-2 transition-colors duration-150 ${
        active ? "bg-raised text-ink" : "text-ink-soft hover:bg-raised hover:text-ink"
      }`}
    >
      {children}
    </Link>
  );
}
