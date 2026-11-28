jest.mock("@settings/settings", () => ({
  DefaultFrontmatterKeyType: {
    snakeCase: "Snake Case",
    camelCase: "Camel Case",
  },
}));

import { BookWithSource, groupByWork } from "@apis/global_search";

const result = (
  id: string,
  label: string,
  title: string,
  author: string,
  extra: Partial<BookWithSource> = {},
): BookWithSource => ({
  title,
  author,
  authors: author ? [author] : [],
  coverUrl: "",
  link: "",
  _sourceIds: [id],
  _sourceLabels: [label],
  ...extra,
});

// LibraryThing's search (Talpa) answers with a title, a work id and a sample
// of the work's ISBNs, never an author.
const libraryThing = (
  title: string,
  workId: string,
  workIsbns: string[] = [],
): BookWithSource =>
  result("librarything", "LibraryThing", title, "", {
    sourceId: workId,
    isbn13: workIsbns[0],
    workIsbns: workIsbns.length ? workIsbns : undefined,
  });

const rows = (books: BookWithSource[]) =>
  groupByWork(books).map(
    (row) => `${row.title} / ${row.author} [${row._sourceLabels.join(", ")}]`,
  );

describe("groupByWork", () => {
  it("puts a source's result on the row of the same title and author", () => {
    expect(
      rows([
        result("goodreads", "Goodreads", "Piranesi", "Susanna Clarke"),
        result("openlibrary", "Open Library", "Piranesi", "Susanna Clarke"),
      ]),
    ).toEqual(["Piranesi / Susanna Clarke [Goodreads, Open Library]"]);
  });

  it("takes an author's initials however they are spaced", () => {
    expect(
      rows([
        result(
          "storygraph",
          "StoryGraph",
          "Harry Potter y la piedra filosofal",
          "J.K. Rowling",
        ),
        result(
          "bne",
          "BNE",
          "Harry Potter y la piedra filosofal",
          "J. K. Rowling",
        ),
        result(
          "openlibrary",
          "Open Library",
          "Harry Potter y la piedra filosofal",
          "JK Rowling",
        ),
      ]),
    ).toEqual([
      "Harry Potter y la piedra filosofal / J.K. Rowling [StoryGraph, BNE, Open Library]",
    ]);
  });

  it("puts a LibraryThing work on the row that shares one of its ISBNs, among several of the same title", () => {
    expect(
      rows([
        result("goodreads", "Goodreads", "Piranesi", "Susanna Clarke", {
          isbn13: "9781635575637",
        }),
        result("openlibrary", "Open Library", "Piranesi", "Arthur Samuel"),
        result("hardcover", "Hardcover", "Piranesi", ""),
        libraryThing("Piranesi", "23754927", [
          "9781526622426",
          "9781635575637",
        ]),
      ]),
    ).toEqual([
      "Piranesi / Susanna Clarke [Goodreads, LibraryThing]",
      "Piranesi / Arthur Samuel [Open Library]",
      "Piranesi /  [Hardcover]",
    ]);
  });

  it("adds a joining LibraryThing work's source, not an edition", () => {
    const [row] = groupByWork([
      result("goodreads", "Goodreads", "Piranesi", "Susanna Clarke", {
        isbn13: "9781635575637",
      }),
      libraryThing("Piranesi", "23754927", ["9781526622426", "9781635575637"]),
    ]);
    expect(row._sourceIds).toEqual(["goodreads", "librarything"]);
    expect(row.author).toBe("Susanna Clarke");
    expect(row._editions?.map((edition) => edition.isbn13)).toEqual([
      "9781635575637",
    ]);
  });

  it("adds Apple Books' ebook to a row as a source, not an edition", () => {
    const [row] = groupByWork([
      result("goodreads", "Goodreads", "Piranesi", "Susanna Clarke", {
        isbn13: "9781635575637",
      }),
      result("apple", "Apple Books", "Piranesi", "Susanna Clarke", {
        isbn13: "9788418363290",
      }),
    ]);
    expect(row._sourceLabels).toEqual(["Goodreads", "Apple Books"]);
    expect(row._editions?.map((edition) => edition.isbn13)).toEqual([
      "9781635575637",
    ]);
  });

  it("matches an ISBN-10 on the row with the work's ISBN-13", () => {
    expect(
      rows([
        result("google", "Google Books", "The Trial", "Franz Kafka", {
          isbn10: "0805209999",
        }),
        libraryThing("The Trial", "2152", ["9780805209990"]),
      ]),
    ).toEqual(["The Trial / Franz Kafka [Google Books, LibraryThing]"]);
  });

  it("puts a LibraryThing work on the only row with an author and the same title", () => {
    expect(
      rows([
        result(
          "goodreads",
          "Goodreads",
          "The Sphere and the Labyrinth",
          "Manfredo Tafuri",
          { isbn13: "9780262700306" },
        ),
        libraryThing("The Sphere and the Labyrinth", "128513", [
          "9780262200608",
        ]),
      ]),
    ).toEqual([
      "The Sphere and the Labyrinth / Manfredo Tafuri [Goodreads, LibraryThing]",
    ]);
  });

  it("keeps a LibraryThing work apart when it cannot tell which book it is", () => {
    expect(
      rows([
        result("goodreads", "Goodreads", "Piranesi", "Susanna Clarke", {
          isbn13: "9781635575637",
        }),
        result("openlibrary", "Open Library", "Piranesi", "Arthur Samuel"),
        result("hardcover", "Hardcover", "Piranesi", ""),
        libraryThing("Piranesi", "250180"),
        libraryThing("Piranesi: Complete Etchings", "437472", [
          "9783822850947",
        ]),
      ]),
    ).toEqual([
      "Piranesi / Susanna Clarke [Goodreads]",
      "Piranesi / Arthur Samuel [Open Library]",
      "Piranesi /  [Hardcover]",
      "Piranesi /  [LibraryThing]",
      "Piranesi: Complete Etchings /  [LibraryThing]",
    ]);
  });

  it("keeps two LibraryThing works with the same title as two rows", () => {
    expect(
      rows([
        libraryThing("Piranesi", "250180"),
        libraryThing("Piranesi", "9912345"),
      ]),
    ).toHaveLength(2);
  });
});
