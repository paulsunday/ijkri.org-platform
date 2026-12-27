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
        },
        {
            label: "Telegram",
            href: `https://t.me/share/url?url=${encodedUrl}&text=${encodeURIComponent(message)}`,
        },
        {
            label: "Facebook",
            href: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
        },
        {
            label: "LinkedIn",
            href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`,
        },
        {
            label: "X",
            href: `https://x.com/intent/post?text=${encodedText}`,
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
        <section className="rounded-2xl border border-amber-200 bg-amber-50 p-6">
            <h2 className="text-lg font-bold text-slate-950">
                Share with your classmates
            </h2>

            <p className="mt-1 text-sm leading-6 text-slate-700">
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
                    className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
                />
                <button
                    type="button"
                    onClick={copy}
                    className="rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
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
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-slate-800 hover:border-slate-950"
                    >
                        {link.label}
                    </a>
                ))}
            </div>
        </section>
    );
}
