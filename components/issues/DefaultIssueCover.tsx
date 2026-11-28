/**
 * Shown when an issue has no uploaded cover image: a simple journal-style
 * cover instead of an "unavailable" message.
 */
export function DefaultIssueCover({
  volumeNumber,
  issueNumber,
  year,
  large = false,
}: {
  volumeNumber: number;
  issueNumber: number;
  year: number;
  large?: boolean;
}) {
  return (
    <div
      role="img"
      aria-label={`IJKRI Volume ${volumeNumber}, Issue ${issueNumber} (${year})`}
      className={`flex aspect-[3/4] w-full flex-col justify-between border bg-slate-950 text-white shadow-sm ${
        large ? "rounded-xl p-6" : "rounded-lg p-4"
      }`}
    >
      <div>
        <p className={`font-bold tracking-tight ${large ? "text-3xl" : "text-2xl"}`}>
          IJKRI
        </p>
        <div className="mt-2 h-1 w-10 rounded bg-amber-400" />
        <p className={`mt-3 leading-snug text-slate-300 ${large ? "text-xs" : "text-[10px]"}`}>
          International Journal of Knowledge, Research and Innovation
        </p>
      </div>

      <div>
        <p className={`font-semibold text-amber-300 ${large ? "text-base" : "text-sm"}`}>
          Volume {volumeNumber}
        </p>
        <p className={`font-semibold ${large ? "text-base" : "text-sm"}`}>
          Issue {issueNumber} · {year}
        </p>
      </div>
    </div>
  );
}
