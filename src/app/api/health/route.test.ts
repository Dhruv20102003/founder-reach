import { describe, expect, it, vi } from "vitest";
import { GET } from "./route";
import * as health from "@/platform/health";

describe("GET /api/health", () => {
  it("returns 200 when database check passes", async () => {
    vi.spyOn(health, "checkDatabaseHealth").mockResolvedValueOnce({ ok: true });
    const response = await GET();
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json.ok).toBe(true);
    expect(json.service).toBe("founder-reach");
    expect(json.db).toBe("ok");
  });

  it("returns 503 when database check fails", async () => {
    vi.spyOn(health, "checkDatabaseHealth").mockResolvedValueOnce({
      ok: false,
      error: "connection refused",
    });
    const response = await GET();
    const json = await response.json();

    expect(response.status).toBe(503);
    expect(json.ok).toBe(false);
    expect(json.service).toBe("founder-reach");
    expect(json.db).toBe("error");
  });
});
