import type { ChannelSettings } from "@3d-maker-suite/core";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../components/Button.tsx";
import { FormField, inputClass } from "../../components/FormField.tsx";
import { useSavePart } from "../../components/SaveBar.tsx";
import { Section } from "../../components/Section.tsx";
import { useChannels, useSaveChannel, useTestChannel } from "../../lib/alerts.ts";

// i18n keys are written out in full so `pnpm i18n:check` can see them.
// `own`: the no-users mode's destination; with accounts each user sets their own (ADR-0016).
type Field = {
  name: string;
  label: string;
  secret?: boolean;
  own?: boolean;
  hint?: string;
  maxLength?: number;
};
const STATUS = {
  testOk: "alerts:channels.status.testOk",
  testFailed: "alerts:channels.status.testFailed",
} as const;
const CHANNELS: { id: string; title: string; fields: Field[] }[] = [
  {
    id: "email",
    title: "alerts:channels.email.name",
    fields: [
      { name: "host", label: "alerts:channels.email.host" },
      { name: "port", label: "alerts:channels.email.port" },
      { name: "user", label: "alerts:channels.email.user" },
      { name: "password", label: "alerts:channels.email.password", secret: true },
      { name: "from", label: "alerts:channels.email.from", hint: "alerts:channels.email.fromHint" },
      {
        name: "fromName",
        label: "alerts:channels.email.fromName",
        hint: "alerts:channels.email.fromNameHint",
        maxLength: 100,
      },
      { name: "to", label: "alerts:channels.email.to", own: true },
    ],
  },
  {
    id: "ntfy",
    title: "alerts:channels.ntfy.name",
    fields: [
      { name: "server", label: "alerts:channels.ntfy.server" },
      { name: "topic", label: "alerts:channels.ntfy.topic", own: true },
      { name: "token", label: "alerts:channels.ntfy.token", secret: true, own: true },
    ],
  },
];

function ChannelForm({
  def,
  saved,
  wide,
}: {
  def: (typeof CHANNELS)[number];
  saved?: ChannelSettings;
  wide?: boolean;
}) {
  const { t } = useTranslation();
  const save = useSaveChannel();
  const test = useTestChannel();
  const [status, setStatus] = useState<"testOk" | "testFailed" | null>(null);
  // A secret starts empty: typed, it replaces the stored one.
  const start: Record<string, string | boolean> = {
    enabled: !!saved?.enabled,
    ...Object.fromEntries(
      def.fields.map((x) => [x.name, x.secret ? "" : (saved?.config[x.name] ?? "")]),
    ),
  };
  const [draft, setDraft] = useState(start);
  const dirty = JSON.stringify(draft) !== JSON.stringify(start);
  // Saved with the page (6.4.0 Step 18b).
  useSavePart(dirty, () => {
    const fields = (secret: boolean) =>
      Object.fromEntries(
        def.fields
          .filter((x) => !!x.secret === secret)
          .map((x) => [x.name, String(draft[x.name]).trim()]),
      );
    return save.mutateAsync({
      id: def.id,
      input: { enabled: !!draft.enabled, config: fields(false), secrets: fields(true) },
    });
  });

  return (
    <div className="grid gap-3">
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={!!draft.enabled}
          onChange={(e) => setDraft({ ...draft, enabled: e.target.checked })}
        />
        {t("alerts:channels.enabled")}
      </label>
      {/* A full-width card puts its fields in two columns on a desktop. */}
      <div className={wide ? "grid gap-3 lg:grid-cols-2" : "grid gap-3"}>
        {def.fields.map((x) => (
          <FormField
            key={x.name}
            label={t(x.label)}
            hint={
              x.secret && saved?.secretsSet.includes(x.name)
                ? t("alerts:channels.secretKept")
                : x.own
                  ? t("alerts:channels.noUsersOnly")
                  : x.hint
                    ? t(x.hint, { app: "{{app.name}}", company: "{{company.name}}" })
                    : undefined
            }
          >
            {(p) => (
              <input
                {...p}
                className={inputClass}
                type={x.secret ? "password" : "text"}
                autoComplete="off"
                maxLength={x.maxLength}
                value={String(draft[x.name])}
                onChange={(e) => setDraft({ ...draft, [x.name]: e.target.value })}
              />
            )}
          </FormField>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {/* A test sends what is saved: with edits waiting, it would test the old settings. */}
        <Button
          disabled={!saved?.enabled || dirty || test.isPending}
          aria-describedby={dirty ? `${def.id}-save-first` : undefined}
          onClick={() =>
            test.mutate(def.id, { onSuccess: (r) => setStatus(r.ok ? "testOk" : "testFailed") })
          }
        >
          {t("alerts:channels.test")}
        </Button>
        {dirty && (
          <span id={`${def.id}-save-first`} className="text-muted">
            {t("common:saveBar.saveFirst")}
          </span>
        )}
        <span role="status" className={status === "testFailed" ? "text-bad" : "text-muted"}>
          {status && t(STATUS[status])}
          {save.isError && t("alerts:channels.status.invalid")}
        </span>
      </div>
    </div>
  );
}

/**
 * One channel's card, which joins its page's Save: email in Settings → Emails, ntfy in Alerts
 * settings. `wide`: a full-width card, its fields in two desktop columns.
 */
export function ChannelCards({ only, wide }: { only: "email" | "ntfy"; wide?: boolean }) {
  const { t } = useTranslation();
  const { data } = useChannels();
  return CHANNELS.filter((def) => def.id === only).map((def) => {
    const saved = data?.find((c) => c.id === def.id);
    return (
      <Section key={def.id} title={t(def.title)}>
        {/* Re-keyed by what is saved, so the fields show the stored values after a save. */}
        <ChannelForm key={JSON.stringify(saved)} def={def} saved={saved} wide={wide} />
      </Section>
    );
  });
}
