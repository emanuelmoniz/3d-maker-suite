import type { AiLanguage, AiRun, AiTask, Project } from "@3d-maker-suite/core";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { AiDraftDialog } from "../../components/AiDraftDialog.tsx";
import { AiMenu, type AiTaskItem } from "../../components/AiMenu.tsx";
import { Combobox } from "../../components/Combobox.tsx";
import { ConfirmDialog } from "../../components/ConfirmDialog.tsx";
import { FormField, inputClass } from "../../components/FormField.tsx";
import { MarkdownEditor } from "../../components/MarkdownEditor.tsx";
import { isConflict } from "../../lib/catalog.ts";
import { uploadProjectFile, useProjectFolders } from "../../lib/projectFiles.ts";
import { projectDocResolver, projectFileUrl } from "../../lib/projects.ts";

const NEW = "\u0000new";

export type DescriptionState = {
  /** Linked file ("" = none). */
  link: string;
  text: string;
  /** The file's text as loaded (or as created), so Save only writes it when it changed. */
  original: string;
};

/**
 * Markdown editor for the description, with the file it is kept in. Picking a file loads its text
 * right away; "New file…" creates one (with the text typed so far) and picks it.
 */
export function DescriptionEditor({
  project,
  value,
  onChange,
}: {
  project?: Project;
  value: DescriptionState;
  onChange: (v: DescriptionState) => void;
}) {
  const { t } = useTranslation();
  const [loading, setLoading] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [created, setCreated] = useState<string[]>([]);
  const [asking, setAsking] = useState(false);
  const [name, setName] = useState("");
  const [folder, setFolder] = useState("");
  const [newError, setNewError] = useState<string | null>(null);
  const [draft, setDraft] = useState<{ title: string; request: AiRun } | null>(null);
  const latest = useRef(0);
  const folders = useProjectFolders(project?.id ?? "", asking);

  const saved = project?.descriptionFile ?? "";
  const docs = (project?.meta.files ?? [])
    .filter((f) => f.kind === "doc" && /\.md$/i.test(f.path))
    .map((f) => f.path);
  // The saved link stays pickable even if it is not .md.
  const paths = [...new Set([...(saved ? [saved] : []), ...docs, ...created])];

  async function pick(path: string) {
    if (path === NEW) {
      setName(paths.some((p) => /^readme\.md$/i.test(p)) ? "description.md" : "README.md");
      setFolder("");
      setNewError(null);
      setAsking(true);
      return;
    }
    setLoadFailed(false);
    if (!path || !project) return onChange({ ...value, link: path });
    const ticket = ++latest.current;
    setLoading(true);
    try {
      const res = await fetch(projectFileUrl(project.id, path));
      if (!res.ok) throw new Error(String(res.status));
      const text = await res.text();
      if (ticket === latest.current) onChange({ link: path, text, original: text });
    } catch {
      if (ticket === latest.current) setLoadFailed(true);
    } finally {
      if (ticket === latest.current) setLoading(false);
    }
  }

  async function createFile() {
    if (!project) return;
    let file = name.trim();
    if (!file) return;
    if (!/\.md$/i.test(file)) file += ".md";
    const path = folder ? `${folder}/${file}` : file;
    try {
      const text = new File([value.text], file);
      await uploadProjectFile(project.id, path, text, false, undefined, () => {});
    } catch (e) {
      return setNewError(
        t(isConflict(e) ? "projects:form.newFileExists" : "projects:form.writeError"),
      );
    }
    setCreated((c) => [...c, path]);
    onChange({ ...value, link: path, original: value.text });
    setAsking(false);
  }

  const plain = value.link.toLowerCase().endsWith(".txt");
  const hasText = !!value.text.trim();
  // Write a README only for a saved project (its facts are the saved ones); the others need text.
  const tasks: AiTaskItem[] = [
    ...(project ? [{ task: "readme", label: t("ai:tasks.readme") } as AiTaskItem] : []),
    ...(hasText
      ? ([
          { task: "improve", label: t("ai:tasks.improve") },
          { task: "shorten", label: t("ai:tasks.shorten") },
          { task: "translate", label: t("ai:tasks.translate") },
        ] as AiTaskItem[])
      : []),
  ];
  function ask(task: AiTask, language?: string) {
    setDraft({
      title: tasks.find((x) => x.task === task)?.label ?? task,
      request: {
        task,
        ...(project ? { projectId: project.id } : {}),
        ...(hasText ? { text: value.text } : {}),
        ...(language ? { language: language as AiLanguage } : {}),
      },
    });
  }
  return (
    <div className="grid gap-4">
      <div className="grid gap-2 sm:max-w-md">
        {project?.folderPath && (
          <FormField
            label={t("projects:form.descriptionFile")}
            hint={t("projects:form.descriptionFileHint")}
            error={loadFailed ? t("projects:form.descriptionLoadError") : undefined}
          >
            {(p) => (
              <Combobox
                {...p}
                value={value.link}
                onChange={pick}
                options={[
                  { value: "", label: t("projects:form.descriptionFileNone") },
                  ...paths.map((d) => ({ value: d, label: d })),
                  { value: NEW, label: t("projects:form.descriptionFileNewOption") },
                ]}
              />
            )}
          </FormField>
        )}
        <AiMenu label={t("ai:buttons.info")} tasks={tasks} onPick={ask} />
      </div>
      <MarkdownEditor
        value={value.text}
        onChange={(text) => onChange({ ...value, text })}
        resolve={project && projectDocResolver(project, value.link || null)}
        label={t("projects:form.description")}
        plain={plain}
        disabled={loading}
        placeholder={loading ? t("projects:form.descriptionLoading") : undefined}
      />
      <ConfirmDialog
        open={asking}
        title={t("projects:form.newFileTitle")}
        description={t("projects:form.newFileHint")}
        confirmLabel={t("projects:form.newFileCreate")}
        onConfirm={createFile}
        onCancel={() => setAsking(false)}
      >
        <FormField label={t("projects:form.newFileName")} error={newError ?? undefined}>
          {(p) => (
            <input
              {...p}
              className={inputClass}
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== "Enter") return;
                e.preventDefault();
                void createFile();
              }}
            />
          )}
        </FormField>
        <FormField label={t("projects:form.newFileFolder")}>
          {(p) => (
            <Combobox
              {...p}
              value={folder}
              onChange={setFolder}
              options={[
                { value: "", label: t("projects:files.projectFolder") },
                ...(folders.data ?? []).map((f) => ({ value: f, label: f })),
              ]}
            />
          )}
        </FormField>
      </ConfirmDialog>
      <AiDraftDialog
        open={!!draft}
        title={draft?.title ?? ""}
        request={draft?.request ?? null}
        onClose={() => setDraft(null)}
        onApply={(text, mode) => {
          // Only the editor's text changes; the page's Save bar saves it, as if typed.
          onChange({
            ...value,
            text: mode === "replace" ? text : value.text ? `${value.text}\n\n${text}` : text,
          });
          setDraft(null);
        }}
      />
    </div>
  );
}
