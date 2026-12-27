import { describe, expect, it } from "vitest";

import { topicBuilderHref, topicCheckerHref } from "./TopicToolkitCard";
import { isToolkitBarHidden } from "./ToolkitStickyBar";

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

describe("isToolkitBarHidden", () => {
  it("hides the bar inside the toolkit, dashboards and auth pages only", () => {
    expect(isToolkitBarHidden("/toolkit")).toBe(true);
    expect(isToolkitBarHidden("/toolkit/new")).toBe(true);
    expect(isToolkitBarHidden("/admin/settings")).toBe(true);
    expect(isToolkitBarHidden("/login")).toBe(true);
    expect(isToolkitBarHidden("/")).toBe(false);
    expect(isToolkitBarHidden("/articles/some-article")).toBe(false);
    expect(isToolkitBarHidden("/toolkits-guide")).toBe(false);
  });
});
