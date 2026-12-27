import { describe, expect, it } from "vitest";
import { aiConnectionInputSchema } from "./ai.ts";

const ok = {
  name: "Local",
  protocol: "openai",
  baseUrl: "http://localhost:11434/v1",
  model: "llama3",
  readsImages: false,
};

describe("aiConnectionInputSchema", () => {
  it("takes a connection with and without a key", () => {
    expect(aiConnectionInputSchema.safeParse(ok).success).toBe(true);
    expect(aiConnectionInputSchema.safeParse({ ...ok, apiKey: "k" }).success).toBe(true);
  });

  it.each([
    "ftp://host/v1",
    "localhost:11434",
    "http://user:pw@host/v1",
    "http://user@host/v1",
    "https://host/v1?key=1",
    "https://host/v1#x",
    "https://host/v1?",
    "",
  ])("rejects the address %j", (baseUrl) => {
    expect(aiConnectionInputSchema.safeParse({ ...ok, baseUrl }).success).toBe(false);
  });

  it("limits the name and the model, and the protocol", () => {
    expect(aiConnectionInputSchema.safeParse({ ...ok, name: "" }).success).toBe(false);
    expect(aiConnectionInputSchema.safeParse({ ...ok, name: "x".repeat(61) }).success).toBe(false);
    expect(aiConnectionInputSchema.safeParse({ ...ok, model: "x".repeat(201) }).success).toBe(
      false,
    );
    expect(aiConnectionInputSchema.safeParse({ ...ok, protocol: "gemini" }).success).toBe(false);
  });
});
