import { describe, expect, it } from "vitest";
import { checkFile } from "./design-check.mjs";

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
