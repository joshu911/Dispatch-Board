"use client";

import { Activity } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { APP_BRAND } from "@/lib/dispatch/app-config";
import type { NavItem } from "@/lib/dispatch/navigation";

/**
 * Left menu. The active item comes from the URL, so a page never has to tell the menu where it is.
 * `badges` maps an item's href to a small count (e.g. jobs today on Schedule).
 * (Keep the markup structure: the responsive rules in globals.css target it.)
 */
export function Sidebar({ items, badges = {} }: { items: NavItem[]; badges?: Record<string, number> }) {
  const pathname = usePathname();
  const router = useRouter();

  return (
    <aside className="sidebar fixed inset-y-0 left-0 z-20 flex w-[250px] flex-col text-white">
      <div className="flex h-[82px] items-center gap-3 border-b border-white/10 px-6">
        <div className="brand-mark">
          <Activity size={19} />
        </div>
        <div>
          <div className="text-[16px] font-bold tracking-tight">
            {APP_BRAND.name}
            <span className="text-[#77a9ff]">{APP_BRAND.accent}</span>
          </div>
          <div className="mt-0.5 text-[10px] tracking-[.16em] text-slate-400">{APP_BRAND.tagline}</div>
        </div>
      </div>
      <div className="px-4 pt-7">
        <div className="mb-3 px-3 text-[10px] font-semibold uppercase tracking-[.15em] text-slate-500">Workspace</div>
        <nav className="space-y-1">
          {items.map(({ name, icon: Icon, href }) => (
            <button
              key={href}
              onClick={() => router.push(href)}
              className={`nav-link ${pathname === href ? "nav-active" : ""}`}
            >
              <Icon size={17} />
              <span>{name}</span>
              {badges[href] !== undefined && <span className="nav-count">{badges[href]}</span>}
            </button>
          ))}
        </nav>
      </div>
    </aside>
  );
}
