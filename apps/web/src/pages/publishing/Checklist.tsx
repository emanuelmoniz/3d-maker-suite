import type {
  Publication,
  PublishCheck,
  PublishCheckResult,
  PublishFacts,
  PublishPlatform,
} from "@3d-maker-suite/core";
import { runChecks } from "@3d-maker-suite/core";
import type { TFunction } from "i18next";
import { Check, Circle } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "../../components/Button.tsx";
import { Collapsible } from "../../components/Collapsible.tsx";
import { textLink } from "../../lib/cx.ts";
import { formatDate, formatList } from "../../lib/format.ts";
import { CHECK_LABELS } from "./platformLabels.ts";

const LEVELS = ["required", "recommended", "optional"] as const;
const LEVEL_KEYS: Record<(typeof LEVELS)[number], string> = {
  required: "publishing:checks.required",
  recommended: "publishing:checks.recommended",
  optional: "publishing:checks.optional",
};

/** Where a line links to: the field or the image group the check is about. */
function anchorOf(check: PublishCheck): string | null {
  if ("role" in check) return `group-${check.role}`;
  if ("field" in check) return `field-${check.field}`;
  if (check.kind === "fileOrigin") return "field-files";
  return null;
}

/** Scroll to the line's field or image group and focus it. */
function jump(anchor: string) {
  const el = document.getElementById(anchor);
  if (!el) return;
  el.scrollIntoView({ behavior: "smooth", block: "center" });
  const focusable = el.matches("input, textarea, select, [tabindex]")
    ? el
    : el.querySelector<HTMLElement>("input, textarea, select, [tabindex='-1']");
  focusable?.focus({ preventScroll: true });
}

/** What the result says next to its line: the items it found, or its count. */
function detailOf(result: PublishCheckResult, t: TFunction) {
  const d = result.detail;
  if (d?.items?.length) return formatList(d.items);
  if (d?.have != null && d?.need != null)
    return t("publishing:images.have", { have: d.have, need: d.need });
  return null;
}

/**
 * A listing's checks (ADR-0032), run in the browser on the form's current values so they follow
 * the typing. `confirm` lines are ticks the person makes (saved with the page's save bar); a
 * banned-word hit offers **This is fine**. Under the list: when the rules were checked and the
 * platform's sources.
 */
export function Checklist({
  platform,
  values,
  facts,
  readOnly,
  onToggle,
}: {
  platform: PublishPlatform;
  values: Publication;
  facts: PublishFacts;
  readOnly: boolean;
  onToggle: (id: string) => void;
}) {
  const { t } = useTranslation();
  const results = runChecks(platform, values, facts);
  const checks = new Map(platform.checks.map((c) => [c.id, c]));
  const done = results.filter((r) => r.state === "ok").length;
  const missingRequired = results.some((r) => r.level === "required" && r.state !== "ok");

  return (
    <Collapsible
      title={t("publishing:checks.title")}
      count={t("publishing:checks.count", { done, total: results.length })}
      defaultOpen={missingRequired}
      className=""
    >
      <div className="grid gap-4">
        {LEVELS.map((level) => {
          const rows = results.filter((r) => r.level === level);
          if (!rows.length) return null;
          const doneHere = rows.filter((r) => r.state === "ok").length;
          return (
            <div key={level} className="grid gap-2">
              <div className="flex items-center gap-2">
                <h4 className="font-medium">{t(LEVEL_KEYS[level])}</h4>
                <span className="text-sm text-muted">
                  {t("publishing:checks.count", { done: doneHere, total: rows.length })}
                </span>
              </div>
              <ul className="grid gap-x-6 gap-y-2 lg:grid-cols-2">
                {rows.map((r) => {
                  const check = checks.get(r.id);
                  const label = CHECK_LABELS[r.id];
                  const sentence = label ? t(label) : r.id;
                  const anchor = check ? anchorOf(check) : null;
                  const detail = detailOf(r, t);
                  return (
                    <li key={r.id} className="flex min-w-0 items-start gap-2">
                      {r.state === "confirm" ? (
                        <input
                          type="checkbox"
                          className="mt-1 shrink-0"
                          checked={values.confirmations.includes(r.id)}
                          disabled={readOnly}
                          aria-label={sentence}
                          onChange={() => onToggle(r.id)}
                        />
                      ) : r.state === "ok" ? (
                        <Check className="mt-1 size-4 shrink-0 text-ok" aria-hidden />
                      ) : (
                        <Circle className="mt-1 size-4 shrink-0 text-muted" aria-hidden />
                      )}
                      <div className="grid gap-1">
                        {r.state !== "confirm" && (
                          <span className="sr-only">
                            {t(
                              r.state === "ok"
                                ? "publishing:checks.done"
                                : "publishing:checks.missing",
                            )}
                          </span>
                        )}
                        {anchor ? (
                          <a
                            href={`#${anchor}`}
                            className={textLink}
                            onClick={(e) => {
                              e.preventDefault();
                              jump(anchor);
                            }}
                          >
                            {sentence}
                          </a>
                        ) : (
                          <span className="font-medium">{sentence}</span>
                        )}
                        {detail && <span className="text-sm text-muted">{detail}</span>}
                        {check?.confirmed === false && (
                          <span className="text-sm text-muted">
                            {t("publishing:checks.unconfirmed")}
                          </span>
                        )}
                        {r.state === "todo" && check?.kind === "bannedWords" && !readOnly && (
                          <Button
                            variant="ghost"
                            className="justify-start"
                            onClick={() => onToggle(r.id)}
                          >
                            {t("publishing:checks.fine")}
                          </Button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
        <div className="grid gap-1 border-t border-border pt-3 text-sm">
          <p className="text-muted">
            {t("publishing:checks.checkedOn", { date: formatDate(platform.checkedOn) })}
          </p>
          <ul className="flex flex-wrap gap-x-3 gap-y-1">
            {platform.sources.map((s) => (
              <li key={s.url}>
                <a className={textLink} href={s.url} target="_blank" rel="noreferrer">
                  {s.title}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Collapsible>
  );
}
