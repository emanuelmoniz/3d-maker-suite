import { UPLOADED_IMAGE } from "@3d-maker-suite/core";
import { mergeAttributes, Node } from "@tiptap/core";

/**
 * An image as a block (core's `image` node): the company logo (`src: "companyLogo"`), shown as the
 * uploaded logo or as a labelled box while there is none, or since 6.5.0 Step 10 an image uploaded
 * for templates (`src: "image:<name>"`). Width in mm, null for the image's own size.
 */

export interface CompanyLogoOptions {
  /** The address the image of `src` shows from, or null while there is none. */
  url: (src: string) => string | null;
  /** The box's words without a picture, and the image's alternative text. */
  label: (src: string) => string;
  /** Each image's redraw, for when the logo is uploaded or changed. */
  views: Set<() => void> | null;
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    companyLogo: {
      insertCompanyLogo: () => ReturnType;
      /** An uploaded image, by the source the server gave it. */
      insertImage: (src: string) => ReturnType;
    };
  }
}

const sourceOf = (src: unknown) =>
  typeof src === "string" && UPLOADED_IMAGE.test(src) ? src : "companyLogo";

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
      src: {
        default: "companyLogo",
        parseHTML: (el) => sourceOf(el.getAttribute("data-src")),
        renderHTML: (a) => (a.src === "companyLogo" ? {} : { "data-src": sourceOf(a.src) }),
      },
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

  renderHTML({ node, HTMLAttributes }) {
    return [
      "div",
      mergeAttributes({ "data-company-logo": "" }, HTMLAttributes),
      this.options.label(sourceOf(node.attrs.src)),
    ];
  },

  addNodeView() {
    return ({ node }) => {
      const dom = document.createElement("div");
      dom.className = "rich-logo";
      dom.setAttribute("data-company-logo", "");
      const draw = (attrs: Record<string, unknown>) => {
        dom.replaceChildren();
        const src = sourceOf(attrs.src);
        const url = this.options.url(src);
        const inner = url ? document.createElement("img") : document.createElement("span");
        if (inner instanceof HTMLImageElement && url) {
          inner.src = url;
          inner.alt = this.options.label(src);
        } else {
          inner.textContent = this.options.label(src);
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
      insertImage:
        (src) =>
        ({ commands }) =>
          commands.insertContent({ type: this.name, attrs: { src: sourceOf(src) } }),
    };
  },
});
