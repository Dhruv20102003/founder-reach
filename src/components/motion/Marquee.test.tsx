import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Marquee } from "./Marquee";

describe("Marquee", () => {
  it("hides the entire section when fewer than 6 companies exist", () => {
    const html = renderToStaticMarkup(
      <Marquee items={["Alpha", "Beta", "Gamma", "Delta", "Epsilon"]} />
    );
    expect(html).toBe("");
  });

  it("renders the directory label, two copies with second aria-hidden, and no links", () => {
    const items = ["Alpha", "Beta", "Gamma", "Delta", "Epsilon", "Zeta"];
    const html = renderToStaticMarkup(<Marquee items={items} />);

    expect(html).toContain("Startups in our directory");
    expect(html).not.toMatch(/trusted by/i);
    expect(html).not.toContain("<a ");
    expect(html).not.toContain("tabindex");

    // First list is exposed, second duplicate list is aria-hidden
    const ulMatches = html.match(/<ul\b[^>]*>/g) ?? [];
    expect(ulMatches).toHaveLength(2);
    expect(ulMatches[0]).not.toContain('aria-hidden="true"');
    expect(ulMatches[1]).toContain('aria-hidden="true"');

    // Every item rendered twice seamlessly using padding-inline (no gap utility on list)
    for (const item of items) {
      expect(html.split(item).length - 1).toBe(2);
    }
  });
});
