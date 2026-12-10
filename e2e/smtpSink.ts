import { type AddressInfo, createServer } from "node:net";

/** One message an SMTP client handed over: its envelope and the raw message. */
export type SunkMail = { from: string; to: string[]; data: string };

/**
 * A mail server that takes every message and keeps it (6.4.0 Step 23), so a test can send real
 * email through the app and read what went out. Plain SMTP on 127.0.0.1, no TLS and no login.
 */
export async function smtpSink() {
  const messages: SunkMail[] = [];
  const server = createServer((socket) => {
    socket.setEncoding("utf8");
    let buf = "";
    let inData = false;
    let cur: SunkMail = { from: "", to: [], data: "" };
    const reply = (line: string) => socket.write(`${line}\r\n`);
    reply("220 sink ESMTP");
    socket.on("data", (chunk: string) => {
      buf += chunk;
      for (;;) {
        if (inData) {
          // The message ends with a line holding a single dot.
          const end = buf.indexOf("\r\n.\r\n");
          if (end < 0) return;
          cur.data = buf.slice(0, end);
          buf = buf.slice(end + 5);
          inData = false;
          messages.push(cur);
          cur = { from: "", to: [], data: "" };
          reply("250 OK queued");
          continue;
        }
        const nl = buf.indexOf("\r\n");
        if (nl < 0) return;
        const line = buf.slice(0, nl);
        buf = buf.slice(nl + 2);
        const cmd = line.slice(0, 4).toUpperCase();
        if (cmd === "EHLO") reply("250-sink\r\n250 8BITMIME");
        else if (cmd === "HELO") reply("250 sink");
        else if (cmd === "MAIL") {
          cur.from = /<([^>]*)>/.exec(line)?.[1] ?? "";
          reply("250 OK");
        } else if (cmd === "RCPT") {
          cur.to.push(/<([^>]*)>/.exec(line)?.[1] ?? "");
          reply("250 OK");
        } else if (cmd === "DATA") {
          inData = true;
          reply("354 End with <CRLF>.<CRLF>");
        } else if (cmd === "QUIT") socket.end("221 Bye\r\n");
        else reply("250 OK");
      }
    });
    socket.on("error", () => {});
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  return {
    port: (server.address() as AddressInfo).port,
    messages,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

/**
 * A raw message with its quoted-printable parts read (6.5.0 Step 11): soft line breaks joined and
 * `=XX` bytes put back, so a test can look for `src="cid:..."` in the HTML part. Headers and
 * base64 parts pass unchanged.
 */
export const decodeMail = (data: string) =>
  Buffer.from(
    data
      .replace(/=\r?\n/g, "")
      .replace(/=([0-9A-F]{2})/g, (_, h: string) => String.fromCharCode(Number.parseInt(h, 16))),
    "latin1",
  ).toString("utf8");
