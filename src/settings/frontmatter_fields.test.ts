import {
  addField,
  detectLanguage,
  FIELDS,
  fieldState,
  moveEntry,
  parseTemplate,
  propertyName,
  removeField,
  serializeTemplate,
  TEMPLATE_LANGUAGES,
} from "./frontmatter_fields";
import { FRONTMATTER_TEMPLATES } from "./frontmatter_templates";

// The test vault's own template: English names, some changed, series lines added.
const VAULT_TEMPLATE =
  '---\nTitle: {{title}}\nAuthor: {{author}}\nTranslator: {{translator}}\nSeries: {{series}}\nSeries number: {{seriesNumber}}\nSeries link: {{seriesLink}}\nisbn 10: "{{isbn10}}"\nisbn 13: "{{isbn13}}"\nPublisher: {{publisher}}\nPublished: {{publishDate}}\nTotal Pages: "{{totalPage}}"\nCover: "{{localCoverImage}}"\nTags: {{tags}}\nRead: false\n---';

const keys = (text: string) =>
  parseTemplate(text).entries.map((entry) => entry.key);
// Korean quotes some values the page adds without quotes, and some templates
// end an empty value with a space.
const loosely = (text: string) =>
  text.replace(/"({{\w+}})"/g, "$1").replace(/ +$/gm, "");

describe("reading a template", () => {
  const samples = [
    ...Object.values(FRONTMATTER_TEMPLATES),
    VAULT_TEMPLATE,
    "",
    "---\n---",
    "Title: {{title}}\nAuthor: {{author}}",
    "---\r\nTitle: {{title}}\r\nAuthor: {{author}}\r\n---\r\n",
    "---\n# my books\nTitle: {{title}}\n\nTags:\n  - books\n  - {{tags}}\n- stray\nRead: false\n---\n",
    "\n\n---\nTitle: {{title}}\n---\nbody text: here",
  ];

  it("gives back the same text, byte for byte", () => {
    for (const text of samples) {
      expect(serializeTemplate(parseTemplate(text))).toBe(text);
    }
  });

  it("knows every line of every built-in template", () => {
    for (const language of TEMPLATE_LANGUAGES) {
      const { entries } = parseTemplate(FRONTMATTER_TEMPLATES[language]);
      expect(entries).toHaveLength(18);
      expect(entries.filter((entry) => !entry.fieldId)).toEqual([]);
      expect(entries.map((entry) => entry.fieldId)).toEqual([
        "title",
        "originalTitle",
        "author",
        "translator",
        "prologue",
        "description",
        "totalPage",
        "publisher",
        "categories",
        "isbn10",
        "isbn13",
        "asin",
        "publishDate",
        "dateRead",
        "localCoverImage",
        "link",
        "tags",
        "read",
      ]);
    }
  });

  it("keeps a property's indented and list lines with it", () => {
    const { entries } = parseTemplate(
      "---\nTags:\n  - books\n  - {{tags}}\nRead: false\n---",
    );
    expect(entries.map((entry) => entry.lines)).toEqual([
      ["Tags:", "  - books", "  - {{tags}}"],
      ["Read: false"],
    ]);
    expect(entries[0].fieldId).toBe("tags");
    expect(entries[1].fieldId).toBe("read");
  });

  it("tells a value's own line from a line that mixes values", () => {
    const template = parseTemplate(
      '---\nAuthor: "[[{{author}}]]"\nHeading: {{title}} by {{author}}\nNote: {{status}}\n---',
    );
    expect(template.entries.map((entry) => entry.fieldId)).toEqual([
      "author",
      undefined,
      undefined,
    ]);
    expect(fieldState(template, "author")).toBe("on");
    expect(fieldState(template, "title")).toBe("custom");
    expect(fieldState(template, "subtitle")).toBe("off");
  });

  it("knows the language of each built-in template, and English otherwise", () => {
    for (const language of TEMPLATE_LANGUAGES) {
      expect(detectLanguage(FRONTMATTER_TEMPLATES[language])).toBe(language);
    }
    expect(detectLanguage(VAULT_TEMPLATE)).toBe("English");
    expect(
      detectLanguage(`${FRONTMATTER_TEMPLATES.Spanish}\nMi campo: x`),
    ).toBe("Spanish");
    expect(detectLanguage("---\nFoo: {{title}}\n---")).toBe("English");
    expect(detectLanguage("")).toBe("English");
  });
});

describe("property names", () => {
  it("names every value in every language, once, as a valid property", () => {
    for (const language of TEMPLATE_LANGUAGES) {
      const names = FIELDS.map((field) => propertyName(field.id, language));
      for (const name of names) {
        expect(name.trim()).toBe(name);
        expect(name).not.toBe("");
        expect(name).not.toMatch(/[:#{}]|^[-"']/);
      }
      expect(new Set(names.map((name) => name.toLowerCase())).size).toBe(
        names.length,
      );
    }
  });

  it("uses the built-in templates' own names", () => {
    expect(propertyName("title", "Spanish")).toBe("Título");
    expect(propertyName("read", "Spanish")).toBe("Leído");
    expect(propertyName("dateRead", "Arabic")).toBe("تاريخ القراءة");
    expect(propertyName("firstWords", "Spanish")).toBe("Primeras palabras");
    expect(propertyName("contentWarningsMinor", "English")).toBe(
      "Content warnings (minor)",
    );
  });
});

describe("switching a value on and off", () => {
  it("switching any line of a built-in template off and on again gives the template back", () => {
    for (const language of TEMPLATE_LANGUAGES) {
      const template = FRONTMATTER_TEMPLATES[language];
      for (const entry of parseTemplate(template).entries) {
        const id = entry.fieldId ?? "";
        const off = removeField(template, id);
        expect(fieldState(parseTemplate(off), id)).toBe("off");
        expect(keys(off)).toHaveLength(17);
        const on = addField(off, id, language);
        expect(loosely(on)).toBe(loosely(template));
      }
    }
  });

  it("puts a new value where the built-in order has it", () => {
    const english = FRONTMATTER_TEMPLATES.English;
    expect(keys(addField(english, "subtitle", "English")).slice(0, 3)).toEqual([
      "Title",
      "Subtitle",
      "Original title",
    ]);
    const spanish = addField(
      FRONTMATTER_TEMPLATES.Spanish,
      "firstWords",
      "Spanish",
    );
    expect(spanish).toContain(
      'Fecha de publicación: {{publishDate}}\nPrimeras palabras: "{{firstWords}}"\nFecha de lectura: \n',
    );
    expect(keys(addField(VAULT_TEMPLATE, "seriesLink", "English"))).toEqual(
      keys(VAULT_TEMPLATE),
    );
    const vault = addField(
      removeField(VAULT_TEMPLATE, "seriesNumber"),
      "seriesNumber",
      "English",
    );
    expect(vault).toBe(VAULT_TEMPLATE);
  });

  it("writes each kind of line so the plugin can fill it", () => {
    const text = [
      "authors",
      "contentWarningsGraphic",
      "prologue",
      "dateRead",
      "read",
    ].reduce((acc, id) => addField(acc, id, "English"), "---\n---");
    expect(text).toBe(
      '---\nAuthors: {{authors}}\nPrologue: ""\nContent warnings (graphic): {{contentWarningsGraphic}}\nDate read:\nRead: false\n---',
    );
  });

  it("starts a template when there is none", () => {
    expect(addField("", "title", "French")).toBe("---\nTitre: {{title}}\n---");
  });

  it("names a value differently when its name is taken by another line", () => {
    const text = addField("---\nSeries: my own\n---", "series", "English");
    expect(text).toBe("---\nSeries: my own\nSeries 2: {{series}}\n---");
  });

  it("leaves alone a value used inside a line the user wrote", () => {
    const text = "---\nHeading: {{title}} by {{author}}\n---";
    expect(addField(text, "title", "English")).toBe(text);
    expect(removeField(text, "title")).toBe(text);
  });

  it("removes every line of its own a value has, with what continues them", () => {
    expect(
      removeField(
        '---\nAuthor: "[[{{author}}]]"\nWriter: {{author}}\nTags:\n  - {{tags}}\nRead: false\n---',
        "tags",
      ),
    ).toBe(
      '---\nAuthor: "[[{{author}}]]"\nWriter: {{author}}\nRead: false\n---',
    );
    expect(
      removeField("---\nAuthor: {{author}}\nWriter: {{author}}\n---", "author"),
    ).toBe("---\n---");
  });

  it("keeps a blank line under the line it closed", () => {
    expect(
      addField(
        "---\nTitle: {{title}}\n\nRead: false\n---",
        "subtitle",
        "English",
      ),
    ).toBe("---\nTitle: {{title}}\nSubtitle: {{subtitle}}\n\nRead: false\n---");
  });
});

describe("moving a property", () => {
  it("swaps whole properties and stops at either end", () => {
    const text = "---\nA: 1\nTags:\n  - x\nB: {{title}}\n---";
    expect(moveEntry(text, 1, -1)).toBe(
      "---\nTags:\n  - x\nA: 1\nB: {{title}}\n---",
    );
    expect(moveEntry(text, 1, 1)).toBe(
      "---\nA: 1\nB: {{title}}\nTags:\n  - x\n---",
    );
    expect(moveEntry(text, 0, -1)).toBe(text);
    expect(moveEntry(text, 2, 1)).toBe(text);
    expect(moveEntry(text, 7, 1)).toBe(text);
  });

  it("moving down and up again gives the template back", () => {
    const template = FRONTMATTER_TEMPLATES.Japanese;
    for (let i = 0; i < 17; i++) {
      expect(moveEntry(moveEntry(template, i, 1), i + 1, -1)).toBe(template);
    }
  });
});
