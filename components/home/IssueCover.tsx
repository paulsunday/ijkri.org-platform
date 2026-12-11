import Image from "next/image";

type IssueCoverProps = {
  coverImage: string | null | undefined;
  volume: number | null | undefined;
  issue: number | null | undefined;
  year?: number | null;
  className?: string;
  priority?: boolean;
};

/**
 * Issue cover. When an issue has no uploaded cover, renders a branded
 * IJKRI placeholder instead of a broken or borrowed image.
 */
export default function IssueCover({
  coverImage,
  volume,
  issue,
  year,
  className = "",
  priority = false,
}: IssueCoverProps) {
  const label =
    volume && issue ? `IJKRI Volume ${volume}, Issue ${issue} cover` : "IJKRI journal cover";

  if (coverImage) {
    return (
      <Image
        src={coverImage}
        alt={label}
        width={240}
        height={320}
        unoptimized
        priority={priority}
        className={`aspect-[3/4] h-auto w-full rounded-md border border-slate-200 object-cover shadow-md ${className}`}
      />
    );
  }

  return (
    <div
      role="img"
      aria-label={label}
      className={`flex aspect-[3/4] w-full flex-col justify-between overflow-hidden rounded-md bg-slate-950 p-3 text-white shadow-md ${className}`}
    >
      <div>
        <Image
          src="/logo.png"
          alt=""
          width={48}
          height={48}
          className="h-10 w-10 rounded bg-white object-contain p-0.5"
        />
        <p className="mt-2 text-lg font-bold leading-none tracking-tight">IJKRI</p>
        <p className="mt-1 text-[9px] leading-tight text-slate-300">
          International Journal of Knowledge, Research and Innovation
        </p>
      </div>

      <div className="border-t border-amber-500 pt-2 text-[10px] font-semibold uppercase tracking-wider text-amber-400">
        {volume && issue ? (
          <>
            Vol. {volume} · No. {issue}
            {year ? ` · ${year}` : ""}
          </>
        ) : (
          "Knowledge · Research · Innovation"
        )}
      </div>
    </div>
  );
}
