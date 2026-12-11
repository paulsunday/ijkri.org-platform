"use client";

import Link from "next/link";
import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

export type JournalTab = {
  id: string;
  label: string;
  content: ReactNode;
};

type JournalTabsProps = {
  tabs: JournalTab[];
  /** Optional link shown as the last tab, e.g. "Browse all issues". */
  moreLink?: {
    label: string;
    href: string;
  };
  ariaLabel: string;
};

/**
 * Accessible tab strip used across the journal homepage
 * (overview, explore articles, latest issues).
 */
export default function JournalTabs({ tabs, moreLink, ariaLabel }: JournalTabsProps) {
  const [active, setActive] = useState(tabs[0]?.id);
  const baseId = useId();
  const buttonRefs = useRef<(HTMLButtonElement | null)[]>([]);

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next = index;

    if (event.key === "ArrowRight") next = (index + 1) % tabs.length;
    else if (event.key === "ArrowLeft") next = (index - 1 + tabs.length) % tabs.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = tabs.length - 1;
    else return;

    event.preventDefault();
    setActive(tabs[next].id);
    buttonRefs.current[next]?.focus();
  }

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div
        role="tablist"
        aria-label={ariaLabel}
        className="flex overflow-x-auto border-b border-slate-200 bg-slate-100"
      >
        {tabs.map((tab, index) => {
          const selected = tab.id === active;

          return (
            <button
              key={tab.id}
              ref={(element) => {
                buttonRefs.current[index] = element;
              }}
              id={`${baseId}-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`${baseId}-panel-${tab.id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => setActive(tab.id)}
              onKeyDown={(event) => handleKeyDown(event, index)}
              className={`relative min-w-max flex-1 px-5 py-3 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-amber-500 ${
                selected
                  ? "bg-slate-950 text-white after:absolute after:inset-x-0 after:bottom-0 after:h-1 after:bg-amber-500"
                  : "text-slate-700 hover:bg-slate-200 hover:text-slate-950"
              }`}
            >
              {tab.label}
            </button>
          );
        })}

        {moreLink && (
          <Link
            href={moreLink.href}
            className="min-w-max flex-1 px-5 py-3 text-center text-sm font-semibold text-amber-800 transition hover:bg-slate-200"
          >
            {moreLink.label} {"›"}
          </Link>
        )}
      </div>

      {tabs.map((tab) => (
        <div
          key={tab.id}
          id={`${baseId}-panel-${tab.id}`}
          role="tabpanel"
          aria-labelledby={`${baseId}-tab-${tab.id}`}
          hidden={tab.id !== active}
          tabIndex={0}
          className="focus-visible:outline-2 focus-visible:outline-amber-500"
        >
          {tab.content}
        </div>
      ))}
    </div>
  );
}
