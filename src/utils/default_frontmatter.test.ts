jest.mock("@settings/settings", () => ({
  DefaultFrontmatterKeyType: {
    snakeCase: "Snake Case",
    camelCase: "Camel Case",
  },
}));

import { DefaultFrontmatterKeyType } from "@settings/settings";
import { Book } from "@models/book.model";
import { applyDefaultFrontMatter } from "@utils/utils";

describe("applyDefaultFrontMatter", () => {
  const book = {
    title: "The Trial",
    author: "Franz Kafka",
    authors: ["Franz Kafka"],
    coverUrl: "",
    link: "https://www.librarything.com/work/2152",
    isbn13: "9780805209990",
    fromIsbnSearch: true,
    workIsbns: ["9780805209990", "9780099428657"],
    _sourceIds: ["librarything"],
    _sourceLabels: ["LibraryThing"],
  } as Book;

  it("writes the book's fields but none of the plugin's own", () => {
    for (const keyType of [
      DefaultFrontmatterKeyType.snakeCase,
      DefaultFrontmatterKeyType.camelCase,
    ]) {
      const keys = Object.keys(applyDefaultFrontMatter(book, {}, keyType));
      expect(keys).toEqual(expect.arrayContaining(["title", "author", "link"]));
      expect(keys.some((key) => /isbn_?13/i.test(key))).toBe(true);
      expect(
        keys.filter((key) => /^_|from_?isbn|work_?isbns/i.test(key)),
      ).toEqual([]);
    }
  });
});
