import type { ReactNode } from "react";
import { AppShell, ToastProvider } from "@/components/shared";
import { DispatchProvider } from "@/lib/dispatch/dispatch-provider";

/**
 * Wraps every /dispatch/* page ONCE: toast messages → shared data → sidebar/header frame.
 * Because this layout stays mounted while you move between pages, shared state is never reset.
 */
export default function DispatchLayout({ children }: { children: ReactNode }) {
  return (
    <ToastProvider>
      <DispatchProvider>
        <AppShell>{children}</AppShell>
      </DispatchProvider>
    </ToastProvider>
  );
}
