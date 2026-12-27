import { describe, expect, it } from "vitest";
import { checkFile, undocumentedComponents } from "./design-check.mjs";

const rulesOf = (path, text) => checkFile(path, text).map((f) => f.rule);

describe("checkFile", () => {
  it("passes a line that follows the rules", () => {
    expect(
      rulesOf(
        "apps/web/src/pages/clients/ClientsPage.tsx",
        '  <div className="bg-surface text-muted">hi</div>',
      ),
    ).toEqual([]);
  });

  it("flags every rule on its failing line and passes its passing one", () => {
    expect(
      rulesOf("apps/web/src/pages/x.tsx", '  <div className="bg-red-500 text-white">').sort(),
    ).toEqual(["palette"]);
    expect(rulesOf("apps/web/src/pages/x.tsx", '  <select className="x" />')).toEqual(["select"]);
    expect(rulesOf("apps/web/src/pages/x.tsx", "  <button onClick={save}>").sort()).toEqual([
      "button",
    ]);
    expect(rulesOf("apps/web/src/pages/x.tsx", '  <textarea className="x" />')).toEqual([
      "textarea",
    ]);
    expect(rulesOf("apps/web/src/components/Textarea.tsx", '  <textarea className="x" />')).toEqual(
      [],
    );
    expect(rulesOf("apps/web/src/pages/x.tsx", '  <div className="bg-[#ff0000]" />')).toEqual([
      "raw-color",
    ]);
    expect(rulesOf("apps/web/src/pages/x.tsx", '  <div style={{ background: "#fff" }} />')).toEqual(
      ["raw-color"],
    );
    expect(
      rulesOf("apps/web/src/components/AddDialog.tsx", '  <div className="w-[min(92vw,40rem)]" />'),
    ).toEqual(["dialog-width"]);
    expect(
      rulesOf("apps/web/src/pages/x.tsx", '  <div className="rounded-sm shadow-md text-[12px]" />'),
    ).toEqual(["retired"]);
    expect(rulesOf("apps/web/src/pages/x.tsx", '  <div className="[var(--accent)]" />')).toEqual([
      "var-class",
    ]);
    expect(
      rulesOf("apps/web/src/pages/x.tsx", '  <input type="text" className="w-full" />'),
    ).toEqual(["input-style"]);
    expect(
      rulesOf(
        "apps/web/src/pages/x.tsx",
        '  <input\n    type="text"\n    className="w-full"\n  />',
      ),
    ).toEqual(["input-style"]);
    expect(
      rulesOf("apps/web/src/pages/x.tsx", '  <input type="text" className={inputClass} />'),
    ).toEqual([]);
    expect(
      rulesOf("apps/web/src/pages/x.tsx", '  <input type="checkbox" className={inputClass} />'),
    ).toEqual([]);
  });

  it("flags <button> only in pages/ and shell/", () => {
    expect(rulesOf("apps/web/src/pages/x.tsx", "  <button>")).toEqual(["button"]);
    expect(rulesOf("apps/web/src/shell/Sidebar.tsx", "  <button>")).toEqual(["button"]);
    expect(rulesOf("apps/web/src/components/x.tsx", "  <button>")).toEqual([]);
  });

  it("keeps colours as data when they are not on a style line", () => {
    expect(rulesOf("apps/web/src/pages/x.tsx", '  const color = "#ff0000";')).toEqual([]);
  });

  it("exempts a line with design-ok: and the line above it", () => {
    const failing = '  <div className="bg-red-500">';
    expect(rulesOf("apps/web/src/pages/x.tsx", `${failing} {/* design-ok: exception */}`)).toEqual(
      [],
    );
    expect(rulesOf("apps/web/src/pages/x.tsx", `// design-ok: exception\n${failing}`)).toEqual([]);
  });

  it("lets rounded-md, rounded-t-lg, shadow-lg and bg-black/60 through", () => {
    expect(
      rulesOf(
        "apps/web/src/pages/x.tsx",
        '  <div className="rounded-md rounded-t-lg shadow-lg bg-black/60" />',
      ),
    ).toEqual([]);
  });
});

describe("menu-trigger", () => {
  const line = '  <Menu label="x" triggerClass="h-8 px-2">';

  it("fails triggerClass in a page and in a component", () => {
    expect(rulesOf("apps/web/src/pages/x.tsx", line)).toEqual(["menu-trigger"]);
    expect(rulesOf("apps/web/src/components/Other.tsx", line)).toEqual(["menu-trigger"]);
  });

  it("passes in Menu.tsx and with design-ok", () => {
    expect(rulesOf("apps/web/src/components/Menu.tsx", line)).toEqual([]);
    expect(
      rulesOf(
        "apps/web/src/pages/x.tsx",
        `// design-ok: a nav row
${line}`,
      ),
    ).toEqual([]);
    expect(rulesOf("apps/web/src/pages/x.tsx", `${line} // design-ok: a nav row`)).toEqual([]);
  });
});

describe("row-delete", () => {
  const column = `          {
            id: "actions",
            rowActions: "corner",
            cell: (x) => (
              <>
                <Button variant="ghost" onClick={del}>
                  {t("x:remove.action")}
                </Button>
              </>
            ),
          },`;

  it("fails a text Button with a remove or delete key in a rowActions column", () => {
    expect(rulesOf("apps/web/src/pages/x.tsx", column)).toEqual(["row-delete"]);
    expect(rulesOf("apps/web/src/pages/x.tsx", '  rowActions: "row", {t("x:delete")},')).toEqual([
      "row-delete",
    ]);
    // A label on the line above doesn't make the text child below it an icon button.
    expect(
      rulesOf(
        "apps/web/src/pages/x.tsx",
        column.replace(
          '<Button variant="ghost" onClick={del}>',
          '<Button aria-label={t("x:other")} onClick={del}>',
        ),
      ),
    ).toEqual(["row-delete"]);
  });

  it("passes an icon button's title on its own line", () => {
    const titled = column.replace(
      '{t("x:remove.action")}',
      'title={t("x:remove.action")}\n                  <Trash2 className="size-4 text-bad" />',
    );
    expect(rulesOf("apps/web/src/pages/x.tsx", titled)).toEqual([]);
  });

  it("passes an IconButton with label, the key outside a column, and design-ok", () => {
    const icon = `          {
            id: "actions",
            rowActions: "corner",
            cell: (x) => (
              <IconButton label={t("x:deleteNamed", { name: x.name })} onClick={del}>
                <Trash2 className="size-4 text-bad" aria-hidden />
              </IconButton>
            ),
          },`;
    expect(rulesOf("apps/web/src/pages/x.tsx", icon)).toEqual([]);
    expect(rulesOf("apps/web/src/pages/x.tsx", '  confirmLabel={t("x:actions.delete")}\n')).toEqual(
      [],
    );
    expect(
      rulesOf(
        "apps/web/src/pages/x.tsx",
        column.replace(
          '{t("x:remove.action")}',
          `{/* design-ok: ends a snooze */}\n{t("x:remove.action")}`,
        ),
      ),
    ).toEqual([]);
  });
});

describe("trash-color", () => {
  it("fails a Trash2 without text-bad and passes one with it, also through cx", () => {
    expect(
      rulesOf("apps/web/src/pages/x.tsx", '  <Trash2 className="size-4" aria-hidden />'),
    ).toEqual(["trash-color"]);
    expect(
      rulesOf("apps/web/src/pages/x.tsx", '  <Trash2 className="size-4 text-bad" aria-hidden />'),
    ).toEqual([]);
    expect(
      rulesOf("apps/web/src/pages/x.tsx", '  <Trash2 className={cx(icon, "text-bad")} />'),
    ).toEqual([]);
  });
});

describe("card-margin", () => {
  const page = "apps/web/src/pages/x.tsx";

  it("fails a card that brings an outer margin, on one line, several or a template literal", () => {
    expect(rulesOf(page, '  <Collapsible className="mt-6">')).toEqual(["card-margin"]);
    expect(rulesOf(page, '  <Collapsible\n    className="mt-6"\n  >')).toEqual(["card-margin"]);
    expect(rulesOf(page, "  <Section className={`mt-6 ${extra}`}>")).toEqual(["card-margin"]);
    expect(rulesOf(page, '  <Section className="mb-6">')).toEqual(["card-margin"]);
    expect(rulesOf(page, '  <section className="mt-6">')).toEqual(["card-margin"]);
  });

  it("passes mt-0, scroll-mt-4, a border-t section and another tag's margin", () => {
    expect(rulesOf(page, '  <Collapsible className="mt-0">')).toEqual([]);
    expect(rulesOf(page, '  <Collapsible className="scroll-mt-4">')).toEqual([]);
    expect(rulesOf(page, '  <section className="border-t pt-4">')).toEqual([]);
    expect(
      rulesOf(page, '  <Collapsible>\n    <div className="mt-2" />\n  </Collapsible>'),
    ).toEqual([]);
    // Another component whose name starts the same is not a card.
    expect(rulesOf(page, '  <SectionRow className="mt-6">')).toEqual([]);
    // A section's bottom margin is not one; only its top margin is.
    expect(rulesOf(page, '  <section className="mb-6">')).toEqual([]);
  });

  it("exempts a design-ok line", () => {
    expect(
      rulesOf(page, `// design-ok: a part under a line\n  <section className="mt-6">`),
    ).toEqual([]);
  });
});

describe("undocumentedComponents", () => {
  const dir = "apps/web/src/components/";

  it("fails a component no design doc names, and passes one that is named", () => {
    const files = [`${dir}Menu.tsx`, `${dir}Swatch.tsx`];
    expect(undocumentedComponents(files, "## Menu Source: Menu.tsx")).toEqual(["Swatch"]);
    expect(undocumentedComponents(files, "## Menu ## Swatch")).toEqual([]);
  });

  it("does not count a name inside a longer word", () => {
    expect(undocumentedComponents([`${dir}Menu.tsx`], "the AiMenu and MenuItems")).toEqual([
      "Menu",
    ]);
    expect(undocumentedComponents([`${dir}Menu.tsx`], "a `Menu` with text")).toEqual([]);
  });

  it("leaves tests and files outside the components folder out", () => {
    const files = [`${dir}Menu.test.tsx`, `${dir}richText/Toolbar.tsx`, "apps/web/src/pages/X.tsx"];
    expect(undocumentedComponents(files, "")).toEqual([]);
  });
});
