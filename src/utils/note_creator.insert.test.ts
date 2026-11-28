jest.mock("@settings/settings", () => ({
  DefaultFrontmatterKeyType: {
    snakeCase: "Snake Case",
    camelCase: "Camel Case",
  },
}));

import { parseYaml } from "obsidian";
import { mergeIntoExistingNote } from "@utils/note_creator";

const rendered = [
  "---",
  'Title: "Rayuela"',
  'Author: "Julio Cortázar"',
  "Read: false",
  "---",
  "## Description",
  "",
  "Hopscotch.",
  "",
].join("\n");

const properties = (note: string) =>
  parseYaml(note.split("---")[1]) as Record<string, unknown>;

describe("mergeIntoExistingNote", () => {
  it("makes an empty note the book's note", () => {
    expect(mergeIntoExistingNote(rendered, "\n  \n")).toBe(rendered);
  });

  it("keeps the note's own text after the book's note", () => {
    const note = mergeIntoExistingNote(rendered, "My reading notes.\n");
    expect(note.startsWith('---\nTitle: "Rayuela"')).toBe(true);
    expect(note).toContain("Hopscotch.\n\nMy reading notes.\n");
  });

  it("keeps the note's properties and fills only the empty ones", () => {
    const existing = [
      "---",
      "Author: ",
      "Read: true",
      "Rating: 5",
      "---",
      "Chapter 7 is the best.",
    ].join("\n");
    const note = mergeIntoExistingNote(rendered, existing);
    expect(properties(note)).toEqual({
      Title: "Rayuela",
      Author: "Julio Cortázar",
      Read: true,
      Rating: 5,
    });
    expect(note).toContain("Hopscotch.\n\nChapter 7 is the best.\n");
  });

  it("leaves properties it cannot read exactly as they were", () => {
    const existing = "---\nbad: [unclosed\n---\nText.";
    const note = mergeIntoExistingNote(rendered, existing);
    expect(note.startsWith("---\nbad: [unclosed\n---\n")).toBe(true);
    expect(note).toContain("Hopscotch.\n\nText.\n");
  });
});
