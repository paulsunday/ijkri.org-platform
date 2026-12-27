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
        <section className="rounded-2xl border border-slate-200 bg-white p-6">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-amber-700">
                Next step
            </p>

            <h2 className="mt-2 text-xl font-bold text-slate-950">
                When your research is complete, publish it
            </h2>

            <p className="mt-2 text-sm leading-6 text-slate-600">
                Publish your finished study, dissertation or thesis as a
                peer-reviewed article in IJKRI, an international,
                multidisciplinary journal read by researchers worldwide.
                {freePublication
                    ? " Free publication is available: no article processing charge."
                    : ""}
            </p>

            <div className="mt-4 flex flex-wrap gap-3">
                <Link
                    href="/author/submit"
                    className="rounded-lg bg-slate-950 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
                >
                    Submit a manuscript
                </Link>
                <Link
                    href="/author-guidelines"
                    className="rounded-lg border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-800 hover:border-slate-950"
                >
                    Author guidelines
                </Link>
            </div>
        </section>
    );
}
