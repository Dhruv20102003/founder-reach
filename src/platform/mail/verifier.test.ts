import { describe, expect, it } from "vitest";
import { maskEmail } from "./mask";
import { DnsMxEmailVerifier } from "./verifier";

describe("maskEmail", () => {
  it("masks local parts while preserving domain", () => {
    expect(maskEmail("aarav.sharma@sample.example")).toBe(
      "a***a@sample.example"
    );
    expect(maskEmail("ab@sample.example")).toBe("a***@sample.example");
    expect(maskEmail("x@sample.example")).toBe("x***@sample.example");
    expect(maskEmail(null)).toBeNull();
  });
});

describe("DnsMxEmailVerifier", () => {
  it("returns ok when MX records exist", async () => {
    const verifier = new DnsMxEmailVerifier(1000, async () => [
      { exchange: "mail.sample.example", priority: 10 },
    ]);
    const res = await verifier.verifyDomain("sample.example");
    expect(res.mxStatus).toBe("ok");
    expect(res.mxHosts).toEqual(["mail.sample.example"]);
  });

  it("returns no_mx for ENODATA or ENOTFOUND", async () => {
    const verifier = new DnsMxEmailVerifier(1000, async () => {
      const err = new Error("queryMx ENODATA") as Error & { code?: string };
      err.code = "ENODATA";
      throw err;
    });
    const res = await verifier.verifyDomain("nomx.example");
    expect(res.mxStatus).toBe("no_mx");
  });

  it("returns check_failed on transient DNS errors", async () => {
    const verifier = new DnsMxEmailVerifier(1000, async () => {
      const err = new Error("queryMx ESERVFAIL") as Error & { code?: string };
      err.code = "ESERVFAIL";
      throw err;
    });
    const res = await verifier.verifyDomain("broken.example");
    expect(res.mxStatus).toBe("check_failed");
    expect(res.error).toContain("ESERVFAIL");
  });
});
