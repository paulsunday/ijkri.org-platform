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
    tone?: "dark" | "light";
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
    body = "Check your project topic free: the checker flags missing variables and vague wording, then writes your objectives, research questions and hypotheses.",
    tone = "dark",
    className = "",
}: TopicToolkitCardProps) {
    const dark = tone === "dark";
    const prefill = seed.trim().slice(0, MAX_SEED_LENGTH);
    const builderVariable = (variable ?? prefill).trim();

    return (
        <aside
            aria-label="Research topic checker"
            className={`rounded-2xl p-6 shadow-sm ${
                dark
                    ? "bg-slate-950 text-white"
                    : "border border-amber-200 bg-amber-50 text-slate-950"
            } ${className}`}
        >
            <p
                className={`text-xs font-bold uppercase tracking-[0.2em] ${
                    dark ? "text-amber-400" : "text-amber-700"
                }`}
            >
                Free topic checker
            </p>

            <h2 className="mt-2 text-xl font-bold sm:text-2xl">{heading}</h2>

            <p
                className={`mt-2 text-sm leading-6 ${
                    dark ? "text-slate-300" : "text-slate-700"
                }`}
            >
                {body}
            </p>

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
                    className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-500 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                />
                <button
                    type="submit"
                    className="rounded-lg bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-amber-400"
                >
                    Check my topic
                </button>
            </form>

            <p
                className={`mt-3 text-sm ${
                    dark ? "text-slate-300" : "text-slate-700"
                }`}
            >
                No topic yet?{" "}
                <Link
                    href={topicBuilderHref(builderVariable)}
                    className={`font-semibold underline underline-offset-2 ${
                        dark
                            ? "text-amber-300 hover:text-amber-200"
                            : "text-amber-800 hover:text-amber-900"
                    }`}
                >
                    Build one from your variables
                </Link>
            </p>
        </aside>
    );
}
