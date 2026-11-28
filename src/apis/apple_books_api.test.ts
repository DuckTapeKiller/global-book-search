import {
  appleDescription,
  isbnInArtwork,
  bookFromApple,
  largeArtwork,
  parseAppleResults,
  storeCountry,
} from "./apple_books_api";
import { APPLE_PIRANESI } from "../../test/fixtures/sources";

describe("Apple Books", () => {
  it("reads an ebook from Apple's answer", () => {
    const [book] = parseAppleResults(APPLE_PIRANESI);
    expect(book).toMatchObject({
      title: "Piranesi",
      author: "Susanna Clarke",
      authors: ["Susanna Clarke"],
      categories: "Literary Fiction, Fiction & Literature",
      publishDate: "2020/09/15",
      format: "Ebook",
      sourceProvider: "apple",
      link: "https://books.apple.com/us/book/piranesi/id1504159680",
    });
    expect(book.coverUrl).toMatch(/\/1200x1200bb\.jpg$/);
    expect(book.description).toMatch(
      /^The award-winning, New York Times bestselling fantasy sensation that Madeline Miller called, "a miraculous/,
    );
    expect(book.description).not.toMatch(/<br|&#34;|&amp;/);
    expect(book.isbn13).toBeUndefined();
  });

  it("keeps the ISBN a lookup asked for", () => {
    const [book] = parseAppleResults(APPLE_PIRANESI, "9781635575637");
    expect(book).toMatchObject({
      isbn13: "9781635575637",
      isbn10: "163557563X",
      fromIsbnSearch: true,
      // The hardcover's ISBN: the note is not of the ebook.
      format: "",
    });
  });

  it("reads only ebooks, and splits joint authors", () => {
    expect(bookFromApple({ kind: "song", trackName: "x" })).toBeNull();
    expect(bookFromApple({ kind: "ebook", trackName: "" })).toBeNull();
    expect(
      bookFromApple({
        kind: "ebook",
        trackName: "Cien años de soledad (edición ilustrada)",
        artistName: "Gabriel García Márquez & Luisa Rivera",
        genres: ["Ficción y literatura", "Libros"],
        genreIds: ["9031", "38"],
      }),
    ).toMatchObject({
      author: "Gabriel García Márquez",
      authors: ["Gabriel García Márquez", "Luisa Rivera"],
      categories: "Ficción y literatura",
    });
  });

  it("takes the ebook's ISBN from a cover named after it", () => {
    expect(
      isbnInArtwork(
        "https://is1-ssl.mzstatic.com/image/thumb/Publication126/v4/20/14/64/20146455/9788418363290.jpg/100x100bb.jpg",
      ),
    ).toBe("9788418363290");
    // A number that is not an ISBN, and a wrong check digit.
    expect(
      isbnInArtwork(
        "https://is1-ssl.mzstatic.com/a/1031214040.jpg/100x100bb.jpg",
      ),
    ).toBe("");
    expect(
      isbnInArtwork(
        "https://is1-ssl.mzstatic.com/a/9788418363291.jpg/100x100bb.jpg",
      ),
    ).toBe("");
    const book = bookFromApple({
      kind: "ebook",
      trackName: "Piranesi",
      artistName: "Susanna Clarke",
      artworkUrl100:
        "https://is1-ssl.mzstatic.com/a/9788418363290.jpg/100x100bb.jpg",
    });
    expect(book).toMatchObject({
      isbn13: "9788418363290",
      isbn10: "8418363290",
    });
    expect(book?.fromIsbnSearch).toBeUndefined();
  });

  it("uses the store of the reader's country", () => {
    expect(storeCountry("es")).toBe("es");
    expect(storeCountry("en")).toBe("us");
    expect(storeCountry("en-GB")).toBe("gb");
    expect(storeCountry("ja")).toBe("jp");
    expect(storeCountry("")).toBe("us");
  });

  it("asks for a large cover and plain text", () => {
    expect(
      largeArtwork(
        "https://is1-ssl.mzstatic.com/a/b/1031214040.jpg/100x100bb.jpg",
      ),
    ).toBe("https://is1-ssl.mzstatic.com/a/b/1031214040.jpg/1200x1200bb.jpg");
    expect(appleDescription("One<br/>\n<br/>\nTwo &amp; three")).toBe(
      "One Two & three",
    );
  });
});
