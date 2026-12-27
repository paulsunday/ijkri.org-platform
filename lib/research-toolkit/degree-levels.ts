/*
 * Degree levels as shown to users. The stored values (Prisma DegreeLevel)
 * stay the same; only the labels are international.
 */
export const DEGREE_LEVEL_OPTIONS = [
    { value: "ND", label: "Diploma" },
    { value: "HND", label: "Higher Diploma" },
    { value: "BSC", label: "Bachelor's" },
    { value: "PGD", label: "Postgraduate Diploma" },
    { value: "MSC", label: "Master's" },
    { value: "MPHIL", label: "MPhil" },
    { value: "PHD", label: "PhD / Doctorate" },
] as const;

export function degreeLevelLabel(value: string) {
    return (
        DEGREE_LEVEL_OPTIONS.find((option) => option.value === value)?.label ??
        value
    );
}
