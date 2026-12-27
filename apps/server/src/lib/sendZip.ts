import { createReadStream } from "node:fs";
import type { Readable } from "node:stream";
import type { FastifyReply } from "fastify";
import yazl from "yazl";

/** A response as a download named `name`. */
export const attachment = (reply: FastifyReply, name: string) =>
  reply.header("content-disposition", `attachment; filename*=UTF-8''${encodeURIComponent(name)}`);

/**
 * A zip streamed as it is made, stored (3MF is a zip already); each file is opened only when its
 * turn comes, one at a time. A failure then cuts the connection: the browser reports a failed
 * download instead of saving a broken zip.
 */
export function sendZip(
  reply: FastifyReply,
  name: string,
  files: { path: string; open: () => Promise<string> }[],
) {
  const zip = new yazl.ZipFile();
  const out = zip.outputStream as Readable;
  zip.on("error", (e) => out.destroy(e));
  for (const f of files)
    zip.addReadStreamLazy(f.path, { compress: false }, (cb) =>
      f.open().then(
        (abs) => cb(null, createReadStream(abs)),
        (e) => cb(e, undefined as never),
      ),
    );
  zip.end();
  return attachment(reply, `${name}.zip`).type("application/zip").send(out);
}
