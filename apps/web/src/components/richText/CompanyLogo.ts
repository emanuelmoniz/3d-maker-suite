import { mergeAttributes, Node } from "@tiptap/core";

/**
 * The company logo as a block (core's `image` node, `src: "companyLogo"`): shown as the uploaded
 * logo, or as a labelled box while there is none. Width in mm, null for the logo's own size.
 * Uploaded images come with 6.5.0 Step 10.
 */

export interface CompanyLogoOptions {
  /** The uploaded logo's address, or null. */
  url: () => string | null;
  /** The box's words without a logo, and the image's alternative text. */
  label: () => string;
  /** Each logo's redraw, for when the logo is uploaded or changed. */
  views: Set<() => void> | null;
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    companyLogo: {
      insertCompanyLogo: () => ReturnType;
    };
  }
}

const style = (width: unknown, align: unknown) =>
  [
    typeof width === "number" ? `width: ${width}mm` : "",
    align === "center"
      ? "margin-inline: auto"
      : align === "right"
        ? "margin-inline-start: auto"
        : "",
  ]
    .filter(Boolean)
    .join("; ");

export const CompanyLogo = Node.create<CompanyLogoOptions>({
  name: "image",
  group: "block",
  atom: true,
  selectable: true,
  draggable: false,

  addOptions() {
    return { url: () => null, label: () => "", views: null };
  },

  addAttributes() {
    return {
      src: { default: "companyLogo", parseHTML: () => "companyLogo", renderHTML: () => ({}) },
      width: {
        default: null,
        parseHTML: (el) => {
          const n = Number(el.getAttribute("data-width"));
          return el.getAttribute("data-width") && Number.isFinite(n) ? n : null;
        },
        renderHTML: (a) => (a.width != null ? { "data-width": String(a.width) } : {}),
      },
      align: {
        default: null,
        parseHTML: (el) => el.getAttribute("data-align"),
        renderHTML: (a) => (a.align ? { "data-align": a.align } : {}),
      },
    };
  },

  // Only the editor's own logo: an image from elsewhere isn't one the documents keep.
  parseHTML() {
    return [{ tag: "div[data-company-logo]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes({ "data-company-logo": "" }, HTMLAttributes),
      this.options.label(),
    ];
  },

  addNodeView() {
    return ({ node }) => {
      const dom = document.createElement("div");
      dom.className = "rich-logo";
      dom.setAttribute("data-company-logo", "");
      const draw = (attrs: Record<string, unknown>) => {
        dom.replaceChildren();
        const url = this.options.url();
        const inner = url ? document.createElement("img") : document.createElement("span");
        if (inner instanceof HTMLImageElement && url) {
          inner.src = url;
          inner.alt = this.options.label();
        } else {
          inner.textContent = this.options.label();
          inner.className = "rich-logo-empty";
        }
        inner.setAttribute("style", style(attrs.width, attrs.align));
        dom.append(inner);
      };
      let current = node;
      const redraw = () => draw(current.attrs);
      redraw();
      this.options.views?.add(redraw);
      return {
        dom,
        update: (next) => {
          if (next.type.name !== "image") return false;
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
      insertCompanyLogo:
        () =>
        ({ commands }) =>
          commands.insertContent({ type: this.name, attrs: { src: "companyLogo" } }),
    };
  },
});
