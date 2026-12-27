import type { Metadata } from "next";

import { requireCurrentUser } from "@/lib/auth/current-user";

import LecturerAccessForm from "./LecturerAccessForm";

export const metadata: Metadata = {
    title: "Free Toolkit Access for Supervisors and Educators",
};

export default async function LecturerAccessPage() {
    await requireCurrentUser();

    return (
        <main className="mx-auto max-w-3xl px-6 py-16 lg:px-8">
            <p className="text-sm font-bold uppercase tracking-[0.18em] text-amber-700">
                Supervisors &amp; educators
            </p>

            <h1 className="mt-3 text-3xl font-bold">
                Free full access for supervisors and educators
            </h1>

            <p className="mt-3 leading-7 text-slate-600">
                Lecturers, supervisors and research leads anywhere in the
                world get the full Topic Workbench free: complete objective
                plans, validated scales, theories, methodology outlines and
                topic suggestions, so you can guide students and research
                teams as they frame their studies. Tell us where you work and
                we&apos;ll unlock it on your account.
            </p>

            <p className="mt-3 leading-7 text-slate-600">
                The people you supervise can use the free checker straight
                away from your share link on the toolkit page.
            </p>

            <LecturerAccessForm />
        </main>
    );
}
