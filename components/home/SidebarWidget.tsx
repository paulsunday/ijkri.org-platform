import type { ReactNode } from "react";

type SidebarWidgetProps = {
  title: string;
  children: ReactNode;
  footer?: ReactNode;
};

/** Boxed sidebar panel with IJKRI's dark header bar and amber accent. */
export default function SidebarWidget({ title, children, footer }: SidebarWidgetProps) {
  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <h2 className="border-l-4 border-amber-500 bg-slate-950 px-4 py-3 text-base font-bold text-white">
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
