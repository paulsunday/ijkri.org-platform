/**
 * Shown for unpublished articles as well as mistyped addresses, so the
 * wording has to be true of both.
 */
export default function ArticleNotAvailable() {
  return (
    <main className="flex min-h-[70vh] items-center justify-center bg-slate-50 px-6 py-16">
      <section className="w-full max-w-2xl rounded-3xl border bg-white p-8 text-center shadow-sm sm:p-12">
        <h1 className="text-4xl font-bold tracking-tight text-slate-950 sm:text-5xl">
          This article is not available
        </h1>

        <p className="mx-auto mt-5 max-w-xl text-lg leading-8 text-slate-600">
          The journal may have removed it from public view, or the link may be
          incorrect.
        </p>

        <p className="mt-10 border-t pt-6 text-sm text-slate-500">
          International Journal of Knowledge, Research and Innovation
        </p>
      </section>
    </main>
  );
}
