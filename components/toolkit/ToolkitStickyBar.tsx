"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { XIcon } from "lucide-react";

/*
 * Slim bar pinned to the bottom of public pages that points students to
 * the free topic checker. It never covers the page content, and closing
 * it hides it for a few days so returning readers are not nagged.
 */

const DISMISS_KEY = "toolkit-bar-dismissed-at";
const HIDE_FOR_MS = 3 * 24 * 60 * 60 * 1000;

// Pages where the bar would be redundant or in the way.
const HIDDEN_PREFIXES = [
    "/toolkit",
    "/admin",
    "/editor",
    "/author",
    "/reviewer",
    "/copyeditor",
    "/proofreader",
    "/typesetter",
    "/login",
    "/register",
    "/forgot-password",
    "/reset-password",
    "/activate-account",
    "/payment",
    "/pay",
];

export function isToolkitBarHidden(pathname: string) {
    return HIDDEN_PREFIXES.some(
        (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
    );
}

export default function ToolkitStickyBar() {
    const pathname = usePathname() ?? "/";
    const [visible, setVisible] = useState(false);

    useEffect(() => {
        let dismissedAt = 0;

        try {
            dismissedAt = Number(window.localStorage.getItem(DISMISS_KEY)) || 0;
        } catch {
            dismissedAt = 0;
        }

        if (Date.now() - dismissedAt < HIDE_FOR_MS) {
            return;
        }

        // Shown after a short delay so it doesn't compete with first paint.
        const timer = setTimeout(() => setVisible(true), 1500);

        return () => clearTimeout(timer);
    }, []);

    if (!visible || isToolkitBarHidden(pathname)) {
        return null;
    }

    function dismiss() {
        setVisible(false);

        try {
            window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
        } catch {
            // Ignore storage errors (e.g. private browsing).
        }
    }

    return (
        <div
            role="complementary"
            aria-label="Free research topic checker"
            className="fixed inset-x-0 bottom-0 z-40 border-t border-amber-400/40 bg-slate-950/95 text-white shadow-2xl backdrop-blur"
        >
            <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-2.5 sm:px-6">
                <p className="min-w-0 flex-1 text-sm">
                    <span className="font-semibold text-amber-300">
                        Stuck on a project topic?
                    </span>{" "}
                    <span className="hidden text-slate-300 sm:inline">
                        Check it free and get your objectives, research
                        questions and hypotheses.
                    </span>
                </p>

                <Link
                    href="/toolkit"
                    onClick={dismiss}
                    className="shrink-0 rounded-lg bg-amber-500 px-4 py-1.5 text-sm font-bold text-slate-950 transition hover:bg-amber-400"
                >
                    Check my topic
                </Link>

                <button
                    type="button"
                    onClick={dismiss}
                    aria-label="Close"
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-slate-300 transition hover:bg-white/10 hover:text-white"
                >
                    <XIcon className="h-4 w-4" />
                </button>
            </div>
        </div>
    );
}
