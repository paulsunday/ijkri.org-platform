import type { ReactNode } from "react";

type SidebarWidgetProps = {
  title: string;
  children: ReactNode;
  footer?: ReactNode;
};

/** Boxed sidebar panel with a light header. */
export default function SidebarWidget({ title, children, footer }: SidebarWidgetProps) {
  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <h2 className="border-b border-slate-200 px-4 py-3 text-base font-bold text-slate-950">
        {title}
      </h2>

      <div className="divide-y divide-slate-200">{children}</div>

      {footer && (
        <div className="border-t border-slate-200 bg-slate-50 px-4 py-3 text-center text-sm font-semibold">
          {footer}
        </div>
      )}
    </section>
  );
}
