import { afterEach, describe, expect, it, vi } from "vitest";
import { devDebug } from "@/lib/devDebug";

describe("devDebug", () => {
  const originalEnv = process.env.NODE_ENV;

  afterEach(() => {
    process.env.NODE_ENV = originalEnv;
    vi.restoreAllMocks();
  });

  it("n’appelle pas console.debug en production", () => {
    process.env.NODE_ENV = "production";
    const spy = vi.spyOn(console, "debug").mockImplementation(() => {});
    devDebug("scope", new Error("x"));
    expect(spy).not.toHaveBeenCalled();
  });

  it("appelle console.debug en development", () => {
    process.env.NODE_ENV = "development";
    const spy = vi.spyOn(console, "debug").mockImplementation(() => {});
    const err = new Error("fail");
    devDebug("presence", err);
    expect(spy).toHaveBeenCalledOnce();
    expect(spy.mock.calls[0][0]).toContain("[LeadNexus][presence]");
    expect(spy.mock.calls[0][1]).toBe(err);
  });
});
