import type { Metadata } from "next";

import { requireCurrentUser } from "@/lib/auth/current-user";

import LecturerAccessForm from "./LecturerAccessForm";

export const metadata: Metadata = {
    title: "Free Toolkit Access for Lecturers and Supervisors",
};

export default async function LecturerAccessPage() {
    await requireCurrentUser();

    return (
        <main className="mx-auto max-w-3xl px-6 py-16 lg:px-8">
            <p className="text-sm font-bold uppercase tracking-[0.18em] text-amber-700">
                Lecturers &amp; supervisors
            </p>

            <h1 className="mt-3 text-3xl font-bold">
                Free full access for lecturers
            </h1>

            <p className="mt-3 leading-7 text-slate-600">
                Lecturers and project supervisors get the full Topic
                Workbench free: complete objective plans, validated scales,
                theories, methodology outlines and topic suggestions, so you
                can guide your students through Chapter One. Tell us where
                you teach and we&apos;ll unlock it on your account.
            </p>

            <p className="mt-3 leading-7 text-slate-600">
                Your students can use the free checker straight away from
                your share link on the toolkit page.
            </p>

            <LecturerAccessForm />
        </main>
    );
}
