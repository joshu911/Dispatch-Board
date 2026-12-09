import type { ReactNode } from "react";

export type Column<Row> = {
  header: string;
  cell: (row: Row) => ReactNode;
};

/** Bordered card with a title bar (title, optional subtitle, optional action button) and a table. */
export function DataTableCard<Row>({
  title,
  subtitle,
  action,
  columns,
  rows,
  getRowKey,
  minWidth = 700,
  emptyText = "Nothing to show yet.",
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  columns: Column<Row>[];
  rows: Row[];
  getRowKey: (row: Row) => string;
  minWidth?: number;
  emptyText?: string;
}) {
  return (
    <div className="mt-5 overflow-hidden rounded-xl border border-border bg-card">
      <div className="flex items-center justify-between border-b border-border p-4">
        <div>
          <div className="text-sm font-semibold">{title}</div>
          {subtitle && <div className="mt-1 text-[11px] text-muted-foreground">{subtitle}</div>}
        </div>
        {action}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left" style={{ minWidth }}>
          <thead>
            <tr className="table-head">
              {columns.map((c, i) => (
                <th key={`${c.header}-${i}`}>{c.header}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="px-4 py-10 text-center text-xs text-muted-foreground">
                  {emptyText}
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr className="table-row" key={getRowKey(row)}>
                  {columns.map((c, i) => (
                    <td key={`${c.header}-${i}`}>{c.cell(row)}</td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
