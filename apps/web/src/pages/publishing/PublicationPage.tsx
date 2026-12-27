import type {
  AiLanguage,
  AiRun,
  AiTask,
  Project,
  ProjectDetail,
  Publication,
  PublishFacts,
  PublishPlatform,
  UploadType,
} from "@3d-maker-suite/core";
import { useParams } from "@tanstack/react-router";
import type { TFunction } from "i18next";
import { Check, Plus, Sparkles, Trash2, X } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { AiDraftDialog } from "../../components/AiDraftDialog.tsx";
import { AiMenu, type AiTaskItem } from "../../components/AiMenu.tsx";
import { AiPromptDialog, type AiPromptSend } from "../../components/AiPromptDialog.tsx";
import { Badge } from "../../components/Badge.tsx";
import { Button } from "../../components/Button.tsx";
import { Combobox } from "../../components/Combobox.tsx";
import { ConfirmDialog } from "../../components/ConfirmDialog.tsx";
import { FilePicker } from "../../components/FilePicker.tsx";
import { FormField, formGrid, inputClass } from "../../components/FormField.tsx";
import { IconButton } from "../../components/IconButton.tsx";
import { ItemMissing } from "../../components/ItemMissing.tsx";
import { MarkdownEditor } from "../../components/MarkdownEditor.tsx";
import { PageHeader } from "../../components/PageHeader.tsx";
import { ProjectRef } from "../../components/ProjectRef.tsx";
import { SaveBar, useBack } from "../../components/SaveBar.tsx";
import { Section } from "../../components/Section.tsx";
import { Switch } from "../../components/Switch.tsx";
import { aiLines, runAi, useAiStatus } from "../../lib/ai.ts";
import { useDraft } from "../../lib/draft.ts";
import { formatDuration, formatList, formatWeight } from "../../lib/format.ts";
import { usePrintsOfProject } from "../../lib/prints.ts";
import { useProject } from "../../lib/projects.ts";
import { usePatchPublication, usePlatforms, usePublication } from "../../lib/publishing.ts";
import { Checklist } from "./Checklist.tsx";
import { ListingImages } from "./ListingImages.tsx";
import { PublishSteps } from "./PublishSteps.tsx";
import { OPTION_LABELS, STATUS_LABELS, STATUS_TONES } from "./platformLabels.ts";

const ext = (path: string) => path.slice(path.lastIndexOf(".") + 1).toLowerCase();

/** The platform's limit on a field's text, when it sets one (undefined: no limit shown). */
function textMax(p: PublishPlatform | undefined, field: string) {
  const c = p?.checks.find((x) => x.kind === "textLength" && x.field === field);
  return c?.kind === "textLength" ? c.max : undefined;
}

/** The platform's limit on one item of a list field (a tag's characters). */
function itemMax(p: PublishPlatform | undefined, field: string) {
  const c = p?.checks.find((x) => x.kind === "itemLength" && x.field === field);
  return c?.kind === "itemLength" ? c.max : undefined;
}

/** The project's facts as short lines, for **Fill from the project** (works with AI off). */
function factLines(p: Project, t: TFunction) {
  const plates = p.meta.models.reduce((n, m) => n + m.plates.length, 0);
  const times = p.meta.models
    .flatMap((m) => m.plates.map((pl) => pl.printTimeSeconds))
    .filter((s): s is number => s != null);
  const grams = p.meta.models
    .flatMap((m) => m.plates.map((pl) => pl.weightGrams))
    .filter((g): g is number => g != null);
  const lines: string[] = [];
  if (p.meta.materials.length)
    lines.push(t("publishing:facts.materials", { list: formatList(p.meta.materials) }));
  if (plates) lines.push(t("publishing:facts.plates", { count: plates }));
  if (times.length)
    lines.push(
      t("publishing:facts.time", { time: formatDuration(times.reduce((a, b) => a + b, 0)) }),
    );
  if (grams.length)
    lines.push(
      t("publishing:facts.weight", { weight: formatWeight(grams.reduce((a, b) => a + b, 0)) }),
    );
  return lines;
}

/** The 3MF's own facts, shown beside the profile file: slicer, printer, plates, time, presets. */
function modelLines(m: Project["meta"]["models"][number], t: TFunction) {
  const lines: string[] = [];
  if (m.slicer)
    lines.push(
      t("publishing:form.slicer", {
        name: `${m.slicer.name}${m.slicer.version ? ` ${m.slicer.version}` : ""}`,
      }),
    );
  if (m.printerModel) lines.push(t("publishing:form.printer", { printer: m.printerModel }));
  if (m.plates.length) lines.push(t("publishing:facts.plates", { count: m.plates.length }));
  const times = m.plates.map((pl) => pl.printTimeSeconds).filter((s): s is number => s != null);
  if (times.length)
    lines.push(
      t("publishing:facts.time", { time: formatDuration(times.reduce((a, b) => a + b, 0)) }),
    );
  const presets = [
    ...new Set(m.plates.flatMap((pl) => pl.filaments.map((f) => f.preset)).filter(Boolean)),
  ];
  if (presets.length)
    lines.push(t("publishing:form.filamentPresets", { list: formatList(presets as string[]) }));
  return lines;
}

/** A listing's page: its texts and fields, saved with the one save bar. Read-only without `canEdit`. */
export function PublicationPage() {
  const { id } = useParams({ strict: false }) as { id: string };
  const { data, isError } = usePublication(id);
  const platforms = usePlatforms().data ?? [];
  const project = useProject(data?.projectId ?? "");
  if (isError) return <ItemMissing back="/publishing" />;
  if (!data) return null;
  return (
    <PublicationForm
      key={data.updatedAt}
      data={data}
      project={project.data}
      platform={platforms.find((p) => p.id === data.platform)}
    />
  );
}

function PublicationForm({
  data,
  project,
  platform,
}: {
  data: Publication;
  project?: ProjectDetail;
  platform?: PublishPlatform;
}) {
  const { t } = useTranslation();
  const back = useBack();
  const draft = useDraft(data);
  const patch = usePatchPublication(data.id);
  const readOnly = !data.canEdit;
  // `data` is there, so the values are the listing with the edits over it.
  const values: Publication = draft.values ?? data;
  const set = draft.set;
  const [tagField, setTagField] = useState("");
  const [askingFill, setAskingFill] = useState(false);

  // AI (Step 11): the buttons show only with the right, the switch on and a connection, and never
  // on a read-only listing. Everything a draft lands in is the form's, saved by the one save bar.
  const { enabled, connections } = useAiStatus();
  const ai = enabled && connections.length > 0 && !readOnly;
  const [descDraft, setDescDraft] = useState<{ title: string; request: AiRun } | null>(null);
  const [profileDraft, setProfileDraft] = useState<{ title: string; request: AiRun } | null>(null);
  const [titlesOpen, setTitlesOpen] = useState(false);
  const [tagsOpen, setTagsOpen] = useState(false);
  const [titlesBusy, setTitlesBusy] = useState(false);
  const [tagsBusy, setTagsBusy] = useState(false);
  const [titlesFailed, setTitlesFailed] = useState(false);
  const [tagsFailed, setTagsFailed] = useState(false);
  // The suggestions of the last run; null before one ran (then no "none" line shows).
  const [titleIdeas, setTitleIdeas] = useState<string[] | null>(null);
  const [tagIdeas, setTagIdeas] = useState<string[] | null>(null);
  // The prompt windows' requests: stable objects, so each preview is fetched once per opening.
  const titlesRequest = useMemo<AiRun>(
    () => ({ task: "listingTitles", publicationId: data.id }),
    [data.id],
  );
  const tagsRequest = useMemo<AiRun>(
    () => ({ task: "listingTags", publicationId: data.id }),
    [data.id],
  );

  // The checks' facts of the project: its files and models, and its good prints.
  const prints = usePrintsOfProject(project?.id ?? "");
  const facts: PublishFacts = {
    files: project?.meta.files ?? [],
    models: (project?.meta.models ?? []).map((m) => ({
      file: m.file,
      designTitle: m.designTitle,
    })),
    successfulPrints: (prints.data?.items ?? []).filter(
      (p) => p.outcome === "success" && !p.archivedAt,
    ).length,
  };

  // A tick of a confirm line or a banned word made fine; saved with the page's save bar.
  const toggle = (id: string) =>
    set({
      confirmations: values.confirmations.includes(id)
        ? values.confirmations.filter((x) => x !== id)
        : [...values.confirmations, id],
    });

  const titleMax = textMax(platform, "title");
  const tagMax = itemMax(platform, "tags");

  // The used characters of the platform's limit; over it, the text still saves and says so.
  const lengthNote = (used: number, max: number | undefined) =>
    max == null ? undefined : used > max ? (
      <span className="text-bad">{t("publishing:form.tooLong", { max })}</span>
    ) : (
      t("publishing:form.length", { used, max })
    );

  const addTag = () => {
    const tag = tagField.trim();
    if (!tag || values.tags.includes(tag)) return;
    set({ tags: [...values.tags, tag] });
    setTagField("");
  };

  // The project's description and its facts, into the listing's description (and an empty title).
  const fill = () => {
    if (!project) return;
    const text = [project.description?.trim(), ...factLines(project, t)]
      .filter(Boolean)
      .join("\n\n");
    if (!text) return;
    set({ description: text, ...(values.title.trim() ? {} : { title: project.name }) });
    setAskingFill(false);
  };

  // What **Send** in a prompt window does: close it and run the task with exactly that prompt, on
  // the connection it showed. The suggestions over the platform's limit are left out (the model
  // miscounts): titles over the title's max, tags over one tag's max.
  const runTitles = ({ prompt, connection }: AiPromptSend) => {
    setTitlesOpen(false);
    setTitlesBusy(true);
    setTitlesFailed(false);
    let got = "";
    runAi({ ...titlesRequest, prompt, connectionId: connection.id }, (chunk) => {
      got += chunk;
    })
      .then(() => {
        const now = values.title.trim().toLowerCase();
        // A platform without a title limit cuts nothing (aiLines' 40 is a tag's length).
        setTitleIdeas(
          aiLines(got, titleMax ?? Number.POSITIVE_INFINITY).filter((s) => s.toLowerCase() !== now),
        );
      })
      .catch(() => setTitlesFailed(true))
      .finally(() => setTitlesBusy(false));
  };

  const runTags = ({ prompt, connection }: AiPromptSend) => {
    setTagsOpen(false);
    setTagsBusy(true);
    setTagsFailed(false);
    let got = "";
    runAi({ ...tagsRequest, prompt, connectionId: connection.id }, (chunk) => {
      got += chunk;
    })
      .then(() => {
        const picked = new Set(values.tags.map((x) => x.toLowerCase()));
        setTagIdeas(aiLines(got, tagMax).filter((s) => !picked.has(s.toLowerCase())));
      })
      .catch(() => setTagsFailed(true))
      .finally(() => setTagsBusy(false));
  };

  const addSuggestedTag = (s: string) => {
    if (!values.tags.some((x) => x.toLowerCase() === s.toLowerCase()))
      set({ tags: [...values.tags, s] });
    dropTag(s);
  };
  const dropTitle = (s: string) => setTitleIdeas((xs) => xs?.filter((x) => x !== s) ?? null);
  const dropTag = (s: string) => setTagIdeas((xs) => xs?.filter((x) => x !== s) ?? null);

  // The description's menu (Step 4b's look): write from the listing's facts, and the text tasks
  // when there is text to work on.
  const descTasks: AiTaskItem[] = [
    { task: "listingDescription", label: t("ai:tasks.listingDescription") },
    ...(values.description?.trim()
      ? ([
          { task: "improve", label: t("ai:tasks.improve") },
          { task: "shorten", label: t("ai:tasks.shorten") },
          { task: "translate", label: t("ai:tasks.translate") },
        ] as AiTaskItem[])
      : []),
  ];
  const askDesc = (task: AiTask, language?: string) =>
    setDescDraft({
      title: descTasks.find((x) => x.task === task)?.label ?? task,
      request:
        task === "listingDescription"
          ? { task, publicationId: data.id }
          : {
              task,
              text: values.description ?? "",
              ...(language ? { language: language as AiLanguage } : {}),
            },
    });

  const askProfile = (task: AiTask) =>
    setProfileDraft({
      title: t("ai:tasks.profileText"),
      request: { task, publicationId: data.id },
    });

  const modelFiles = (project?.meta.files ?? []).filter(
    (f) => f.kind === "model" && (!platform || platform.fileTypes.includes(ext(f.path))),
  );
  // The profile's file: the listing's own 3MFs, or every 3MF of the project when none is checked.
  const checked3mfs = values.files.filter((f) => ext(f) === "3mf");
  const profileOptions = (
    checked3mfs.length ? checked3mfs : modelFiles.map((f) => f.path).filter((f) => ext(f) === "3mf")
  ).map((f) => ({ value: f, label: f }));
  const model = project?.meta.models.find((m) => m.file === values.profileFile);

  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    patch
      .mutateAsync({
        uploadType: values.uploadType,
        sourceLink: values.sourceLink,
        title: values.title,
        description: values.description,
        tags: values.tags,
        category: values.category,
        licence: values.licence,
        visibility: values.visibility,
        files: values.files,
        images: values.images,
        withProfile: values.withProfile,
        profileFile: values.profileFile,
        profileTitle: values.profileTitle,
        profileDescription: values.profileDescription,
        options: values.options,
        confirmations: values.confirmations,
      })
      .then(() => draft.reset())
      .catch(() => {}); // the error shows via patch.error
  };

  return (
    <>
      <PageHeader
        title={values.title.trim() || project?.name || t("publishing:form.untitled")}
        badge={<Badge tone={STATUS_TONES[data.status]}>{t(STATUS_LABELS[data.status])}</Badge>}
        description={<ProjectRef id={data.projectId} />}
        backTo={{ to: "/publishing" }}
      />
      <div className="grid grid-cols-1 gap-4">
        <form onSubmit={onSubmit} className="grid min-w-0 grid-cols-1 gap-4">
          <Section title={t("publishing:form.listing")}>
            <div className={formGrid}>
              {/* The ids are the checklist's jump targets: a line links to its field. */}
              <div id="field-title">
                <FormField
                  label={t("publishing:form.title")}
                  note={lengthNote(values.title.length, titleMax)}
                >
                  {(p) => (
                    <input
                      {...p}
                      className={inputClass}
                      value={values.title}
                      disabled={readOnly}
                      onChange={(e) => set({ title: e.target.value })}
                    />
                  )}
                </FormField>
                {ai && (
                  <div className="mt-2 grid gap-1.5">
                    <Button
                      className="justify-self-start"
                      busy={titlesBusy}
                      onClick={() => setTitlesOpen(true)}
                    >
                      {/* While busy the button shows its spinner where the icon goes. */}
                      {!titlesBusy && <Sparkles className="size-4" aria-hidden />}
                      {t("ai:buttons.titles")}
                    </Button>
                    <AiPromptDialog
                      open={titlesOpen}
                      title={t("ai:tasks.listingTitles")}
                      request={titlesRequest}
                      onSend={runTitles}
                      onClose={() => setTitlesOpen(false)}
                    />
                    {titlesFailed && (
                      <p role="alert" className="text-bad">
                        {t("ai:failed")}
                      </p>
                    )}
                    {!titlesBusy &&
                      !titlesFailed &&
                      titleIdeas &&
                      (titleIdeas.length ? (
                        <ul className="grid gap-1.5">
                          {titleIdeas.map((s) => (
                            <li key={s} className="flex items-center gap-2">
                              <span className="inline-flex items-center rounded-full border border-border bg-surface px-3 py-0.5 text-xs wrap-anywhere">
                                {s}
                              </span>
                              <IconButton
                                label={t("ai:titles.use", { name: s })}
                                onClick={() => {
                                  set({ title: s });
                                  dropTitle(s);
                                }}
                              >
                                <Check className="size-4" aria-hidden />
                              </IconButton>
                              <IconButton
                                label={t("ai:tags.dismiss", { name: s })}
                                onClick={() => dropTitle(s)}
                              >
                                <X className="size-4" aria-hidden />
                              </IconButton>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-muted">{t("ai:titles.none")}</p>
                      ))}
                  </div>
                )}
              </div>
              <div id="field-category">
                <FormField label={t("publishing:form.category")}>
                  {(p) =>
                    platform?.categories ? (
                      <Combobox
                        {...p}
                        value={values.category ?? ""}
                        onChange={(v) => set({ category: v })}
                        disabled={readOnly}
                        options={platform.categories.map((c) => ({ value: c, label: c }))}
                      />
                    ) : (
                      <input
                        {...p}
                        className={inputClass}
                        value={values.category ?? ""}
                        disabled={readOnly}
                        onChange={(e) => set({ category: e.target.value })}
                      />
                    )
                  }
                </FormField>
              </div>
              <div id="field-licence">
                <FormField label={t("publishing:form.licence")}>
                  {(p) => (
                    <Combobox
                      {...p}
                      value={values.licence ?? ""}
                      onChange={(v) => set({ licence: v || null })}
                      disabled={readOnly}
                      options={[
                        { value: "", label: t("publishing:form.none") },
                        ...(platform?.licences ?? [])
                          .filter((l) => !l.onlyWith || values.options.includes(l.onlyWith))
                          .map((l) => ({ value: l.id, label: l.name })),
                      ]}
                    />
                  )}
                </FormField>
              </div>
              <div id="field-visibility">
                <FormField label={t("publishing:form.visibility")}>
                  {(p) =>
                    platform ? (
                      <Combobox
                        {...p}
                        value={values.visibility ?? ""}
                        onChange={(v) => set({ visibility: v || null })}
                        disabled={readOnly}
                        options={[
                          { value: "", label: t("publishing:form.none") },
                          ...platform.visibilities.map((v) => ({ value: v, label: v })),
                        ]}
                      />
                    ) : (
                      <input
                        {...p}
                        className={inputClass}
                        value={values.visibility ?? ""}
                        disabled={readOnly}
                        onChange={(e) => set({ visibility: e.target.value })}
                      />
                    )
                  }
                </FormField>
              </div>
              <FormField label={t("publishing:form.source")}>
                {(p) => (
                  <Combobox
                    {...p}
                    value={values.uploadType}
                    onChange={(v) => set({ uploadType: v as UploadType })}
                    disabled={readOnly}
                    options={[
                      { value: "original", label: t("publishing:form.original") },
                      { value: "remix", label: t("publishing:form.remix") },
                    ]}
                  />
                )}
              </FormField>
              {values.uploadType === "remix" && (
                <div id="field-sourceLink">
                  <FormField label={t("publishing:form.sourceLink")}>
                    {(p) => (
                      <input
                        {...p}
                        className={inputClass}
                        type="url"
                        value={values.sourceLink ?? ""}
                        disabled={readOnly}
                        onChange={(e) => set({ sourceLink: e.target.value })}
                      />
                    )}
                  </FormField>
                </div>
              )}
            </div>
            <div id="field-description" className="grid gap-2">
              <MarkdownEditor
                value={values.description ?? ""}
                onChange={(v) => set({ description: v })}
                label={t("publishing:form.description")}
                disabled={readOnly}
              />
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  disabled={readOnly || !project}
                  onClick={() => (values.description?.trim() ? setAskingFill(true) : fill())}
                >
                  {t("publishing:form.fill")}
                </Button>
                {!readOnly && (
                  <AiMenu label={t("ai:buttons.description")} tasks={descTasks} onPick={askDesc} />
                )}
              </div>
            </div>
            <fieldset id="field-tags" className="grid gap-2">
              <legend className="mb-1.5 font-medium">{t("publishing:form.tags")}</legend>
              {values.tags.length > 0 && (
                <ul className="flex flex-wrap gap-1.5">
                  {values.tags.map((tag) => (
                    <li
                      key={tag}
                      // A long tag breaks inside the pill, so the row never pushes the page wider.
                      className="inline-flex max-w-full items-center gap-1 wrap-anywhere rounded-full border border-border bg-surface px-3 py-0.5 text-xs"
                    >
                      <span>{tag}</span>
                      {!readOnly && (
                        <IconButton
                          className="shrink-0"
                          label={t("publishing:form.tagsRemove", { tag })}
                          onClick={() => set({ tags: values.tags.filter((x) => x !== tag) })}
                        >
                          <X className="size-3" aria-hidden />
                        </IconButton>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              {ai && (
                <>
                  <Button
                    className="justify-self-start"
                    busy={tagsBusy}
                    onClick={() => setTagsOpen(true)}
                  >
                    {/* While busy the button shows its spinner where the icon goes. */}
                    {!tagsBusy && <Sparkles className="size-4" aria-hidden />}
                    {t("ai:buttons.tags")}
                  </Button>
                  <AiPromptDialog
                    open={tagsOpen}
                    title={t("ai:tasks.listingTags")}
                    request={tagsRequest}
                    onSend={runTags}
                    onClose={() => setTagsOpen(false)}
                  />
                  {tagsFailed && (
                    <p role="alert" className="text-bad">
                      {t("ai:failed")}
                    </p>
                  )}
                  {!tagsBusy &&
                    !tagsFailed &&
                    tagIdeas &&
                    (tagIdeas.length ? (
                      <div className="grid gap-1.5">
                        <p className="font-medium">{t("ai:tags.title")}</p>
                        <ul className="flex flex-wrap gap-1.5">
                          {tagIdeas.map((s) => (
                            <li key={s} className="inline-flex items-center gap-1">
                              <span className="inline-flex items-center rounded-full border border-border bg-surface px-3 py-0.5 text-xs wrap-anywhere">
                                {s}
                              </span>
                              <IconButton
                                label={t("ai:tags.add", { name: s })}
                                onClick={() => addSuggestedTag(s)}
                              >
                                <Plus className="size-4" aria-hidden />
                              </IconButton>
                              <IconButton
                                label={t("ai:tags.dismiss", { name: s })}
                                onClick={() => dropTag(s)}
                              >
                                <X className="size-4" aria-hidden />
                              </IconButton>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : (
                      <p className="text-muted">{t("ai:tags.none")}</p>
                    ))}
                </>
              )}
              <div className="flex max-w-md gap-2">
                <input
                  className={inputClass}
                  value={tagField}
                  disabled={readOnly}
                  aria-label={t("publishing:form.tags")}
                  onChange={(e) => setTagField(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key !== "Enter") return;
                    e.preventDefault();
                    addTag();
                  }}
                />
                <Button
                  className="shrink-0"
                  onClick={addTag}
                  disabled={readOnly || !tagField.trim()}
                >
                  <Plus className="size-4" aria-hidden />
                  {t("publishing:form.tagsAdd")}
                </Button>
              </div>
              {lengthNote(tagField.length, tagMax)}
            </fieldset>
            <fieldset id="field-files" className="grid gap-2">
              <legend className="mb-1.5 font-medium">{t("publishing:form.files")}</legend>
              {modelFiles.length ? (
                // Only the files not added yet: the added ones are the rows under the picker.
                readOnly ? null : (
                  <FilePicker
                    files={modelFiles
                      .filter((f) => !values.files.includes(f.path))
                      .map((f) => ({ path: f.path, label: f.path }))}
                    onAdd={(path) => set({ files: [...values.files, path] })}
                  />
                )
              ) : (
                <p className="text-muted">{t("publishing:form.noFiles")}</p>
              )}
              {values.files.length ? (
                <ul className="grid gap-1.5">
                  {values.files.map((f) => (
                    <li
                      key={f}
                      className="flex items-center justify-between gap-2 rounded-lg border border-border px-3 py-1.5"
                    >
                      <span className="min-w-0 wrap-anywhere">{f}</span>
                      {!readOnly && (
                        <IconButton
                          label={t("publishing:form.filesRemove", { file: f })}
                          onClick={() => set({ files: values.files.filter((x) => x !== f) })}
                        >
                          <Trash2 className="size-4 text-bad" aria-hidden />
                        </IconButton>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-muted">{t("publishing:form.filesNone")}</p>
              )}
            </fieldset>
            {platform && platform.options.length > 0 && (
              <div className="flex flex-wrap gap-x-6 gap-y-2">
                {platform.options.map((o) => {
                  const label = OPTION_LABELS[o.id];
                  return (
                    <Switch
                      key={o.id}
                      label={label ? t(label) : o.id}
                      checked={values.options.includes(o.id)}
                      disabled={readOnly}
                      onChange={(e) =>
                        set({
                          options: e.target.checked
                            ? [...values.options, o.id]
                            : values.options.filter((x) => x !== o.id),
                        })
                      }
                    />
                  );
                })}
              </div>
            )}
          </Section>
          {platform && (
            <Checklist
              platform={platform}
              values={values}
              facts={facts}
              readOnly={readOnly}
              onToggle={toggle}
            />
          )}
          <Section title={t("publishing:form.profile")}>
            <Switch
              label={t("publishing:form.withProfile")}
              checked={values.withProfile}
              disabled={readOnly}
              onChange={(e) => set({ withProfile: e.target.checked })}
            />
            {values.withProfile && (
              <div className="grid gap-4">
                <div id="field-profileFile">
                  <FormField label={t("publishing:form.profileFile")}>
                    {(p) => (
                      <Combobox
                        {...p}
                        value={values.profileFile ?? ""}
                        onChange={(v) => set({ profileFile: v || null })}
                        disabled={readOnly}
                        options={[
                          { value: "", label: t("publishing:form.none") },
                          ...profileOptions,
                        ]}
                      />
                    )}
                  </FormField>
                </div>
                {model && (
                  <div className="grid gap-1 text-sm text-muted">
                    {modelLines(model, t).map((line) => (
                      <p key={line}>{line}</p>
                    ))}
                  </div>
                )}
                <div id="field-profileTitle">
                  <FormField label={t("publishing:form.profileTitle")}>
                    {(p) => (
                      <input
                        {...p}
                        className={inputClass}
                        value={values.profileTitle ?? ""}
                        disabled={readOnly}
                        onChange={(e) => set({ profileTitle: e.target.value })}
                      />
                    )}
                  </FormField>
                </div>
                <MarkdownEditor
                  value={values.profileDescription ?? ""}
                  onChange={(v) => set({ profileDescription: v })}
                  label={t("publishing:form.profileDescription")}
                  disabled={readOnly}
                />
                {!readOnly && (
                  <AiMenu
                    label={t("ai:buttons.profile")}
                    tasks={[{ task: "profileText", label: t("ai:tasks.profileText") }]}
                    onPick={askProfile}
                  />
                )}
              </div>
            )}
          </Section>
          {project && (
            <Section title={t("publishing:images.title")}>
              <ListingImages
                project={project}
                images={values.images}
                onChange={(images) => set({ images })}
                platform={platform}
                withProfile={values.withProfile}
                readOnly={readOnly}
                photoCheck={ai ? { publicationId: data.id, connections } : undefined}
              />
            </Section>
          )}
          {patch.isError && (
            <p role="alert" className="text-bad">
              {t("publishing:form.saveError")}
            </p>
          )}
          {!readOnly && (
            <SaveBar
              dirty={draft.dirty}
              busy={patch.isPending}
              saveLabel={t("common:actions.save")}
              onCancel={back}
            />
          )}
        </form>
        <PublishSteps data={data} dirty={draft.dirty} />
      </div>
      <ConfirmDialog
        open={askingFill}
        title={t("publishing:form.fillReplace")}
        description={t("publishing:form.fillReplaceBody")}
        onConfirm={fill}
        onCancel={() => setAskingFill(false)}
      />
      <AiDraftDialog
        open={!!descDraft}
        title={descDraft?.title ?? ""}
        request={descDraft?.request ?? null}
        onClose={() => setDescDraft(null)}
        onApply={(text, mode) => {
          // Only the form's text changes; the page's Save bar saves it, as if typed.
          set({
            description:
              mode === "replace"
                ? text
                : values.description
                  ? `${values.description}\n\n${text}`
                  : text,
          });
          setDescDraft(null);
        }}
      />
      <AiDraftDialog
        open={!!profileDraft}
        title={profileDraft?.title ?? ""}
        request={profileDraft?.request ?? null}
        onClose={() => setProfileDraft(null)}
        onApply={(text, mode) => {
          if (mode === "replace") {
            // The answer's first line is the profile's title; the rest is its note.
            const [first = "", ...rest] = text.split("\n");
            set({
              // A model may still mark it as a heading or bold it: those marks go.
              profileTitle: first
                .trim()
                .replace(/^#+\s*/, "")
                .replace(/^\*\*(.*)\*\*$/, "$1")
                .trim(),
              profileDescription: rest.join("\n").trim() || null,
            });
          } else {
            set({
              profileDescription: values.profileDescription
                ? `${values.profileDescription}\n\n${text}`
                : text,
            });
          }
          setProfileDraft(null);
        }}
      />
    </>
  );
}
