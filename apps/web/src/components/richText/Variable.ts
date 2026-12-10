import { type Editor, InputRule, mergeAttributes, Node, PasteRule } from "@tiptap/core";
import { PluginKey } from "@tiptap/pm/state";
import Suggestion, { exitSuggestion } from "@tiptap/suggestion";

/**
 * A variable as a chip (6.5.0 Step 7): an inline node `variable` (`name`, `fallback`), the one
 * core's rich-text schema keeps. Inserted from the toolbar's menu, by typing `{{` (a list of the
 * type's variables), or by typing or pasting `{{name}}` whole.
 */

/** What the `{{` list shows: a variable, its words and its group. */
export interface VariableItem {
  name: string;
  label: string;
  group: string;
}

/** The `{{` list's state, read by the editor component (`useSyncExternalStore`). */
export interface SuggestionState {
  open: boolean;
  items: VariableItem[];
  index: number;
  /** Where the plugin keeps the list on screen: the component renders into it. */
  element: HTMLElement | null;
  pick: ((item: VariableItem) => void) | null;
}

const CLOSED: SuggestionState = { open: false, items: [], index: 0, element: null, pick: null };

/** One per editor: the suggestion plugin writes, the component reads. */
export function createSuggestionStore() {
  let state = CLOSED;
  const listeners = new Set<() => void>();
  const set = (next: Partial<SuggestionState>) => {
    state = { ...state, ...next };
    for (const l of listeners) l();
  };
  return {
    get: () => state,
    subscribe: (l: () => void) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    set,
    close: () => set(CLOSED),
  };
}
export type SuggestionStore = ReturnType<typeof createSuggestionStore>;

export interface VariableOptions {
  /** The variables the document's type offers; others show as unknown. */
  items: () => readonly VariableItem[];
  /** The chip's text for a name not in `items`. */
  unknownLabel: (name: string) => string;
  store: SuggestionStore | null;
  /** Each chip's redraw, for when the words change (the language, the type). */
  views: Set<() => void> | null;
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    variable: {
      /** Puts a variable chip at the cursor. */
      insertVariable: (name: string) => ReturnType;
    };
  }
}

/** A name as `{{name}}` writes it (core's `VARIABLE_NAME`), with spaces allowed in the braces. */
const NAME = "([a-z][a-zA-Z0-9]*(?:\\.[a-zA-Z0-9]+)+)";

export const variablePluginKey = new PluginKey("variableSuggestion");

/** The `{{` list's items for `query`: names and words that hold it, in the type's order. */
export function matchVariables(items: readonly VariableItem[], query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return [...items];
  return items.filter((i) => i.name.toLowerCase().includes(q) || i.label.toLowerCase().includes(q));
}

export const Variable = Node.create<VariableOptions>({
  name: "variable",
  group: "inline",
  inline: true,
  atom: true,
  selectable: true,
  marks: "_",

  addOptions() {
    return { items: () => [], unknownLabel: (name) => name, store: null, views: null };
  },

  addAttributes() {
    return {
      name: {
        default: null,
        parseHTML: (el) => el.getAttribute("data-variable"),
        renderHTML: (a) => ({ "data-variable": a.name }),
      },
      fallback: {
        default: null,
        parseHTML: (el) => el.getAttribute("data-fallback"),
        renderHTML: (a) => (a.fallback ? { "data-fallback": a.fallback } : {}),
      },
    };
  },

  parseHTML() {
    return [{ tag: "span[data-variable]" }];
  },

  renderHTML({ node, HTMLAttributes }) {
    return ["span", mergeAttributes(HTMLAttributes), `{{${node.attrs.name}}}`];
  },

  renderText({ node }) {
    return `{{${node.attrs.name}}}`;
  },

  addNodeView() {
    return ({ node }) => {
      const dom = document.createElement("span");
      const draw = (name: string, fallback: string | null) => {
        const item = this.options.items().find((i) => i.name === name);
        dom.className = item ? "rich-variable" : "rich-variable rich-variable-unknown";
        dom.textContent = item ? item.label : this.options.unknownLabel(name);
        dom.title = fallback ? `{{${name}}} · ${fallback}` : `{{${name}}}`;
        dom.dataset.variable = name;
      };
      let current = node;
      const redraw = () => draw(current.attrs.name, current.attrs.fallback);
      redraw();
      this.options.views?.add(redraw);
      return {
        dom,
        update: (next) => {
          if (next.type.name !== "variable") return false;
          current = next;
          redraw();
          return true;
        },
        destroy: () => this.options.views?.delete(redraw),
      };
    };
  },

  addCommands() {
    return {
      insertVariable:
        (name) =>
        ({ commands }) =>
          commands.insertContent({ type: this.name, attrs: { name } }),
    };
  },

  addInputRules() {
    return [
      new InputRule({
        find: new RegExp(`\\{\\{\\s*${NAME}\\s*\\}\\}$`),
        handler: ({ state, range, match }) => {
          state.tr.replaceWith(range.from, range.to, this.type.create({ name: match[1] }));
        },
      }),
    ];
  },

  addPasteRules() {
    return [
      new PasteRule({
        find: new RegExp(`\\{\\{\\s*${NAME}\\s*\\}\\}`, "g"),
        handler: ({ state, range, match }) => {
          state.tr.replaceWith(range.from, range.to, this.type.create({ name: match[1] }));
        },
      }),
    ];
  },

  addProseMirrorPlugins() {
    const store = this.options.store;
    if (!store) return [];
    const options = this.options;
    return [
      Suggestion<VariableItem, VariableItem>({
        editor: this.editor,
        pluginKey: variablePluginKey,
        char: "{{",
        allowedPrefixes: null,
        items: ({ query }) => matchVariables(options.items(), query),
        command: ({ editor, range, props }) => {
          editor
            .chain()
            .focus()
            .insertContentAt(range, { type: "variable", attrs: { name: props.name } })
            .run();
        },
        render: () => {
          let unmount: (() => void) | undefined;
          const show = (p: { items: VariableItem[]; command: (item: VariableItem) => void }) =>
            store.set({ open: true, items: p.items, index: 0, pick: p.command });
          return {
            onStart: (props) => {
              const element = document.createElement("div");
              element.className = "rich-suggestion";
              unmount = props.mount(element);
              store.set({ element });
              show(props);
            },
            onUpdate: show,
            onKeyDown: ({ event, view }) => {
              const s = store.get();
              if (!s.open) return false;
              if (event.key === "Escape") {
                exitSuggestion(view, variablePluginKey);
                return true;
              }
              if (!s.items.length) return false;
              if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                const step = event.key === "ArrowDown" ? 1 : -1;
                store.set({ index: (s.index + step + s.items.length) % s.items.length });
                return true;
              }
              if (event.key === "Enter" || event.key === "Tab") {
                const item = s.items[s.index];
                if (item) s.pick?.(item);
                return true;
              }
              return false;
            },
            onExit: () => {
              unmount?.();
              unmount = undefined;
              store.close();
            },
          };
        },
      }),
    ];
  },
});

/** The variable chip under the selection, when one is selected. */
export function selectedVariable(editor: Editor) {
  const sel = editor.state.selection as {
    node?: { type: { name: string }; attrs: Record<string, unknown> };
  };
  return sel.node?.type.name === "variable"
    ? {
        name: sel.node.attrs.name as string,
        fallback: (sel.node.attrs.fallback as string | null) ?? "",
      }
    : null;
}
