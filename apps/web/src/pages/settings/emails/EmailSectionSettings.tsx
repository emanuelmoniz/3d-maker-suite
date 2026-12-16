import {
  EMAIL_VARIABLES,
  type EmailSection,
  type EmailSectionOf,
  type EmailTemplateType,
  emailHrefSchema,
  emailVariableGroups,
} from "@3d-maker-suite/core";
import { type ReactNode, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Collapsible } from "../../../components/Collapsible.tsx";
import { FormField, inputClass } from "../../../components/FormField.tsx";
import { useVariableInsert, VariableChips } from "../../../components/VariableChips.tsx";
import { ColorField, fieldGrid, Panel, SelectField } from "../documents/fields.tsx";
import { ALIGN, ALIGN_LABELS } from "../documents/labels.ts";
import {
  type Change,
  Columns,
  Common,
  DividerSettings,
  ImageSettings,
  RichContent,
  SpacerSettings,
  TextStyle,
} from "../documents/SectionSettings.tsx";
import { EMAIL_SECTION_LABELS } from "./labels.ts";

type Button = EmailSectionOf<"button">;

/** A button: its words and where it goes, both with variables; where it sits and its colour. */
function ButtonSettings({
  section,
  type,
  accent,
  onChange,
}: {
  section: Button;
  type: EmailTemplateType;
  accent: string;
  onChange: Change<Button>;
}) {
  const { t } = useTranslation();
  const labelRef = useRef<HTMLInputElement>(null);
  const { track, insert } = useVariableInsert(labelRef, (el, value) =>
    onChange((s) => (el === labelRef.current ? { ...s, label: value } : { ...s, href: value })),
  );
  const hrefWrong = !!section.href.trim() && !emailHrefSchema.safeParse(section.href).success;
  return (
    <>
      <div className={fieldGrid}>
        <FormField
          label={t("emails:button.label")}
          error={section.label.trim() ? undefined : t("emails:button.labelMissing")}
        >
          {(p) => (
            <input
              {...p}
              ref={labelRef}
              className={inputClass}
              value={section.label}
              maxLength={200}
              onFocus={track}
              onChange={(e) => {
                const label = e.target.value.replace(/[\r\n]+/g, " ");
                onChange((s) => ({ ...s, label }));
              }}
            />
          )}
        </FormField>
        <FormField
          label={t("emails:button.href")}
          hint={t("emails:button.hrefHint", { example: "{{alert.link}}" })}
          error={
            hrefWrong
              ? t("emails:button.hrefInvalid")
              : section.href.trim()
                ? undefined
                : t("emails:button.hrefMissing")
          }
        >
          {(p) => (
            <input
              {...p}
              className={inputClass}
              value={section.href}
              maxLength={2000}
              inputMode="url"
              autoComplete="off"
              onFocus={track}
              onChange={(e) => {
                const href = e.target.value;
                onChange((s) => ({ ...s, href }));
              }}
            />
          )}
        </FormField>
      </div>
      <VariableChips
        names={EMAIL_VARIABLES[type]}
        title={t("emails:variables")}
        hint={t("emails:variablesHint")}
        insertLabel={(name) => t("emails:insert", { name })}
        onInsert={insert}
      />
      <div className={fieldGrid}>
        <SelectField
          label={t("settings:documents.editor.image.align")}
          value={section.align}
          options={ALIGN.map((a) => ({ value: a, label: t(ALIGN_LABELS[a]) }))}
          onChange={(align) => onChange((s) => ({ ...s, align }))}
        />
        <ColorField
          label={t("emails:button.color")}
          inheritLabel={t("emails:button.useAccent")}
          value={section.color}
          fallback={accent}
          onChange={(color) => onChange((s) => ({ ...s, color }))}
        />
      </div>
    </>
  );
}

/** The selected section of an email (6.5.0 Step 11): the documents' forms, and the button's. */
export function EmailSectionSettings({
  section,
  type,
  accent,
  onChange,
}: {
  section: EmailSection;
  type: EmailTemplateType;
  /** The email's accent, a button's colour unless it has its own. */
  accent: string;
  onChange: (fn: (s: EmailSection) => EmailSection) => void;
}) {
  const { t } = useTranslation();
  const name = t(EMAIL_SECTION_LABELS[section.type]);
  const variables = emailVariableGroups(type);
  const as = <T extends EmailSection["type"]>() => onChange as unknown as Change<EmailSectionOf<T>>;
  let own: ReactNode = null;
  // What the Content block's (i) icon explains, for a type whose settings need it.
  let ownHint: string | undefined;
  switch (section.type) {
    case "text":
      own = (
        <>
          <RichContent
            section={section}
            variables={variables}
            label={t("settings:documents.editor.text.content", { name })}
            onChange={as<"text">()}
          />
          <TextStyle section={section} onChange={as<"text">()} />
        </>
      );
      break;
    case "columns":
      ownHint = t("emails:editor.columnsHint");
      own = (
        <>
          <Columns section={section} variables={variables} onChange={as<"columns">()} />
          <TextStyle section={section} onChange={as<"columns">()} />
        </>
      );
      break;
    case "image":
      own = (
        <ImageSettings
          section={section}
          hint={t("emails:editor.logoHint")}
          onChange={as<"image">()}
        />
      );
      break;
    case "button":
      ownHint = t("emails:button.hint");
      own = (
        <ButtonSettings section={section} type={type} accent={accent} onChange={as<"button">()} />
      );
      break;
    case "spacer":
      own = <SpacerSettings section={section} onChange={as<"spacer">()} />;
      break;
    case "divider":
      own = <DividerSettings section={section} onChange={as<"divider">()} />;
      break;
  }
  // 6.6.0 Step 5: the settings fold into blocks, the first (its own) open, the rest closed.
  return (
    <Panel title={name}>
      <Collapsible
        title={t("settings:documents.editor.blocks.content")}
        hint={ownHint}
        className=""
        defaultOpen
      >
        {/* The block's own settings keep the panel's spacing between them (6.6.0 Step 5). */}
        <div className="grid gap-4">{own}</div>
      </Collapsible>
      <Collapsible title={t("settings:documents.editor.common.title")} className="">
        <Common section={section} onChange={onChange} />
      </Collapsible>
    </Panel>
  );
}
