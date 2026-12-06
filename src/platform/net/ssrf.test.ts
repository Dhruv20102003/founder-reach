import { describe, expect, it } from "vitest";
import { ValidationError } from "@/platform/errors";
import { assertSafePublicHttpUrl, isPrivateOrReservedIp } from "./ssrf";

describe("SSRF private network guard", () => {
  it("identifies private IPv4 and IPv6 ranges", () => {
    expect(isPrivateOrReservedIp("127.0.0.1")).toBe(true);
    expect(isPrivateOrReservedIp("10.0.0.1")).toBe(true);
    expect(isPrivateOrReservedIp("172.16.5.4")).toBe(true);
    expect(isPrivateOrReservedIp("192.168.1.10")).toBe(true);
    expect(isPrivateOrReservedIp("169.254.169.254")).toBe(true);
    expect(isPrivateOrReservedIp("::1")).toBe(true);
    expect(isPrivateOrReservedIp("fd12::1")).toBe(true);
    expect(isPrivateOrReservedIp("93.184.216.34")).toBe(false);
  });

  it("blocks localhost, metadata hosts, and DNS resolving to private IPs", async () => {
    await expect(
      assertSafePublicHttpUrl("http://localhost:3000/test")
    ).rejects.toThrow(ValidationError);

    await expect(
      assertSafePublicHttpUrl("http://169.254.169.254/latest/meta-data")
    ).rejects.toThrow(ValidationError);

    await expect(
      assertSafePublicHttpUrl("https://evil-rebind.example", async () => [
        { address: "10.0.0.42" },
      ])
    ).rejects.toThrow(ValidationError);

    const ok = await assertSafePublicHttpUrl(
      "https://sample.example/about",
      async () => [{ address: "93.184.216.34" }]
    );
    expect(ok.hostname).toBe("sample.example");
  });
});
