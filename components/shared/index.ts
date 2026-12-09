/**
 * Reusable building blocks shared by 2+ pages. Import from "@/components/shared".
 * Rule: if only ONE page uses a component, it belongs in that page's folder under /features instead.
 */
export { AppShell } from "./app-shell";
export { DataState } from "./data-state";
export { DataTableCard, type Column } from "./data-table-card";
export { PageHeader } from "./page-header";
export { Sidebar } from "./sidebar";
export { StatCard } from "./stat-card";
export { StatusPill, type StatusTone } from "./status-pill";
export { ToastProvider, useToast } from "./toast";
export { Topbar } from "./topbar";
