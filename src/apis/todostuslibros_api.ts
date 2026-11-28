// Todos tus libros (todostuslibros.com), the catalogue of the books on sale
// in Spanish bookshops, kept by CEGAL. Its page for a book gives the
// publisher's Spanish synopsis, the translator, binding, page count, THEMA
// categories and the languages of the edition.
//
// It is read by ISBN only: /isbn/{EAN-13} leads to the book's page, and the
// site's robots.txt keeps automated clients out of its search pages. Its
// covers carry a watermark, so the plugin never takes them.
import { Book } from "@models/book.model";
import type { BaseBooksApiImpl } from "@apis/base_api";
import { httpRequest, ProviderBlockedError } from "@utils/http";
import { normalizeIsbn, toIsbn10, toIsbn13 } from "@utils/existing_note";
import { stripTags } from "@apis/librarything_api";
import { getArray, getProp, getString } from "@utils/json";

const SITE = "https://www.todostuslibros.com";

/** The site's Spanish names of languages, in the English the plugin writes. */
const LANGUAGES: Record<string, string> = {
  castellano: "Spanish",
  español: "Spanish",
  catalán: "Catalan",
  gallego: "Galician",
  euskera: "Basque",
  inglés: "English",
  francés: "French",
  alemán: "German",
  italiano: "Italian",
  portugués: "Portuguese",
  neerlandés: "Dutch",
  holandés: "Dutch",
  ruso: "Russian",
  japonés: "Japanese",
  chino: "Chinese",
  coreano: "Korean",
  árabe: "Arabic",
  hebreo: "Hebrew",
  sueco: "Swedish",
  noruego: "Norwegian",
  danés: "Danish",
  finés: "Finnish",
  finlandés: "Finnish",
  islandés: "Icelandic",
  polaco: "Polish",
  checo: "Czech",
  húngaro: "Hungarian",
  rumano: "Romanian",
  griego: "Greek",
  "griego antiguo": "Ancient Greek",
  latín: "Latin",
  turco: "Turkish",
  persa: "Persian",
  ucraniano: "Ukrainian",
  búlgaro: "Bulgarian",
  croata: "Croatian",
  serbio: "Serbian",
  esloveno: "Slovenian",
  eslovaco: "Slovak",
};

export function languageName(spanish: string): string {
  const key = (spanish || "").trim().toLowerCase();
  return LANGUAGES[key] || "";
}

/** What the site writes where it has nothing: "Información no disponible", "No definida.", " ". */
function value(text: string): string {
  const clean = (text || "").replace(/\s+/g, " ").trim();
  return /^(información no disponible|no definid[ao]\.?|-)?$/i.test(clean)
    ? ""
    : clean;
}

/** "16-09-2021" → "2021/09/16"; "1999-03-01 00:00:00" → "1999/03/01". */
export function siteDate(text: string): string {
  const dayFirst = /^(\d{2})-(\d{2})-(\d{4})/.exec((text || "").trim());
  if (dayFirst) return `${dayFirst[3]}/${dayFirst[2]}/${dayFirst[1]}`;
  const yearFirst = /^(\d{4})-(\d{2})-(\d{2})/.exec((text || "").trim());
  return yearFirst ? `${yearFirst[1]}/${yearFirst[2]}/${yearFirst[3]}` : "";
}

/** The technical sheet's pairs, label → values (a label can repeat). */
export function technicalSheet(html: string): Map<string, string[]> {
  const sheet = new Map<string, string[]>();
  const start = html.search(/id=['"]fichaTecnica['"]/);
  if (start === -1) return sheet;
  const end = html.indexOf("SEGURIDAD", start);
  const section = html.slice(start, end === -1 ? undefined : end);
  for (const list of section.matchAll(
    /<dl class="datos-tecnicos">([\s\S]*?)<\/dl>/g,
  )) {
    for (const pair of list[1].matchAll(
      /<dt>([\s\S]*?)<\/dt>\s*<dd>([\s\S]*?)<\/dd>/g,
    )) {
      const label = stripTags(pair[1])
        .replace(/\s*:\s*$/, "")
        .trim();
      const text = value(stripTags(pair[2]));
      if (!label || !text) continue;
      sheet.set(label, [...(sheet.get(label) || []), text]);
    }
  }
  return sheet;
}

/** The schema.org Book the page declares, if any. */
function jsonLdBook(html: string): unknown {
  for (const match of html.matchAll(
    /<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/g,
  )) {
    try {
      const parsed: unknown = JSON.parse(match[1]);
      const candidates: unknown[] = Array.isArray(parsed)
        ? (parsed as unknown[])
        : [parsed];
      const book = candidates.find(
        (item) => getString(getProp(item, "@type")) === "Book",
      );
      if (book) return book;
    } catch {
      // Another block, or one the site wrote badly: the HTML still holds the data.
    }
  }
  return null;
}

/**
 * A title without what the site appends: the author ("El túnel / Ernesto Sabato.")
 * or the series and its number ("… (Harry Potter [edición clásica…] 1)").
 * Returns the title and, when the tail names the collection, its number.
 */
export function cleanTitle(
  raw: string,
  collection = "",
): { title: string; seriesNumber: string } {
  let title = (raw || "").replace(/\s+/g, " ").trim();
  title = title.replace(/\s+\/\s+[^/]+$/, "").replace(/\.$/, "");
  let seriesNumber = "";
  const tail =
    /\s*\(([^()]*(?:\[[^\]]*\][^()]*)?)\s+(\d+(?:[.,]\d+)?)\)\s*$/.exec(title);
  if (
    tail &&
    collection &&
    tail[1].toLowerCase().startsWith(collection.toLowerCase())
  ) {
    seriesNumber = tail[2];
    title = title.slice(0, tail.index).trim();
  }
  return { title, seriesNumber };
}

/** A book page of todostuslibros as a Book, never with its watermarked cover. */
export function parseBookPage(html: string, url = ""): Book | null {
  const sheet = technicalSheet(html);
  const ld = jsonLdBook(html);
  const edition = getArray(getProp(ld, "workExample"))[0];
  const first = (label: string) => sheet.get(label)?.[0] || "";

  const heading = /<h1 class="title">([\s\S]*?)<\/h1>/.exec(html);
  const rawTitle = heading
    ? stripTags(heading[1])
    : getString(getProp(ld, "name"));
  const collection = first("Colección");
  const { title, seriesNumber } = cleanTitle(rawTitle, collection);
  if (!title) return null;

  const authors = (sheet.get("Autoría") || [])
    .flatMap((names) => names.split(/\s*;\s*/))
    .filter((name) => !/^vv\.?\s*aa\.?$/i.test(name));
  const byline = /<h2 class="author">([\s\S]*?)<\/h2>/.exec(html);
  const translatorInByline = byline
    ? (/\/\s*Trad\.\s*(.+)$/i.exec(stripTags(byline[1]))?.[1] ?? "")
    : "";
  const translators = sheet.get("Traducción") || [];

  const synopsis = /<div class="synopsis"[^>]*>([\s\S]*?)<\/div>/.exec(html);
  const description =
    value(synopsis ? stripTags(synopsis[1]) : "") ||
    value(getString(getProp(ld, "description")));

  const isbn = toIsbn13(
    normalizeIsbn(
      first("EAN") || first("ISBN") || getString(getProp(edition, "isbn")),
    ),
  );
  const pages =
    first("Nº páginas") || value(getString(getProp(edition, "numberOfPages")));
  const categories = (
    sheet.get("Categorías") ||
    sheet.get("Materia thema") ||
    []
  )
    .flatMap((text) => text.split(/\s*\|\s*/))
    .filter(Boolean);
  const link =
    getString(getProp(ld, "url")) ||
    url ||
    (isbn ? `${SITE}/isbn/${isbn}` : "");

  const book: Book = {
    title,
    author: authors[0] || "",
    authors,
    translator: [
      ...new Set(
        translators.length
          ? translators
          : translatorInByline
            ? [translatorInByline]
            : [],
      ),
    ].join(", "),
    description,
    publisher: first("Editorial"),
    publishDate:
      siteDate(first("Fecha publicación")) ||
      siteDate(getString(getProp(edition, "datePublished"))),
    totalPage: /^\d+$/.test(pages) ? pages : "",
    format:
      first("Encuadernación") ||
      value(getString(getProp(edition, "bookFormat"))),
    categories: [...new Set(categories)].join(", "),
    language: languageName(first("Idioma de publicación")),
    originalLanguage: languageName(first("Idioma original")),
    // Watermarked: the plugin never uses the site's covers.
    coverUrl: "",
    link,
    previewLink: link,
    sourceProvider: "todostuslibros",
    sourceId: isbn,
  };
  if (isbn) {
    book.isbn13 = isbn;
    book.isbn10 = toIsbn10(isbn);
    book.isbn = isbn;
  }
  if (seriesNumber) {
    book.series = collection;
    book.seriesNumber = seriesNumber;
  }
  return book;
}

/**
 * Whether the site may have an ISBN's book: it lists what Spanish bookshops
 * sell, which leaves out the English-language groups (978-0, 978-1, 979-8).
 */
export function mayHaveIsbn(isbn: string): boolean {
  const isbn13 = toIsbn13(normalizeIsbn(isbn));
  return (
    !!isbn13 &&
    !isbn13.startsWith("9780") &&
    !isbn13.startsWith("9781") &&
    !isbn13.startsWith("9798")
  );
}

export class TodosTusLibrosApi implements BaseBooksApiImpl {
  /** The book of an ISBN; the site cannot be searched by words. */
  async getByQuery(query: string): Promise<Book[]> {
    const isbn = toIsbn13(normalizeIsbn(query));
    if (!isbn) {
      throw new ProviderBlockedError("todostuslibros", 0, 0, {
        message:
          "Todos tus libros can only be searched by ISBN: type the book's ISBN.",
        shortReason: "ISBN only",
      });
    }
    const book = await this.findEdition(isbn);
    return book ? [{ ...book, fromIsbnSearch: true }] : [];
  }

  /** The page of an ISBN's book, or null when the site does not have it. */
  async findEdition(isbn: string): Promise<Book | null> {
    const isbn13 = toIsbn13(normalizeIsbn(isbn));
    if (!isbn13) return null;
    const res = await httpRequest(
      { url: `${SITE}/isbn/${isbn13}`, method: "GET" },
      {
        providerId: "todostuslibros",
        purpose: "book",
        cacheTtlMs: 3_600_000,
        acceptStatuses: [404],
      },
    );
    if (res.status >= 400) return null;
    const book = parseBookPage(res.text || "");
    return book && (!book.isbn13 || book.isbn13 === isbn13) ? book : null;
  }
}
