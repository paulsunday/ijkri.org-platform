import { describe, expect, it } from "vitest";

import { topicBuilderHref, topicCheckerHref } from "./TopicToolkitCard";

describe("toolkit prefill links", () => {
  it("prefills the checker and builder, encoded and trimmed", () => {
    expect(topicCheckerHref("  leadership & performance ")).toBe(
      "/toolkit/new?topic=leadership%20%26%20performance",
    );
    expect(topicBuilderHref("Job satisfaction")).toBe(
      "/toolkit/build?iv=Job%20satisfaction",
    );
    expect(topicCheckerHref("")).toBe("/toolkit/new");
    expect(topicCheckerHref("x".repeat(500)).length).toBeLessThan(330);
  });
});
