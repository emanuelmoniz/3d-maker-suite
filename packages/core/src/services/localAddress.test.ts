import { describe, expect, it } from "vitest";
import { isLocalAddress } from "./localAddress.ts";

describe("isLocalAddress", () => {
  it.each([
    "http://localhost:11434/v1",
    "http://LOCALHOST/v1",
    "http://127.0.0.1:1234/v1",
    "http://127.5.5.5",
    "http://10.0.0.5/v1",
    "http://10.255.255.255",
    "http://172.16.0.1",
    "http://172.31.255.255:8080",
    "http://192.168.1.20:8080/v1",
    "http://169.254.10.10",
    "http://[::1]:8080/v1",
    "http://[fc00::1]",
    "http://[fd12:3456::1]",
    "http://[fe80::1]",
    "http://[febf::1]",
    "http://gpu-box:8080",
    "http://nas/v1",
    "http://printer.local",
    "http://llm.lan:8080",
    "http://llm.home.arpa",
    "http://llm.internal/v1",
    "http://LLM.Internal./v1",
  ])("%s is local", (url) => {
    expect(isLocalAddress(url)).toBe(true);
  });

  it.each([
    "https://api.openai.com/v1",
    "https://api.anthropic.com",
    "http://172.32.0.1",
    "http://172.15.0.1",
    "http://192.169.0.1",
    "http://169.253.1.1",
    "http://11.0.0.1",
    "http://8.8.8.8",
    "http://[2001:db8::1]",
    "http://[fec0::1]",
    "http://[::]",
    "https://example.com",
    "https://notlocal.com",
    "https://my.local.example.com",
    "not a url",
    "",
  ])("%s is not local", (url) => {
    expect(isLocalAddress(url)).toBe(false);
  });
});
