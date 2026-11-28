// Apple Books, through Apple's public search API (no key). It knows the
// ebooks in each country's store: title, author, a publisher's description,
// genres in the store's language, the release date and a large cover. It has
// no ISBN, publisher or page count of its own, but it finds an ebook from the
// ISBN of a printed edition.
import { Book } from "@models/book.model";
import type { BaseBooksApiImpl } from "@apis/base_api";
import { httpRequest } from "@utils/http";
import { getArray, getNumber, getProp, getString } from "@utils/json";
import { normalizeIsbn, toIsbn10, toIsbn13 } from "@utils/existing_note";
import { parseBookDate } from "@utils/dates";
import { stripTags } from "@apis/librarything_api";
import { sameTitle } from "@utils/editions";
import { samePerson } from "@utils/contributors";

const SEARCH = "https://itunes.apple.com/search";
const LOOKUP = "https://itunes.apple.com/lookup";

/** Apple's id for the "Books" genre every ebook also carries. */
const BOOKS_GENRE_ID = "38";

/** A store's country for the reader's language ("es" → Spain, "en-GB" → United Kingdom). */
export function storeCountry(locale: string): string {
  const [language, region] = (locale || "").toLowerCase().split(/[-_]/);
  if (region && /^[a-z]{2}$/.test(region)) return region;
  const byLanguage: Record<string, string> = {
    en: "us",
    es: "es",
    fr: "fr",
    de: "de",
    it: "it",
    pt: "pt",
    nl: "nl",
    ru: "ru",
    ja: "jp",
    ko: "kr",
    zh: "cn",
    ar: "sa",
    hi: "in",
    bn: "in",
    id: "id",
    ur: "pk",
    pl: "pl",
    sv: "se",
    da: "dk",
    nb: "no",
    fi: "fi",
    tr: "tr",
    el: "gr",
    cs: "cz",
    hu: "hu",
    ro: "ro",
    uk: "ua",
    ca: "es",
  };
  return byLanguage[language] || "us";
}

/** Apple's 100-pixel artwork address, asked for at a size fit for a cover. */
export function largeArtwork(url: string): string {
  return url ? url.replace(/\/\d+x\d+bb\.(jpg|png)$/i, "/1200x1200bb.$1") : "";
}

/** A description as plain text: Apple's are HTML with entities. */
export function appleDescription(html: string): string {
  return stripTags((html || "").replace(/<br\s*\/?>/gi, " "));
}

/** Whether thirteen digits are an ISBN-13 with a correct check digit. */
function isIsbn13(value: string): boolean {
  if (!/^97[89]\d{10}$/.test(value)) return false;
  let sum = 0;
  for (let i = 0; i < 12; i++) sum += Number(value[i]) * (i % 2 ? 3 : 1);
  return (10 - (sum % 10)) % 10 === Number(value[12]);
}

/**
 * The ebook's own ISBN, when Apple named its cover after it
 * (".../9788418363290.jpg/100x100bb.jpg"); "" otherwise.
 */
export function isbnInArtwork(url: string): string {
  const match = /\/(97[89]\d{10})\.(?:jpe?g|png)\//i.exec(url || "");
  return match && isIsbn13(match[1]) ? match[1] : "";
}

/**
 * One ebook of Apple's answer as a Book. A lookup keeps the ISBN it asked
 * for (the printed edition's); a search takes the ebook's own from its cover.
 */
export function bookFromApple(result: unknown, isbn = ""): Book | null {
  if (getString(getProp(result, "kind")) !== "ebook") return null;
  const title = getString(getProp(result, "trackName")).trim();
  if (!title) return null;
  const artist = getString(getProp(result, "artistName")).trim();
  const authors = artist
    .split(/\s+&\s+|,\s+/)
    .map((name) => name.trim())
    .filter(Boolean);
  const genreIds = getArray(getProp(result, "genreIds")).map((id) =>
    getString(id),
  );
  const genres = getArray(getProp(result, "genres"))
    .map((genre) => getString(genre))
    .filter((genre, index) => genre && genreIds[index] !== BOOKS_GENRE_ID);
  const link = getString(getProp(result, "trackViewUrl")).replace(
    /\?uo=\d+$/,
    "",
  );
  const artwork = getString(getProp(result, "artworkUrl100"));
  const asked = toIsbn13(normalizeIsbn(isbn));
  const own = isbnInArtwork(artwork);
  const isbn13 = asked || own;
  // The ebook's own ISBN makes a note of the ebook; a printed edition's ISBN
  // (a lookup Apple answers with that book's ebook) leaves the format open.
  const isEbook = !asked || asked === own;
  const trackId = getNumber(getProp(result, "trackId"));
  const book: Book = {
    title,
    author: authors[0] || artist,
    authors: authors.length ? authors : artist ? [artist] : [],
    description: appleDescription(getString(getProp(result, "description"))),
    categories: [...new Set(genres)].join(", "),
    publishDate: parseBookDate(getString(getProp(result, "releaseDate"))),
    coverUrl: largeArtwork(artwork),
    link,
    previewLink: link,
    format: isEbook ? "Ebook" : "",
    sourceProvider: "apple",
    sourceId: trackId ? String(trackId) : "",
  };
  if (isbn13) {
    book.isbn13 = isbn13;
    book.isbn10 = toIsbn10(isbn13);
    book.isbn = isbn13;
    if (isbn) book.fromIsbnSearch = true;
  }
  return book;
}

export function parseAppleResults(json: unknown, isbn = ""): Book[] {
  return getArray(getProp(json, "results"))
    .map((result) => bookFromApple(result, isbn))
    .filter((book): book is Book => book !== null);
}

export class AppleBooksApi implements BaseBooksApiImpl {
  private readonly country: string;

  constructor(locale: string) {
    this.country = storeCountry(locale);
  }

  private async get(url: string, purpose: string): Promise<unknown> {
    const res = await httpRequest(
      { url, method: "GET" },
      { providerId: "apple", purpose, cacheTtlMs: 600_000 },
    );
    try {
      const json: unknown = JSON.parse(res.text || "");
      return json;
    } catch {
      return null;
    }
  }

  /**
   * Ebooks matching some words, or the ebook of an ISBN's book. Apple knows
   * an ebook's own ISBN, and some printed editions' ISBNs, mostly in the US
   * store, so an ISBN the reader's store does not know is asked there too.
   */
  async getByQuery(query: string): Promise<Book[]> {
    const isbn = normalizeIsbn(query);
    if (isbn) {
      for (const country of [...new Set([this.country, "us"])]) {
        const json = await this.get(
          `${LOOKUP}?isbn=${isbn}&country=${country}`,
          "lookup",
        );
        const books = parseAppleResults(json, isbn);
        if (books.length) return books;
      }
      return [];
    }
    const json = await this.get(
      `${SEARCH}?term=${encodeURIComponent(query.trim())}&media=ebook&entity=ebook&country=${this.country}&limit=20`,
      "search",
    );
    return parseAppleResults(json);
  }

  /**
   * The ebook of a book: by its ISBN when Apple knows it, else the ebook in
   * the reader's store with the same title by the same author. Null when
   * there is none, never another book.
   */
  async findEbook(book: Book, isbn: string): Promise<Book | null> {
    const authors = [book.author, ...(book.authors || [])].filter(Boolean);
    const isTheBook = (ebook: Book) =>
      sameTitle(ebook.title, book.title) &&
      (authors.length === 0 ||
        ebook.authors.some((name) =>
          authors.some((author) => samePerson(name, author)),
        ));
    if (normalizeIsbn(isbn)) {
      const byIsbn = (await this.getByQuery(isbn)).find(isTheBook);
      if (byIsbn) return byIsbn;
    }
    if (!book.title) return null;
    const found = await this.getByQuery(
      `${book.title} ${book.author || ""}`.trim(),
    );
    return found.find(isTheBook) ?? null;
  }
}
