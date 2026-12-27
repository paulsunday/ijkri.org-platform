"use client";

import { useState } from "react";

/*
 * Share buttons for a student's personal toolkit link. Friends who sign
 * up through it count towards a free unlock (see
 * lib/research-toolkit/referrals.ts).
 */

type ShareToolkitPanelProps = {
    shareUrl: string;
    /** Friends still needed for the free unlock; null when rewards are off. */
    remaining: number | null;
    activated: number;
    unlocked: boolean;
};

export default function ShareToolkitPanel({
    shareUrl,
    remaining,
    activated,
    unlocked,
}: ShareToolkitPanelProps) {
    const [copied, setCopied] = useState(false);

    const message =
        "I checked my project topic free on IJKRI. It flags weak topics and writes your objectives, research questions and hypotheses:";
    const encodedUrl = encodeURIComponent(shareUrl);
    const encodedText = encodeURIComponent(`${message} ${shareUrl}`);

    const links = [
        {
            label: "WhatsApp",
            href: `https://wa.me/?text=${encodedText}`,
            className: "bg-green-600 hover:bg-green-700 text-white",
        },
        {
            label: "Telegram",
            href: `https://t.me/share/url?url=${encodedUrl}&text=${encodeURIComponent(message)}`,
            className: "bg-sky-600 hover:bg-sky-700 text-white",
        },
        {
            label: "Facebook",
            href: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
            className: "bg-blue-700 hover:bg-blue-800 text-white",
        },
        {
            label: "LinkedIn",
            href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`,
            className: "bg-sky-800 hover:bg-sky-900 text-white",
        },
        {
            label: "X",
            href: `https://x.com/intent/post?text=${encodedText}`,
            className: "bg-slate-900 hover:bg-black text-white",
        },
    ];

    async function copy() {
        try {
            await navigator.clipboard.writeText(shareUrl);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            setCopied(false);
        }
    }

    return (
        <section className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6">
            <h2 className="text-lg font-bold text-emerald-950">
                Share with your classmates
            </h2>

            <p className="mt-1 text-sm leading-6 text-emerald-900">
                {unlocked
                    ? "Help your classmates get their topics approved too."
                    : remaining === null
                      ? "Help your classmates get their topics approved too."
                      : remaining === 0
                        ? "Your free unlock is on its way."
                        : `Get the full workbench free: ${remaining} more ${
                              remaining === 1 ? "friend needs" : "friends need"
                          } to sign up through your link and activate their account.`}
                {activated > 0
                    ? ` ${activated} ${activated === 1 ? "friend has" : "friends have"} joined so far.`
                    : ""}
            </p>

            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                <input
                    readOnly
                    value={shareUrl}
                    aria-label="Your share link"
                    onFocus={(event) => event.currentTarget.select()}
                    className="min-w-0 flex-1 rounded-lg border border-emerald-300 bg-white px-3 py-2 text-sm text-slate-800"
                />
                <button
                    type="button"
                    onClick={copy}
                    className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
                >
                    {copied ? "Copied" : "Copy link"}
                </button>
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
                {links.map((link) => (
                    <a
                        key={link.label}
                        href={link.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${link.className}`}
                    >
                        {link.label}
                    </a>
                ))}
            </div>
        </section>
    );
}
