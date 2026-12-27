import type { Metadata } from "next";

import { requireCurrentUser } from "@/lib/auth/current-user";

import NewTopicForm from "./NewTopicForm";

export const metadata: Metadata = {
    title: "Start New Topic — Research Topic Formulation Workbench",
};

type NewTopicPageProps = {
    searchParams: Promise<{ topic?: string | string[] }>;
};

export default async function NewTopicPage({ searchParams }: NewTopicPageProps) {
    // Free to try; only login is required.
    await requireCurrentUser();

    // Prefilled from the toolkit cards around the site (?topic=...).
    const { topic } = await searchParams;
    const initialTopic = (Array.isArray(topic) ? topic[0] : topic ?? "")
        .trim()
        .slice(0, 300);

    return (
        <main className="mx-auto max-w-3xl px-6 py-16 lg:px-8">
            <p className="text-sm font-bold uppercase tracking-[0.18em] text-amber-700">
                Research Resources
            </p>

            <h1 className="mt-3 text-3xl font-bold">
                Check your research topic
            </h1>

            <p className="mt-3 leading-7 text-slate-600">
                Type your working topic/title exactly as you have it. The
                checker will flag a missing independent/dependent
                variable, unmeasurable constructs, mismatched sub-variables, and vague
                phrasing.
            </p>

            <NewTopicForm initialTopic={initialTopic} />
        </main>
    );
}
