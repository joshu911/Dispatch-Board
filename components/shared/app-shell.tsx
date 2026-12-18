"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useDispatchData } from "@/lib/dispatch/dispatch-provider";
import { NAV_ITEMS, ROUTES } from "@/lib/dispatch/navigation";
import { Sidebar } from "./sidebar";
import { useToast } from "./toast";
import { Topbar } from "./topbar";

/**
 * The frame around every dispatch page: sidebar + top bar + content area.
 * Mounted ONCE in app/dispatch/layout.tsx, so pages only render their own content.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { dayJobs, pendingJobs, live } = useDispatchData();
  const { showToast } = useToast();

  const section = NAV_ITEMS.find((item) => item.href === pathname)?.name ?? "Dispatch";

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <Sidebar items={NAV_ITEMS} badges={{ [ROUTES.schedule]: dayJobs.length }} />
      <main className="ml-[250px] min-w-0 flex-1">
        <Topbar
          section={section}
          alertCount={pendingJobs.length}
          connection={live.status}
          onAlertsClick={() => showToast(`${pendingJobs.length} jobcards need review`)}
        />
        <div className="mx-auto max-w-[1700px] px-7 py-7">{children}</div>
      </main>
    </div>
  );
}
