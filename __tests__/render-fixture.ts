// Spec 17 reference for __tests__/render-fixture.ts (design §6.2). The normaliser is verified:
// identical code gives identical output across runs, across time, and with generated ids shifted.
import fs from "node:fs";
import path from "node:path";

const ID_REFERENCE_ATTRIBUTES = [
  "for",
  "aria-labelledby",
  "aria-describedby",
  "aria-controls",
  "aria-owns",
  "aria-activedescendant",
  "headers",
];
/** Present for one frame while Base UI animates, so whether a test catches them is timing. */
const TRANSIENT_ATTRIBUTES = ["data-starting-style", "data-ending-style"];

export function normaliseRenderedHtml(html: string): string {
  const template = document.createElement("template");
  template.innerHTML = html;
  const ids = new Map<string, string>();

  template.content.querySelectorAll("[id]").forEach((element) => {
    const id = element.getAttribute("id") as string;
    if (!ids.has(id)) {
      ids.set(id, `id-${ids.size + 1}`);
    }
  });

  template.content.querySelectorAll("*").forEach((element) => {
    TRANSIENT_ATTRIBUTES.forEach((attribute) =>
      element.removeAttribute(attribute),
    );

    if (element.hasAttribute("data-rootownerid")) {
      element.setAttribute("data-rootownerid", "owner");
    }

    const style = element.getAttribute("style");
    if (style !== null) {
      const parts = style
        .split(";")
        .map((part) => part.trim())
        .filter((part) => part && part !== "transition: none");
      if (parts.length === 0) {
        element.removeAttribute("style");
      } else if (/transition: none/.test(style)) {
        element.setAttribute("style", `${parts.join("; ")};`);
      }
    }

    const id = element.getAttribute("id");
    if (id) {
      element.setAttribute("id", ids.get(id) as string);
    }

    ID_REFERENCE_ATTRIBUTES.forEach((attribute) => {
      const value = element.getAttribute(attribute);
      if (value) {
        element.setAttribute(
          attribute,
          value
            .split(/\s+/)
            .map((part) => ids.get(part) ?? part)
            .join(" "),
        );
      }
    });

    const href = element.getAttribute("href");
    if (href?.startsWith("#") && ids.has(href.slice(1))) {
      element.setAttribute("href", `#${ids.get(href.slice(1))}`);
    }
  });

  return template.innerHTML.replace(/blob:[^"' )]+/g, "blob:URL");
}

/**
 * Records or compares the normalised HTML of the whole document body for one settled UI state.
 * No-op unless RENDER_FIXTURES is "record" or "compare". Fixtures stay local (.gitignore), never committed.
 */
export function expectRenderFixture(name: string): void {
  const mode = process.env.RENDER_FIXTURES;
  if (mode !== "record" && mode !== "compare") {
    return;
  }

  const testFile = path.relative(
    process.cwd(),
    expect.getState().testPath as string,
  );
  const file = path.join(
    process.cwd(),
    ".render-fixtures",
    testFile,
    `${name}.html`,
  );
  const actual = normaliseRenderedHtml(document.body.innerHTML);

  if (mode === "record") {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, actual);
    return;
  }

  if (!fs.existsSync(file)) {
    throw new Error(
      `Render fixture ${name} is missing: record it in the characterization commit.`,
    );
  }

  expect(actual).toBe(fs.readFileSync(file, "utf8"));
}
