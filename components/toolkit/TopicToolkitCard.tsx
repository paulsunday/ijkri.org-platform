import Link from "next/link";

/*
 * Call to action for the Topic Workbench, shown wherever someone is
 * looking for a research topic (search results, articles, variable
 * guides, the homepage). The topic field is prefilled from the page so
 * one click takes the visitor into the checker with their words in it.
 * Signed-out visitors go through login, which returns them here with
 * the same query string.
 */

type TopicToolkitCardProps = {
    /** Text to prefill: a search query, article keywords or a variable. */
    seed?: string;
    /** Variable to prefill in "Build a topic from your variables". */
    variable?: string;
    heading?: string;
    body?: string;
    className?: string;
};

const MAX_SEED_LENGTH = 300;

export function topicCheckerHref(topic?: string) {
    const value = topic?.trim().slice(0, MAX_SEED_LENGTH);

    return value
        ? `/toolkit/new?topic=${encodeURIComponent(value)}`
        : "/toolkit/new";
}

export function topicBuilderHref(variable?: string) {
    const value = variable?.trim().slice(0, MAX_SEED_LENGTH);

    return value
        ? `/toolkit/build?iv=${encodeURIComponent(value)}`
        : "/toolkit/build";
}

export default function TopicToolkitCard({
    seed = "",
    variable,
    heading = "Need a research topic?",
    body = "Check your research topic free: the checker flags missing variables and vague wording, then writes your objectives, research questions and hypotheses.",
    className = "",
}: TopicToolkitCardProps) {
    const prefill = seed.trim().slice(0, MAX_SEED_LENGTH);
    const builderVariable = (variable ?? prefill).trim();

    return (
        <aside
            aria-label="Research topic checker"
            className={`rounded-xl border border-slate-200 border-l-4 border-l-amber-500 bg-white p-6 ${className}`}
        >
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-amber-700">
                Free topic checker
            </p>

            <h2 className="mt-1 text-lg font-bold text-slate-950">{heading}</h2>

            <p className="mt-1 text-sm leading-6 text-slate-600">{body}</p>

            <form
                action="/toolkit/new"
                method="GET"
                className="mt-4 flex flex-col gap-2 sm:flex-row"
            >
                <input
                    aria-label="Your working topic"
                    name="topic"
                    type="text"
                    maxLength={MAX_SEED_LENGTH}
                    defaultValue={prefill}
                    placeholder="Type your working topic or variables"
                    className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm text-slate-900 placeholder:text-slate-500 focus:border-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-200"
                />
                <button
                    type="submit"
                    className="rounded-lg bg-slate-950 px-5 py-2 text-sm font-semibold text-white transition hover:bg-slate-800"
                >
                    Check my topic
                </button>
            </form>

            <p className="mt-3 text-sm text-slate-600">
                No topic yet?{" "}
                <Link
                    href={topicBuilderHref(builderVariable)}
                    className="font-semibold text-amber-800 underline underline-offset-2 hover:text-amber-900"
                >
                    Build one from your variables
                </Link>
            </p>
        </aside>
    );
}
