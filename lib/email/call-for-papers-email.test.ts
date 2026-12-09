import { describe, expect, it } from "vitest";

import { callForPapersEmail } from "./templates";

describe("callForPapersEmail", () => {
  const email = callForPapersEmail({
    name: "Ada <Obi>",
    title: "Call for Papers: Volume 3, Issue 4 (2026)",
    message: "We invite papers.\n\nAll fields welcome.",
    deadline: "31 December 2026",
    submitUrl: "https://www.ijkri.org/author/submit",
    buttonText: "Submit Your Manuscript",
    detailsUrl: "https://www.ijkri.org/call-for-papers",
  });

  it("puts the title in the subject and the deadline in both versions", () => {
    expect(email.subject).toBe("IJKRI: Call for Papers: Volume 3, Issue 4 (2026)");
    expect(email.text).toContain("Submission deadline: 31 December 2026");
    expect(email.html).toContain("31 December 2026");
  });

  it("escapes the recipient name and keeps paragraphs", () => {
    expect(email.html).toContain("Ada &lt;Obi&gt;");
    expect(email.html).toContain("<p>All fields welcome.</p>");
  });
});
