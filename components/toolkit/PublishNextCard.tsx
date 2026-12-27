import Link from "next/link";

/*
 * Shown to toolkit users once they have a plan: points them at
 * publishing the finished project in the journal.
 */
export default function PublishNextCard({
    freePublication,
}: {
    /** Whether the journal offers free publication (no APC). */
    freePublication: boolean;
}) {
    return (
        <section className="rounded-2xl bg-slate-950 p-6 text-white">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-400">
                Next step
            </p>

            <h2 className="mt-2 text-xl font-bold">
                When your project is done, publish it
            </h2>

            <p className="mt-2 text-sm leading-6 text-slate-300">
                Turn your finished project, dissertation or thesis into a
                peer-reviewed journal article in IJKRI.
                {freePublication
                    ? " Free publication is available: no article processing charge."
                    : ""}
            </p>

            <div className="mt-4 flex flex-wrap gap-3">
                <Link
                    href="/author/submit"
                    className="rounded-lg bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400"
                >
                    Submit a manuscript
                </Link>
                <Link
                    href="/author-guidelines"
                    className="rounded-lg border border-white/30 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/10"
                >
                    Author guidelines
                </Link>
            </div>
        </section>
    );
}
