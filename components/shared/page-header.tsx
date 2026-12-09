import type { ReactNode } from "react";

/** Eyebrow + title + description (+ optional right-hand actions). Every page starts with this. */
export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow: string;
  title: string;
  description: string;
  actions?: ReactNode;
}) {
  const heading = (
    <div>
      <div className="eyebrow">{eyebrow}</div>
      <h1 className="mt-2 text-[27px] font-semibold tracking-[-.035em]">{title}</h1>
      <p className="mt-1 text-[13px] text-muted-foreground">{description}</p>
    </div>
  );
  if (!actions) return heading;
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      {heading}
      {actions}
    </div>
  );
}
