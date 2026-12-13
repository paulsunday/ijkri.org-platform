export type RelatedCandidate = {
  id: string;
  title: string;
  issueId: string | null;
  keywords: string[];
};

// Words too common in paper titles to say anything about the topic.
const STOP_WORDS = new Set(
  (
    "about among analysis and approach article attract based between case conceptual does effect effects " +
    "empirical evidence firms framework from impact influence into nigeria performance practices related " +
    "research role south study the their through toward towards using with within"
  ).split(" "),
);

function topicWords(values: string[]): Set<string> {
  return new Set(
    values
      .join(" ")
      .toLowerCase()
      .split(/[^\p{L}\p{N}]+/u)
      .filter((word) => word.length >= 4 && !STOP_WORDS.has(word)),
  );
}

/**
 * Orders articles by how closely they match: shared keywords count most,
 * then shared topic words, then being in the same issue. Ties keep the
 * order given (newest first), so every article always links to others.
 */
export function rankRelatedArticles<T extends RelatedCandidate>(
  current: RelatedCandidate,
  candidates: T[],
  limit = 4,
): T[] {
  const keywords = new Set(current.keywords.map((item) => item.toLowerCase()));
  const words = topicWords([current.title, ...current.keywords]);

  return candidates
    .filter((candidate) => candidate.id !== current.id)
    .map((candidate) => {
      const sharedKeywords = candidate.keywords.filter((item) =>
        keywords.has(item.toLowerCase()),
      ).length;
      const sharedWords = [
        ...topicWords([candidate.title, ...candidate.keywords]),
      ].filter((word) => words.has(word)).length;
      const sameIssue =
        current.issueId !== null && candidate.issueId === current.issueId ? 1 : 0;

      return { candidate, score: sharedKeywords * 5 + sharedWords * 2 + sameIssue };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ candidate }) => candidate);
}
