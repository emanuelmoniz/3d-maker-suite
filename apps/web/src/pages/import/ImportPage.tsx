import { IMPORT_ENTITIES, type ImportEntity } from "@3d-maker-suite/core";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Combobox } from "../../components/Combobox.tsx";
import { FormField } from "../../components/FormField.tsx";
import { Tabs } from "../../components/Tabs.tsx";
import { EmailsImport } from "./EmailsImport.tsx";
import { ExportSection } from "./ExportSection.tsx";
import { ENTITIES } from "./entities.ts";
import { FILE_KINDS, type FileKind, isFileKind, useFileKinds } from "./fileKinds.ts";
import { ImportFlow } from "./ImportFlow.tsx";
import { TemplatesImport } from "./TemplatesImport.tsx";

export const DATA_TABS = ["import", "export"] as const;
export type DataTab = (typeof DATA_TABS)[number];

function ImportSection() {
  const { t } = useTranslation();
  const [entity, setEntity] = useState<ImportEntity | FileKind>("spools");
  const fileKinds = useFileKinds("import");
  // The same picker for both flows: the spreadsheet kinds, then the file kinds (6.7.0 Step 4c).
  const picker = (
    <FormField label={t("import:entity")}>
      {(p) => (
        <Combobox
          {...p}
          value={entity}
          onChange={(v) => setEntity(v as ImportEntity | FileKind)}
          options={[
            ...IMPORT_ENTITIES.map((e) => ({ value: e, label: t(ENTITIES[e].label) })),
            ...fileKinds.map((k) => ({ value: k, label: t(FILE_KINDS[k].label) })),
          ]}
        />
      )}
    </FormField>
  );
  return (
    <section aria-label={t("import:import.title")} className="grid gap-4">
      <p className="text-muted">{t("import:import.hint")}</p>
      {isFileKind(entity) ? (
        entity === "emails" ? (
          <EmailsImport key={entity} picker={picker} />
        ) : (
          <TemplatesImport key={entity} kind={entity} picker={picker} />
        )
      ) : (
        <ImportFlow key={entity} entity={entity} picker={picker} />
      )}
    </section>
  );
}

/** The Data tab of Settings: Import and Export, a tab each. */
export function ImportPage({ tab }: { tab: DataTab }) {
  const { t } = useTranslation();
  return (
    <>
      <Tabs
        label={t("import:tabs.label")}
        items={[
          { to: "/settings/data/import", label: t("import:import.title") },
          { to: "/settings/data/export", label: t("import:exportAll.title") },
        ]}
      />
      {tab === "import" ? <ImportSection /> : <ExportSection />}
    </>
  );
}
