import type { Publication } from "@3d-maker-suite/core";
import { Download, ExternalLink } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button, buttonClass } from "../../components/Button.tsx";
import { FormDialog } from "../../components/FormDialog.tsx";
import { FormField, inputClass } from "../../components/FormField.tsx";
import { Markdown } from "../../components/Markdown.tsx";
import { Section } from "../../components/Section.tsx";
import { copyRich, copyText } from "../../lib/clipboard.ts";
import { formatDate } from "../../lib/format.ts";
import {
  publicationDownloadUrl,
  useMarkPublished,
  useUnmarkPublished,
} from "../../lib/publishing.ts";
import { PLATFORM_LABELS, PLATFORM_SITES } from "./platformLabels.ts";

const SHOWN_MS = 2000;

/**
 * A copy button over any copy: the label turns to "Copied" for a moment when it works, and
 * stays when it doesn't (the person presses it again, or copies by hand).
 */
function CopyAction({
  label,
  disabled,
  copy,
}: {
  label: string;
  disabled?: boolean;
  copy: () => Promise<boolean>;
}) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return (
    <Button
      disabled={disabled}
      onClick={async () => {
        if (await copy()) {
          setCopied(true);
          window.clearTimeout(timer.current);
          timer.current = window.setTimeout(() => setCopied(false), SHOWN_MS);
        }
      }}
    >
      {copied ? t("common:copy.copied") : label}
    </Button>
  );
}

/**
 * One field's line: its name and its copy button(s), always shown (the buttons are disabled while
 * the field is empty). The `group` role names the line, so two buttons called **Copy** can be told
 * apart.
 */
function CopyRow({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: a group of copy buttons under a text label, not a form field set
    <div role="group" aria-label={name} className="flex flex-wrap items-center gap-2">
      <span className="text-sm text-muted">{name}</span>
      {children}
    </div>
  );
}

/**
 * The step a person does on the site: download the files, copy the texts, open the site, mark
 * the listing published. Everything reads the saved listing; with unsaved changes it says to
 * save first. Nothing is blocked by open required lines: the note only says how many there are.
 */
export function PublishSteps({ data, dirty }: { data: Publication; dirty: boolean }) {
  const { t } = useTranslation();
  const mark = useMarkPublished(data.id);
  const unmark = useUnmarkPublished(data.id);
  const [askingUrl, setAskingUrl] = useState(false);
  const richRef = useRef<HTMLDivElement>(null);

  const off = dirty; // the saved listing is what gets copied, downloaded and marked
  const open = data.checks.filter((c) => c.level === "required" && c.state !== "ok").length;
  const site = PLATFORM_SITES[data.platform];
  const label = PLATFORM_LABELS[data.platform];
  const platformName = label ? t(label) : data.platform;
  const copy = (text: string | null | undefined) => () => copyText(text ?? "");

  return (
    <Section title={t("publishing:publish.title")}>
      {dirty && <p className="text-sm text-muted">{t("publishing:publish.saveFirst")}</p>}
      {open > 0 && (
        <p className="text-sm text-muted">{t("publishing:publish.open", { count: open })}</p>
      )}
      {/* The copies come first, before the download: title, tags and description on one line. */}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <CopyRow name={t("publishing:form.title")}>
          <CopyAction
            label={t("publishing:publish.copy")}
            disabled={off || !data.title.trim()}
            copy={copy(data.title)}
          />
        </CopyRow>
        <CopyRow name={t("publishing:form.tags")}>
          <CopyAction
            label={t("publishing:publish.copy")}
            disabled={off || !data.tags.length}
            copy={copy(data.tags.join(", "))}
          />
        </CopyRow>
        <CopyRow name={t("publishing:form.description")}>
          <CopyAction
            label={t("publishing:publish.copyRich")}
            disabled={off || !data.description?.trim()}
            copy={() => copyRich(richRef.current as HTMLElement)}
          />
          <CopyAction
            label={t("publishing:publish.copyMarkdown")}
            disabled={off || !data.description?.trim()}
            copy={copy(data.description)}
          />
        </CopyRow>
      </div>
      {data.withProfile && (
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <CopyRow name={t("publishing:form.profileTitle")}>
            <CopyAction
              label={t("publishing:publish.copy")}
              disabled={off || !data.profileTitle?.trim()}
              copy={copy(data.profileTitle)}
            />
          </CopyRow>
          <CopyRow name={t("publishing:form.profileDescription")}>
            <CopyAction
              label={t("publishing:publish.copy")}
              disabled={off || !data.profileDescription?.trim()}
              copy={copy(data.profileDescription)}
            />
          </CopyRow>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {off ? (
          <Button disabled>
            <Download className="size-4" aria-hidden />
            {t("publishing:publish.download")}
          </Button>
        ) : (
          <a href={publicationDownloadUrl(data.id)} download className={buttonClass("secondary")}>
            <Download className="size-4" aria-hidden />
            {t("publishing:publish.download")}
          </a>
        )}
        {site && (
          <a href={site} target="_blank" rel="noreferrer" className={buttonClass("secondary")}>
            <ExternalLink className="size-4" aria-hidden />
            {platformName}
          </a>
        )}
      </div>
      {/* The description as the site shows it, off screen: what "Copy with formatting" copies. */}
      <div ref={richRef} aria-hidden className="pointer-events-none fixed top-0 left-[-10000px]">
        <Markdown>{data.description ?? ""}</Markdown>
      </div>
      {data.canEdit &&
        (data.publishedAt ? (
          <div className="grid gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm">{formatDate(data.publishedAt)}</span>
              {data.url && (
                <a
                  href={data.url}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={t("publishing:list.openSite")}
                  className="text-muted hover:text-fg"
                >
                  <ExternalLink className="size-4" aria-hidden />
                </a>
              )}
            </div>
            {data.status === "changed" && (
              <>
                <p className="text-sm text-muted">{t("publishing:publish.changed")}</p>
                <Button
                  variant="primary"
                  className="justify-self-start"
                  busy={mark.isPending}
                  disabled={off}
                  onClick={() => mark.mutate({})}
                >
                  {t("publishing:publish.markAgain")}
                </Button>
              </>
            )}
            <Button
              className="justify-self-start"
              busy={unmark.isPending}
              disabled={off}
              onClick={() => unmark.mutate()}
            >
              {t("publishing:publish.unmark")}
            </Button>
          </div>
        ) : (
          <Button
            variant="primary"
            className="justify-self-start"
            busy={mark.isPending}
            disabled={off}
            onClick={() => setAskingUrl(true)}
          >
            {t("publishing:publish.mark")}
          </Button>
        ))}
      <FormDialog
        open={askingUrl}
        title={t("publishing:publish.mark")}
        busy={mark.isPending}
        onSubmit={(f) => {
          const url = String(f.get("url") ?? "").trim();
          mark.mutate(url ? { url } : {}, { onSuccess: () => setAskingUrl(false) });
        }}
        onCancel={() => setAskingUrl(false)}
      >
        <FormField label={t("publishing:publish.url")}>
          {(p) => <input {...p} name="url" className={inputClass} type="url" />}
        </FormField>
      </FormDialog>
    </Section>
  );
}
