import { describe, expect, it } from "vitest";
import {
  createSignedWorkspaceToken,
  hashClientKey,
  verifySignedWorkspaceToken,
} from "./workspace";

const SECRET = "test-cookie-secret-that-is-at-least-32-chars";
const VALID_ID = "11111111-2222-4333-8444-555555555555";

describe("workspace cookie signing", () => {
  it("verifies a validly signed workspace token", () => {
    const token = createSignedWorkspaceToken(VALID_ID, SECRET);
    expect(verifySignedWorkspaceToken(token, SECRET)).toBe(VALID_ID);
  });

  it("rejects a tampered workspace id or signature", () => {
    const token = createSignedWorkspaceToken(VALID_ID, SECRET);
    const [, sig] = token.split(".");
    const forgedId = "99999999-2222-4333-8444-555555555555";
    expect(verifySignedWorkspaceToken(`${forgedId}.${sig}`, SECRET)).toBeNull();
    expect(verifySignedWorkspaceToken(`${VALID_ID}.tampered`, SECRET)).toBeNull();
    expect(verifySignedWorkspaceToken(token, "wrong-secret-32-chars-minimum-1234")).toBeNull();
  });

  it("rejects malformed or missing tokens", () => {
    expect(verifySignedWorkspaceToken(undefined, SECRET)).toBeNull();
    expect(verifySignedWorkspaceToken("not-a-uuid.sig", SECRET)).toBeNull();
    expect(verifySignedWorkspaceToken(VALID_ID, SECRET)).toBeNull();
  });

  it("hashes client keys deterministically without leaking raw input", () => {
    const hashed = hashClientKey("203.0.113.10", SECRET);
    expect(hashed).toHaveLength(64);
    expect(hashed).not.toContain("203.0.113.10");
    expect(hashClientKey("203.0.113.10", SECRET)).toBe(hashed);
  });
});
