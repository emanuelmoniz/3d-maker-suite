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
