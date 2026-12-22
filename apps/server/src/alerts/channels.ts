import {
  companyVars,
  type Delivery,
  type DeliveryInput,
  defaultTemplate,
  fromOf,
  type Notification,
  type NotificationChannel,
  type Preferences,
  renderEmail,
  resolveSenderName,
  senderNameSchema,
  smtpFromSchema,
  smtpPortSchema,
  uploadedImagesIn,
} from "@3d-maker-suite/core";
import { type Db, schema } from "@3d-maker-suite/db";
import { encrypt, readStored, type Secrets } from "@3d-maker-suite/host";
import { eq } from "drizzle-orm";
import nodemailer from "nodemailer";
import { z } from "zod";
import { defaultAccent } from "../lib/accent.ts";
import { loadEmailImages } from "../lib/emailImages.ts";
import { recordEmail, type SentEmail } from "../lib/emailLog.ts";
import { readPreferences } from "../lib/preferences.ts";
import { emailTemplatesOf } from "../lib/templates.ts";

// ntfy refuses messages over 4096 bytes; the short form keeps a few detail lines.
const NTFY_LINES = 5;
const NTFY_BYTES = 4000;

export function ntfyBody(n: Notification) {
  const more = (n.detail?.length ?? 0) - NTFY_LINES;
  const text = [
    n.body,
    ...(n.detail?.slice(0, NTFY_LINES) ?? []),
    ...(more > 0 ? [`…+${more}`] : []),
  ];
  // Cut by bytes, not characters; a split multi-byte character at the end is dropped.
  return Buffer.from(text.join("\n")).subarray(0, NTFY_BYTES).toString().replace(/�$/, "");
}

// The global `topic` and `to` are the no-users mode's destination; with users each sets their own
// (ADR-0016), so the server settings stand without them.
const ntfy: NotificationChannel = {
  id: "ntfy",
  configSchema: z.object({ server: z.url(), topic: z.string().optional() }),
  secretsSchema: z.object({ token: z.string().optional() }),
  async send({ config, secrets }, n) {
    const { server, topic } = ntfy.configSchema.parse(config) as { server: string; topic?: string };
    if (!topic) throw new Error("ntfy has no topic");
    const res = await fetch(`${server.replace(/\/$/, "")}/${encodeURIComponent(topic)}`, {
      method: "POST",
      headers: {
        // HTTP headers are Latin-1, so non-ASCII titles go through RFC 2047 as ntfy documents.
        title: /^[\x20-\x7e]*$/.test(n.title)
          ? n.title
          : `=?UTF-8?B?${Buffer.from(n.title).toString("base64")}?=`,
        ...(secrets.token ? { authorization: `Bearer ${secrets.token}` } : {}),
        ...(n.url ? { click: n.url } : {}),
      },
      body: ntfyBody(n),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`ntfy responded ${res.status}`);
  },
};

const emailConfigSchema = z.object({
  host: z.string().min(1),
  port: smtpPortSchema,
  user: z.string().optional(),
  from: smtpFromSchema,
  fromName: senderNameSchema.optional(),
  to: z.string().optional(),
});

/** The SMTP connection of the email channel's settings. */
const mailTransport = (c: z.infer<typeof emailConfigSchema>, secrets: Secrets) =>
  nodemailer.createTransport({
    host: c.host,
    port: Number(c.port),
    secure: c.port === "465",
    auth: c.user ? { user: c.user, pass: secrets.password } : undefined,
    connectionTimeout: 10_000,
  });

/**
 * The email a notification goes out as, from the channel's config as `sendVia` fills it: what is
 * sent and what the history keeps (6.6.0 Step 27) are the same.
 */
function emailOf(config: unknown, n: Notification) {
  const c = emailConfigSchema.parse(config);
  if (!c.to) throw new Error("email has no recipient");
  return {
    c,
    to: c.to,
    // The template's name, else the default, which `sendVia` has filled in.
    from: { name: n.mail?.senderName || c.fromName || "", address: c.from },
    subject: n.mail?.subject ?? n.title,
    text: n.mail?.text ?? [n.body, n.detail?.join("\n"), n.url].filter(Boolean).join("\n\n"),
    html: n.mail?.html,
    attachments: n.mail?.attachments ?? [],
  };
}

const email: NotificationChannel = {
  id: "email",
  configSchema: emailConfigSchema,
  secretsSchema: z.object({ password: z.string().optional() }),
  async send({ config, secrets }, n) {
    const { c, to, from, subject, text, html, attachments } = emailOf(config, n);
    await mailTransport(c, secrets as Secrets).sendMail({
      from: fromOf(from.address, from.name),
      to,
      subject,
      text,
      ...(html !== undefined && { html }),
      // The logo the HTML shows by `cid:` (6.5.0 Step 11); nodemailer sends an image's inline.
      ...(attachments.length && {
        attachments: attachments.map((a) => ({ ...a, content: Buffer.from(a.content) })),
      }),
    });
  },
};

export const channels: NotificationChannel[] = [ntfy, email];

// One `settings` row per channel; the secret fields are an encrypted blob inside it (ADR-0005).
type Stored = {
  enabled: boolean;
  config: Record<string, string>;
  secrets: ReturnType<typeof encrypt> | null;
};
const rowKey = (id: string) => `channel:${id}`;

export function readChannel(db: Db, key: Buffer, id: string) {
  const row = db
    .select()
    .from(schema.settings)
    .where(eq(schema.settings.key, rowKey(id)))
    .get();
  const v = row?.value as Stored | undefined;
  return {
    enabled: v?.enabled ?? false,
    config: v?.config ?? {},
    secrets: (v?.secrets ? readStored(key, v.secrets) : {}) as Secrets,
  };
}

export function writeChannel(
  db: Db,
  key: Buffer,
  id: string,
  input: { enabled: boolean; config: Record<string, string>; secrets: Secrets },
) {
  // Empty values keep what is stored, so the UI never has to read a secret back.
  const secrets = {
    ...readChannel(db, key, id).secrets,
    ...Object.fromEntries(Object.entries(input.secrets).filter(([, v]) => v)),
  };
  const value: Stored = {
    enabled: input.enabled,
    config: input.config,
    secrets: Object.keys(secrets).length ? encrypt(key, secrets) : null,
  };
  db.insert(schema.settings)
    .values({ key: rowKey(id), value })
    .onConflictDoUpdate({ target: schema.settings.key, set: { value } })
    .run();
}

/** Whether email can be sent: the channel is on and its settings are complete. */
export function emailReady(db: Db, key: Buffer) {
  const c = readChannel(db, key, "email");
  return c.enabled && emailConfigSchema.safeParse(c.config).success;
}

/** An email of the app's own, not an alert (6.4.0 Step 23: a quote with its PDF). */
export interface OutgoingMail {
  to: string[];
  cc: string[];
  bcc: string[];
  subject: string;
  text: string;
  /** Left out on a message of text alone (an alert sent again, 6.6.0 Step 27b). */
  html?: string;
  /** With a `cid`, an image the HTML shows (6.5.0 Step 11). */
  attachments: { filename: string; content: Buffer; contentType: string; cid?: string }[];
  /** The sender name, filled; "" = none. Left out = the mail server's default (6.5.0 Step 3). */
  senderName?: string;
}

/**
 * What the email channel sends from unless a template or a send says otherwise (6.5.0 Step 3): its
 * default sender name, filled, and the From address; the address is "" while email isn't set up.
 */
export function defaultSender(db: Db, key: Buffer) {
  const { config } = readChannel(db, key, "email");
  return {
    name: resolveSenderName([config.fromName], companyVars(readPreferences(db), DEFAULT_APP_NAME)),
    address: emailReady(db, key) ? (config.from ?? "") : "",
  };
}

/**
 * Sends one email through the email channel's server, from its address and a sender name; the
 * channel's own recipient doesn't apply. Throws when SMTP isn't set up or refuses the message.
 * Returns the sender it went out from.
 */
export async function sendEmail(db: Db, key: Buffer, mail: OutgoingMail) {
  const { enabled, config, secrets } = readChannel(db, key, "email");
  if (!enabled) throw new Error("email is off");
  const c = emailConfigSchema.parse(config);
  const name = mail.senderName ?? defaultSender(db, key).name;
  await mailTransport(c, secrets).sendMail({
    from: fromOf(c.from, name),
    to: mail.to,
    ...(mail.cc.length && { cc: mail.cc }),
    ...(mail.bcc.length && { bcc: mail.bcc }),
    subject: mail.subject,
    text: mail.text,
    ...(mail.html !== undefined && { html: mail.html }),
    attachments: mail.attachments,
  });
  return { name, address: c.from };
}

/** A user's own end of a channel: what replaces the global destination (and, if set, secrets). */
export type Destination = { channel: string; config: Record<string, string>; secrets?: Secrets };

/** What the email history keeps of a notification besides the email itself (6.6.0 Step 27). */
export interface SendContext {
  type: "alert" | "test";
  dataDir: string;
  log?: { warn: (o: object, m: string) => void };
  /** Who pressed a test button; none for an alert. */
  user?: { id: string; displayName: string };
}

/**
 * Throws if the channel is unknown or its saved settings are invalid. `to`: a user's destination,
 * else the global one (the no-users mode). An email the server took is kept in the history.
 */
export async function sendVia(
  db: Db,
  key: Buffer,
  id: string,
  n: Notification,
  ctx: SendContext,
  to?: Omit<Destination, "channel">,
) {
  const channel = channels.find((c) => c.id === id);
  if (!channel) throw new Error(`Unknown channel ${id}`);
  const { config, secrets } = readChannel(db, key, id);
  // The email channel's default sender name may name the app or the company (6.5.0 Step 3).
  const filled = id === "email" ? { fromName: defaultSender(db, key).name } : {};
  const used = { ...config, ...filled, ...to?.config };
  await channel.send({ config: used, secrets: to?.secrets ?? secrets }, n);
  if (id !== "email") return;
  const { c: _, to: address, ...sent } = emailOf(used, n);
  const kept: SentEmail = {
    ...sent,
    type: ctx.type,
    to: address
      .split(",")
      .map((a) => a.trim())
      .filter(Boolean),
    cc: [],
    bcc: [],
    templateName: n.mail?.templateName,
    userId: ctx.user?.id,
    userName: ctx.user?.displayName,
  };
  recordEmail(db, ctx.dataDir, kept, ctx.log);
}

// --- Per-user delivery (ADR-0016): the servers are the channels' above, the ends are the user's.
type UserRow = typeof schema.users.$inferSelect;

/** Where a user's notify alerts go. A user's ntfy goes with their own token or none, never the global one. */
export function destinationsOf(key: Buffer, user: Pick<UserRow, "email" | "delivery">) {
  const d = user.delivery;
  const out: Destination[] = [];
  if (d.email) out.push({ channel: "email", config: { to: d.emailTo || user.email } });
  if (d.ntfyTopic)
    out.push({
      channel: "ntfy",
      config: { topic: d.ntfyTopic },
      secrets: d.ntfyToken ? readStored(key, d.ntfyToken) : {},
    });
  return out;
}

export const deliveryView = (d: UserRow["delivery"]): Delivery => ({
  email: !!d.email,
  emailTo: d.emailTo || null,
  ntfyTopic: d.ntfyTopic || null,
  ntfyTokenSet: !!d.ntfyToken,
});

/** Left-out fields keep what is stored; an empty token keeps it too, null removes it. */
export function writeDelivery(db: Db, key: Buffer, user: UserRow, input: DeliveryInput) {
  const { ntfyToken, ...rest } = input;
  const next = { ...user.delivery, ...rest };
  if (ntfyToken === null) delete next.ntfyToken;
  else if (ntfyToken) next.ntfyToken = encrypt(key, { token: ntfyToken });
  // Empty = unset: the account email, no topic.
  if (!next.emailTo) delete next.emailTo;
  if (!next.ntfyTopic) delete next.ntfyTopic;
  db.update(schema.users).set({ delivery: next }).where(eq(schema.users.id, user.id)).run();
  return deliveryView(next);
}

/** The app's name when none is set; the web shows its translation of `common:appName` instead. */
export const DEFAULT_APP_NAME = "3D Maker Suite";

/**
 * An email from the default template of `type` (6.4.0 Step 19), with the company's variables;
 * since 6.5.0 Step 11 drawn from its sections, the company logo attached when it shows it.
 */
export async function mailOf(
  db: Db,
  prefs: Preferences,
  type: "alert" | "test",
  vars: Record<string, string> = {},
  dataDir = "",
): Promise<NonNullable<Notification["mail"]>> {
  const template = defaultTemplate(emailTemplatesOf(db), type);
  const images = await loadEmailImages(dataDir, {
    alt: prefs.companyName || prefs.appName || DEFAULT_APP_NAME,
    sources: uploadedImagesIn(JSON.stringify(template.content)),
  });
  const company = companyVars(prefs, DEFAULT_APP_NAME);
  const out = renderEmail(
    template,
    { ...company, ...vars },
    { images: images.resolve, lang: prefs.language, accent: defaultAccent(db) },
  );
  const attachments = images.attachments(out.images);
  return {
    subject: out.subject,
    text: out.text,
    html: out.html,
    senderName: resolveSenderName([template.senderName], company),
    templateName: template.name,
    ...(attachments.length && { attachments }),
  };
}

/** What a test button sends: email from the test template, the rest a short line. */
export async function testNotification(
  db: Db,
  dataDir: string,
  url?: string,
): Promise<Notification> {
  const prefs = readPreferences(db);
  return {
    title: prefs.appName || DEFAULT_APP_NAME,
    body: "Test notification",
    ...(url && { url }),
    mail: await mailOf(db, prefs, "test", {}, dataDir),
  };
}

/** The test button: each of the user's destinations on an enabled channel, and whether it went through. */
export async function testDelivery(
  db: Db,
  key: Buffer,
  user: UserRow,
  log: { warn: (o: object, m: string) => void },
  url?: string,
  dataDir = "",
) {
  const results = [];
  for (const d of destinationsOf(key, user)) {
    if (!readChannel(db, key, d.channel).enabled) continue;
    try {
      const n = await testNotification(db, dataDir, url);
      await sendVia(db, key, d.channel, n, { type: "test", dataDir, log, user }, d);
      results.push({ channel: d.channel, ok: true });
    } catch (e) {
      log.warn({ err: e, channel: d.channel }, "test notification failed");
      results.push({ channel: d.channel, ok: false });
    }
  }
  return results;
}
