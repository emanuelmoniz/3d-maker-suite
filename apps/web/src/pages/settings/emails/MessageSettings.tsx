import {
  EMAIL_TEMPLATE_TYPES,
  EMAIL_VARIABLES,
  type EmailContent,
  type EmailTemplateInput,
  isTemplateRecipient,
  MAX_RECIPIENTS,
  senderNameSchema,
  TEMPLATE_RECIPIENTS,
} from "@3d-maker-suite/core";
import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { Collapsible } from "../../../components/Collapsible.tsx";
import { EmailListInput } from "../../../components/EmailListInput.tsx";
import { FormField, inputClass } from "../../../components/FormField.tsx";
import { Switch } from "../../../components/Switch.tsx";
import { useVariableInsert, VariableChips } from "../../../components/VariableChips.tsx";
import { cx } from "../../../lib/cx.ts";
import { useDefaultAccent } from "../../../lib/preferences.ts";
import { ColorField, fieldGrid, NumberField, SelectField } from "../documents/fields.tsx";
import { EMAIL_TYPE_LABELS, LIST_LABELS, RECIPIENT_LISTS } from "./labels.ts";

type Draft = EmailTemplateInput;

/** Whether the draft's To, Cc and Bcc can be saved: addresses or the type's variables, not too many. */
export function recipientProblems(draft: Draft) {
  const offers = TEMPLATE_RECIPIENTS[draft.type];
  const invalid = Object.fromEntries(
    RECIPIENT_LISTS.map((k) => [
      k,
      draft[k].filter((a) => !isTemplateRecipient(a, offers?.variables ?? [])),
    ]),
  ) as Record<(typeof RECIPIENT_LISTS)[number], string[]>;
  const tooMany = RECIPIENT_LISTS.reduce((n, k) => n + draft[k].length, 0) > MAX_RECIPIENTS;
  return { invalid, tooMany, any: tooMany || RECIPIENT_LISTS.some((k) => invalid[k].length) };
}

/**
 * The email template's own settings, the **Email** item of its editor (6.5.0 Step 11): its name,
 * type, whether it is the default, the sender name, To, Cc and Bcc for the types sent from a window
 * (6.5.0 Steps 3 and 4), the subject with its variables, and the card the sections sit on.
 */
export function MessageSettings({
  draft,
  builtIn,
  isDefault,
  makeDefault,
  nameMissing,
  onChange,
  onMakeDefault,
}: {
  draft: Draft;
  builtIn: boolean;
  /** Already the default of its type: the switch stays on. */
  isDefault: boolean;
  makeDefault: boolean;
  nameMissing: boolean;
  onChange: (fn: (d: Draft) => Draft) => void;
  onMakeDefault: (on: boolean) => void;
}) {
  const { t } = useTranslation();
  const subjectRef = useRef<HTMLInputElement>(null);
  const { track, insert } = useVariableInsert(subjectRef, (_el, subject) =>
    onChange((d) => ({ ...d, subject })),
  );
  const offers = TEMPLATE_RECIPIENTS[draft.type];
  const problems = recipientProblems(draft);
  const nameWrong = !senderNameSchema.safeParse(draft.senderName).success;
  const page = (patch: Partial<EmailContent["page"]>) =>
    onChange((d) => ({ ...d, content: { ...d.content, page: { ...d.content.page, ...patch } } }));

  // 6.6.0 Step 5: the email's settings fold into blocks, the first open, the rest closed.
  return (
    <div className="grid content-start gap-4">
      <Collapsible title={t("emails:editor.email")} className="" defaultOpen>
        <div className={fieldGrid}>
          <FormField
            label={t("emails:name")}
            error={nameMissing ? t("emails:editor.nameMissing") : undefined}
          >
            {(p) => (
              <input
                {...p}
                className={inputClass}
                value={draft.name}
                required
                maxLength={100}
                onChange={(e) => {
                  const name = e.target.value;
                  onChange((d) => ({ ...d, name }));
                }}
              />
            )}
          </FormField>
          <SelectField
            label={t("emails:type")}
            hint={builtIn ? t("emails:typeBuiltIn") : undefined}
            value={draft.type}
            disabled={builtIn}
            options={EMAIL_TEMPLATE_TYPES.map((x) => ({
              value: x,
              label: t(EMAIL_TYPE_LABELS[x]),
            }))}
            // A type without recipients has none; one with them starts from its own (6.5.0 Step 4).
            onChange={(type) =>
              onChange((d) => {
                const next = TEMPLATE_RECIPIENTS[type];
                const lists = !next
                  ? { to: [], cc: [], bcc: [] }
                  : TEMPLATE_RECIPIENTS[d.type]
                    ? {}
                    : { to: [...next.to], cc: [], bcc: [] };
                return { ...d, type, ...lists };
              })
            }
          />
          <div className="sm:col-span-2">
            <Switch
              label={t("emails:editor.default")}
              checked={isDefault || makeDefault}
              disabled={isDefault}
              onChange={(e) => onMakeDefault(e.target.checked)}
            />
            <p className="text-muted">
              {t(isDefault ? "emails:editor.defaultFixed" : "emails:editor.defaultHint")}
            </p>
          </div>
          <div className="sm:col-span-2">
            <FormField
              label={t("emails:senderName")}
              hint={t("emails:senderNameHint", {
                app: "{{app.name}}",
                company: "{{company.name}}",
              })}
              error={
                nameWrong
                  ? t("emails:senderNameInvalid", {
                      app: "{{app.name}}",
                      company: "{{company.name}}",
                    })
                  : undefined
              }
            >
              {(p) => (
                <input
                  {...p}
                  className={inputClass}
                  value={draft.senderName}
                  maxLength={100}
                  autoComplete="off"
                  onChange={(e) => {
                    const senderName = e.target.value;
                    onChange((d) => ({ ...d, senderName }));
                  }}
                />
              )}
            </FormField>
          </div>
        </div>
        {offers && (
          <div className="grid items-start gap-4 sm:grid-cols-2">
            {RECIPIENT_LISTS.map((k) => {
              const bad = problems.invalid[k];
              return (
                <div key={k} className={cx(k === "to" && "sm:col-span-2")}>
                  <FormField
                    label={t(LIST_LABELS[k])}
                    hint={k === "to" ? t("emails:recipients.hint") : undefined}
                    error={
                      bad.length
                        ? t("emails:recipients.invalid", {
                            count: bad.length,
                            list: bad.join(", "),
                          })
                        : k === "to" && problems.tooMany
                          ? t("emails:recipients.tooMany", { max: MAX_RECIPIENTS })
                          : undefined
                    }
                  >
                    {(p) => (
                      <EmailListInput
                        value={draft[k]}
                        onChange={(v) => onChange((d) => ({ ...d, [k]: v }))}
                        control={p}
                        variables={offers.variables}
                        field={t(LIST_LABELS[k])}
                      />
                    )}
                  </FormField>
                </div>
              );
            })}
          </div>
        )}
        <FormField label={t("emails:subject")}>
          {(p) => (
            <input
              {...p}
              ref={subjectRef}
              className={inputClass}
              value={draft.subject}
              maxLength={300}
              onFocus={track}
              onChange={(e) => {
                const subject = e.target.value;
                onChange((d) => ({ ...d, subject }));
              }}
            />
          )}
        </FormField>
        <VariableChips
          names={EMAIL_VARIABLES[draft.type]}
          title={t("emails:variables")}
          hint={t("emails:editor.subjectVariablesHint")}
          insertLabel={(name) => t("emails:insert", { name })}
          onInsert={insert}
        />
      </Collapsible>
      <Collapsible title={t("emails:editor.card")} className="">
        <div className={fieldGrid}>
          <NumberField
            label={t("emails:editor.width")}
            hint={t("emails:editor.widthHint")}
            value={draft.content.page.width}
            min={400}
            max={800}
            step={10}
            onChange={(width) => width != null && page({ width: Math.round(width) })}
          />
          <NumberField
            label={t("emails:editor.fontSize")}
            value={draft.content.page.fontSize}
            min={8}
            max={24}
            step={0.5}
            onChange={(fontSize) => fontSize != null && page({ fontSize })}
          />
          <ColorField
            label={t("emails:editor.accent")}
            hint={t("emails:editor.accentHint")}
            value={draft.content.page.accent}
            fallback={useDefaultAccent()}
            inheritLabel={t("emails:editor.accentDefault")}
            onChange={(accent) => page({ accent })}
          />
          <ColorField
            label={t("emails:editor.background")}
            value={draft.content.page.background}
            onChange={(background) => background && page({ background })}
          />
        </div>
      </Collapsible>
    </div>
  );
}
