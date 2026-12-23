import { describe, expect, it } from "vitest";
import { type RequestInfo, redact, requestLine } from "./requestLog.ts";

const call = (o: Partial<RequestInfo>) =>
  requestLine({ method: "GET", url: "/api/x", status: 200, ms: 3, ...o });

describe("requestLine", () => {
  it("a created record is named by its id and name", () => {
    const l = call({
      method: "POST",
      route: "/api/clients",
      url: "/api/clients",
      status: 201,
      body: { name: "Ana", mobile: "911" },
      answer: { id: "c1", name: "Ana" },
    });
    expect(l).toMatchObject({ level: "info", msg: 'Created clients/c1 "Ana"' });
    expect(l.tier).toBeUndefined();
    expect(l.fields).toMatchObject({
      method: "POST",
      route: "/api/clients",
      status: 201,
      ms: 3,
      changed: ["mobile", "name"],
    });
  });

  it("an update, a delete and a run say what they touched", () => {
    expect(
      call({
        method: "PATCH",
        route: "/api/printers/:id",
        url: "/api/printers/p1",
        params: { id: "p1" },
        body: { name: "A1", notes: "x" },
        answer: { id: "p1", name: "A1" },
      }),
    ).toMatchObject({
      level: "info",
      msg: 'Updated printers/p1 "A1"',
      fields: { params: { id: "p1" } },
    });
    expect(
      call({
        method: "DELETE",
        route: "/api/spools/:id",
        url: "/api/spools/s9",
        params: { id: "s9" },
        status: 204,
      }).msg,
    ).toBe("Deleted spools/s9");
    expect(
      call({
        method: "POST",
        route: "/api/integrations/:id/sync",
        url: "/api/integrations/i1/sync",
        params: { id: "i1" },
        answer: {},
      }).msg,
    ).toBe("Ran integrations/i1/sync");
  });

  it("a read is kept only at Debug", () => {
    const l = call({ route: "/api/clients", url: "/api/clients" });
    expect(l).toMatchObject({ level: "info", tier: "debug", msg: "Read clients" });
  });

  it("a refusal says its status, code and reason, at Normal", () => {
    const l = call({
      method: "POST",
      route: "/api/clients",
      url: "/api/clients",
      status: 409,
      error: { code: "conflict", message: "Name taken" },
    });
    expect(l).toMatchObject({
      level: "warn",
      tier: "normal",
      msg: "POST clients refused (409 conflict): Name taken",
      fields: { code: "conflict" },
    });
  });

  it("a validation error lists the fields that failed", () => {
    const l = call({
      method: "POST",
      route: "/api/clients",
      url: "/api/clients",
      status: 400,
      error: {
        code: "validation_error",
        message: "Invalid request",
        fields: { issues: [{ instancePath: "/name" }, { instancePath: "/mobile" }] },
      },
    });
    expect(l.msg).toBe("POST clients refused (400 validation_error): Invalid request");
    expect(l.fields.issues).toEqual(["/name", "/mobile"]);
  });

  it("a failure says only its status; the sink adds the error", () => {
    expect(
      call({ method: "POST", route: "/api/clients", url: "/api/clients", status: 500 }),
    ).toMatchObject({ level: "error", msg: "POST clients failed (500)" });
  });

  it("a request without a route says its path and query", () => {
    expect(call({ url: "/api/nope?x=1", status: 404 }).msg).toBe("GET nope?x=1 refused (404)");
  });

  it("the body goes under debug, with secrets replaced", () => {
    const l = call({
      method: "PATCH",
      route: "/api/integrations/:id",
      url: "/api/integrations/i1",
      params: { id: "i1" },
      body: { token: "abc", opts: { password: "p", host: "h" } },
      ip: "1.2.3.4",
      userAgent: "test",
    });
    expect(l.fields.debug).toEqual({
      body: { token: "[Redacted]", opts: { password: "[Redacted]", host: "h" } },
      ip: "1.2.3.4",
      userAgent: "test",
    });
    expect(JSON.stringify(l)).not.toContain("abc");
  });

  it("an upload is not stored", () => {
    const l = call({ method: "POST", route: "/api/x", url: "/api/x", body: Buffer.from("zz") });
    expect(l.fields.debug).toEqual({ body: "[upload]" });
    expect(l.fields.changed).toBeUndefined();
  });

  it("sign-ins, setup and emails keep no body, changed keys or query", () => {
    for (const url of ["/api/auth/login", "/api/setup/x", "/api/emails?to=a@b.c"]) {
      const l = call({
        method: "POST",
        route: url.split("?")[0],
        url,
        body: { email: "a@b.c", password: "pw" },
        query: { to: "a@b.c" },
      });
      expect(l.fields.changed).toBeUndefined();
      expect(l.fields.debug).toBeUndefined();
      expect(JSON.stringify(l)).not.toMatch(/a@b\.c|pw/);
    }
    expect(call({ url: "/api/emails?to=a@b.c", status: 404 }).msg).toBe("GET emails refused (404)");
  });

  it("cuts a long name at 80 characters", () => {
    const l = call({
      method: "POST",
      route: "/api/x",
      url: "/api/x",
      status: 201,
      answer: { name: "n".repeat(120) },
    });
    expect(l.msg).toBe(`Created x "${"n".repeat(80)}…"`);
  });
});

describe("redact", () => {
  it("hides secret keys, at any depth and in lists", () => {
    expect(
      redact({
        apiKey: "k",
        "api-key": "k",
        Authorization: "a",
        a: { cookie: "c", list: [{ privateKey: "p", ok: 1 }] },
        credentials: "x",
        passcode: "1",
        secrets: "s",
      }),
    ).toEqual({
      apiKey: "[Redacted]",
      "api-key": "[Redacted]",
      Authorization: "[Redacted]",
      a: { cookie: "[Redacted]", list: [{ privateKey: "[Redacted]", ok: 1 }] },
      credentials: "[Redacted]",
      passcode: "[Redacted]",
      secrets: "[Redacted]",
    });
  });

  it("hides a pairing code, but not a postal code", () => {
    expect(redact({ code: "ABCD-EFGH", postalCode: "1000" })).toEqual({
      code: "[Redacted]",
      postalCode: "1000",
    });
  });

  it("cuts strings over 500 characters", () => {
    expect(redact("a".repeat(500))).toBe("a".repeat(500));
    expect(redact("a".repeat(501))).toBe(`${"a".repeat(500)}…`);
  });

  it("folds nesting deeper than 6", () => {
    const deep = { a: { a: { a: { a: { a: { a: { a: { a: 1 } } } } } } } };
    expect(redact(deep)).toEqual({ a: { a: { a: { a: { a: { a: { a: "[…]" } } } } } } });
  });
});
