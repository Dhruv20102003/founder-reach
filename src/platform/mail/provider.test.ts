import { describe, expect, it } from "vitest";
import { ValidationError } from "@/platform/errors";
import { formatTestEmailEnvelope, validateSafeSubject } from "./provider";

describe("mail recipient lock & subject validation", () => {
  it("rejects newlines and carriage returns in email subjects", () => {
    expect(() => validateSafeSubject("Hello\nBcc: attacker@evil.example")).toThrow(
      ValidationError
    );
    expect(() => validateSafeSubject("Hello\r\nSubject: forged")).toThrow(
      ValidationError
    );
    expect(validateSafeSubject("  Internship note  ")).toBe("Internship note");
  });

  it("locks recipient to allow-listed address and labels as [TEST] with no cc/bcc", () => {
    const envelope = formatTestEmailEnvelope("allowlisted@example.com", {
      subject: "Quick chat about Sample Fintech",
      bodyText: "Hi Aarav, writing about an engineering internship.",
      intendedFounderName: "Aarav Sample",
      intendedCompanyName: "Sample Fintech Labs",
    });

    expect(envelope.to).toBe("allowlisted@example.com");
    expect(envelope.subject).toBe("[TEST] Quick chat about Sample Fintech");
    expect(envelope.text).toContain("[TEST SEND — Founder Reach]");
    expect(envelope.text).toContain("Intended founder (NOT emailed): Aarav Sample");
    expect("cc" in envelope).toBe(false);
    expect("bcc" in envelope).toBe(false);
  });
});
