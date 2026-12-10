import { SAFE_LINK, VARIABLE_FIRST } from "@3d-maker-suite/core";
import { Extension, type Extensions } from "@tiptap/core";
import { Table, TableRow } from "@tiptap/extension-table";
import TextAlign from "@tiptap/extension-text-align";
import { Color, FontSize, TextStyle } from "@tiptap/extension-text-style";
import { Fragment, Slice } from "@tiptap/pm/model";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import StarterKit from "@tiptap/starter-kit";
import { CompanyLogo, type CompanyLogoOptions } from "./CompanyLogo.ts";
import { StyledTableCell, StyledTableHeader } from "./cells.ts";
import { cleanFragment, type JsonNode } from "./clean.ts";
import { Variable, type VariableOptions } from "./Variable.ts";

/**
 * The editor's extensions (6.5.0 Step 7): exactly the nodes and marks core's rich-text schema
 * keeps, so the editor can't write what the renderers don't draw. One set for the component and
 * its tests.
 */

export interface RichTextFeatures {
  headings: boolean;
  tables: boolean;
  images: boolean;
}

export const ALL_FEATURES: RichTextFeatures = { headings: true, tables: true, images: true };

export interface RichTextExtensionOptions {
  variables: Partial<VariableOptions>;
  logo?: Partial<CompanyLogoOptions>;
  features?: RichTextFeatures;
}

/** A link the documents keep: http(s), mailto, tel, or one a variable starts. */
export const isAllowedHref = (href: string) =>
  SAFE_LINK.test(href.trim()) || VARIABLE_FIRST.test(href.trim());

/** Pasted content cleaned to what the schema keeps before it lands (`clean.ts`). */
const PasteFilter = Extension.create({
  name: "pasteFilter",
  addProseMirrorPlugins() {
    const schema = this.editor.schema;
    return [
      new Plugin({
        key: new PluginKey("pasteFilter"),
        props: {
          transformPasted(slice) {
            const json = slice.content.toJSON() as JsonNode[] | null;
            if (!json) return slice;
            try {
              const content = Fragment.fromJSON(schema, cleanFragment(json));
              return new Slice(content, slice.openStart, slice.openEnd);
            } catch {
              // Cleaning changed its shape so it no longer fits where it was open: its text only.
              const text = slice.content.textBetween(0, slice.content.size, "\n");
              return new Slice(Fragment.from(text ? schema.text(text) : []), 0, 0);
            }
          },
        },
      }),
    ];
  },
});

export function richTextExtensions(options: RichTextExtensionOptions): Extensions {
  const features = options.features ?? ALL_FEATURES;
  return [
    StarterKit.configure({
      blockquote: false,
      code: false,
      codeBlock: false,
      horizontalRule: false,
      heading: features.headings ? { levels: [1, 2, 3] } : false,
      link: {
        openOnClick: false,
        autolink: true,
        defaultProtocol: "https",
        isAllowedUri: (url) => isAllowedHref(url),
        shouldAutoLink: (url) => SAFE_LINK.test(url),
      },
    }),
    TextStyle,
    Color,
    FontSize,
    TextAlign.configure({
      types: ["heading", "paragraph"],
      alignments: ["left", "center", "right"],
      defaultAlignment: null,
    }),
    ...(features.tables
      ? [
          Table.configure({ resizable: true, allowTableNodeSelection: false }),
          TableRow,
          StyledTableHeader,
          StyledTableCell,
        ]
      : []),
    ...(features.images ? [CompanyLogo.configure(options.logo ?? {})] : []),
    Variable.configure(options.variables),
    PasteFilter,
  ];
}
