import { parse } from "yaml";
import { FRONTMATTER_TEMPLATES } from "./frontmatter_templates";

const body = (template: string) =>
  template.replace(/^---\n/, "").replace(/\n---$/, "");
const variables = (template: string) =>
  [...template.matchAll(/{{(\w+)}}/g)].map((match) => match[1]);
const keys = (template: string) =>
  body(template)
    .split("\n")
    .map((line) => line.slice(0, line.indexOf(":")));

describe("FRONTMATTER_TEMPLATES", () => {
  const english = FRONTMATTER_TEMPLATES.English;

  it("offers the 16 languages, Arabic, Hindi, Bengali, Indonesian and Urdu among them", () => {
    expect(Object.keys(FRONTMATTER_TEMPLATES)).toEqual([
      "Spanish",
      "English",
      "French",
      "German",
      "Italian",
      "Portuguese",
      "Dutch",
      "Russian",
      "Simplified Chinese",
      "Japanese",
      "Korean",
      "Arabic",
      "Hindi",
      "Bengali",
      "Indonesian",
      "Urdu",
    ]);
  });

  for (const [language, template] of Object.entries(FRONTMATTER_TEMPLATES)) {
    it(`${language}: valid YAML with one property per line, no key twice`, () => {
      const parsed = parse(body(template)) as Record<string, unknown>;
      expect(Object.keys(parsed)).toEqual(keys(template));
      expect(new Set(keys(template)).size).toBe(keys(english).length);
      expect(parsed.isbn13 ?? parsed["isbn 13"]).toBe("{{isbn13}}");
    });

    it(`${language}: the same variables in the same order as English`, () => {
      expect(variables(template)).toEqual(variables(english));
    });
  }
});
