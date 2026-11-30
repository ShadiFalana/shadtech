import { describe, expect, it } from "vitest";
import { errorKey, fail, ok, okWithKey, success } from "@/lib/action-result";

describe("action result helpers", () => {
  it("ok() marks a successful action with the default success key", () => {
    const result = ok();

    expect(result).toEqual({ ok: true, errorKey: "common.success" });
  });

  it("ok(data) preserves the returned payload and success key", () => {
    const payload = { id: 42, title: "Saved" };

    expect(ok(payload)).toEqual({ ok: true, errorKey: "common.success", data: payload });
  });

  it("fail(key) carries the translation key and no payload", () => {
    const result = fail("errors.forbidden");

    expect(result).toEqual({ ok: false, errorKey: "errors.forbidden" });
    expect(result).not.toHaveProperty("data");
  });

  it("success() and okWithKey() carry translation keys on successful results", () => {
    expect(success()).toEqual({ ok: true, errorKey: "common.success" });
    expect(success("admin.userCreated")).toEqual({ ok: true, errorKey: "admin.userCreated" });
    expect(okWithKey("admin.roleUpdated")).toEqual({ ok: true, errorKey: "admin.roleUpdated" });
  });

  it("errorKey() reads failures and falls back for successful results", () => {
    expect(errorKey(fail("admin.requestNotPending"))).toBe("admin.requestNotPending");
    expect(errorKey(ok(), "errors.unexpected")).toBe("errors.unexpected");
    expect(errorKey(success("admin.userCreated"), "errors.unexpected")).toBe("errors.unexpected");
  });
});
