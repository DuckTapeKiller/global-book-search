// National library catalogues: Spain's (BNE), France's (BnF) and Germany's
// (DNB). Each records the editions published in its country as they are
// deposited, so for a Spanish, French or German book it knows the translator,
// publisher, page count and the original title and language of that
// exact edition, which the commercial sources often lack or mix up.
//
// All three answer SRU searches with no key. BNE and DNB return MARC 21,
// BnF returns UNIMARC; both are parsed into Book here.
import { Book } from "@models/book.model";
import type { BaseBooksApiImpl } from "@apis/base_api";
import { httpRequest } from "@utils/http";
import { normalizeIsbn, toIsbn10, toIsbn13 } from "@utils/existing_note";
import { parseBookDate } from "@utils/dates";

export type Catalogue = "bne" | "bnf" | "dnb";

export const CATALOGUES: ReadonlyArray<{
  id: Catalogue;
  label: string;
  name: string;
}> = [
  { id: "bne", label: "BNE", name: "Biblioteca Nacional de España" },
  { id: "bnf", label: "BnF", name: "Bibliothèque nationale de France" },
  { id: "dnb", label: "DNB", name: "Deutsche Nationalbibliothek" },
];

export function isCatalogue(id: string): id is Catalogue {
  return CATALOGUES.some((catalogue) => catalogue.id === id);
}

/**
 * The catalogue of the country an ISBN was issued in: 978-84 and 979-13 are
 * Spain, 978-2 and 979-10 the French-speaking countries, 978-3 the
 * German-speaking ones. "" for any other ISBN.
 */
export function catalogueForIsbn(isbn: string): Catalogue | "" {
  const isbn13 = toIsbn13(normalizeIsbn(isbn));
  if (isbn13.startsWith("97884") || isbn13.startsWith("97913")) return "bne";
  if (isbn13.startsWith("9782") || isbn13.startsWith("97910")) return "bnf";
  if (isbn13.startsWith("9783")) return "dnb";
  return "";
}

/** The catalogue for searches by title, from the reader's language. */
export function catalogueForLocale(locale: string): Catalogue {
  const language = (locale || "").slice(0, 2).toLowerCase();
  if (language === "fr") return "bnf";
  if (language === "de") return "dnb";
  return "bne";
}

// ── MARC language codes ─────────────────────────────────────────────────────

/** MARC (ISO 639-2/B) codes of the languages books are most often in. */
const MARC_LANGUAGES: Record<string, string> = {
  spa: "Spanish",
  eng: "English",
  fre: "French",
  fra: "French",
  ger: "German",
  deu: "German",
  ita: "Italian",
  por: "Portuguese",
  cat: "Catalan",
  glg: "Galician",
  baq: "Basque",
  eus: "Basque",
  rus: "Russian",
  jpn: "Japanese",
  chi: "Chinese",
  zho: "Chinese",
  kor: "Korean",
  ara: "Arabic",
  heb: "Hebrew",
  dut: "Dutch",
  nld: "Dutch",
  swe: "Swedish",
  nor: "Norwegian",
  nob: "Norwegian",
  dan: "Danish",
  fin: "Finnish",
  ice: "Icelandic",
  isl: "Icelandic",
  pol: "Polish",
  cze: "Czech",
  ces: "Czech",
  slo: "Slovak",
  slk: "Slovak",
  hun: "Hungarian",
  rum: "Romanian",
  ron: "Romanian",
  bul: "Bulgarian",
  hrv: "Croatian",
  srp: "Serbian",
  slv: "Slovenian",
  ukr: "Ukrainian",
  gre: "Greek",
  ell: "Greek",
  grc: "Ancient Greek",
  lat: "Latin",
  tur: "Turkish",
  per: "Persian",
  fas: "Persian",
  hin: "Hindi",
  ben: "Bengali",
  urd: "Urdu",
  ind: "Indonesian",
  vie: "Vietnamese",
  tha: "Thai",
  lit: "Lithuanian",
  lav: "Latvian",
  est: "Estonian",
  gle: "Irish",
  wel: "Welsh",
  cym: "Welsh",
  yid: "Yiddish",
  afr: "Afrikaans",
  alb: "Albanian",
  sqi: "Albanian",
  arm: "Armenian",
  hye: "Armenian",
  geo: "Georgian",
  kat: "Georgian",
};

export function marcLanguage(code: string): string {
  return MARC_LANGUAGES[(code || "").trim().toLowerCase()] || "";
}

// ── Reading records ─────────────────────────────────────────────────────────

interface Field {
  tag: string;
  ind1: string;
  ind2: string;
  subfields: Array<[string, string]>;
}

interface MarcRecord {
  control: Record<string, string>;
  fields: Field[];
}

const XML_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
};

function xmlText(value: string): string {
  return value
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) =>
      String.fromCodePoint(parseInt(hex, 16)),
    )
    .replace(/&#(\d+);/g, (_, dec: string) =>
      String.fromCodePoint(parseInt(dec, 10)),
    )
    .replace(/&([a-z]+);/gi, (whole, name: string) =>
      name.toLowerCase() in XML_ENTITIES
        ? XML_ENTITIES[name.toLowerCase()]
        : whole,
    )
    .normalize("NFC")
    .trim();
}

function attributes(text: string): Record<string, string> {
  const result: Record<string, string> = {};
  for (const match of text.matchAll(/([\w:]+)="([^"]*)"/g)) {
    result[match[1].replace(/^.*:/, "")] = match[2];
  }
  return result;
}

/**
 * The records of an SRU answer, MARC 21 or UNIMARC, whatever namespace
 * prefix the server writes (BnF writes `mxc:`, BNE and DNB none).
 */
export function readRecords(xml: string): MarcRecord[] {
  const records: MarcRecord[] = [];
  const recordData = xml.split(/<(?:\w+:)?recordData>/).slice(1);
  for (const chunk of recordData) {
    const body = chunk.split(/<\/(?:\w+:)?recordData>/)[0];
    const record: MarcRecord = { control: {}, fields: [] };
    for (const match of body.matchAll(
      /<(?:\w+:)?controlfield([^>]*)>([\s\S]*?)<\/(?:\w+:)?controlfield>/g,
    )) {
      const tag = attributes(match[1]).tag;
      if (tag) record.control[tag] = xmlText(match[2]);
    }
    for (const match of body.matchAll(
      /<(?:\w+:)?datafield([^>]*)>([\s\S]*?)<\/(?:\w+:)?datafield>/g,
    )) {
      const attrs = attributes(match[1]);
      const subfields: Array<[string, string]> = [];
      for (const sub of match[2].matchAll(
        /<(?:\w+:)?subfield([^>]*)>([\s\S]*?)<\/(?:\w+:)?subfield>/g,
      )) {
        subfields.push([attributes(sub[1]).code || "", xmlText(sub[2])]);
      }
      record.fields.push({
        tag: attrs.tag || "",
        ind1: attrs.ind1 || " ",
        ind2: attrs.ind2 || " ",
        subfields,
      });
    }
    if (record.fields.length || Object.keys(record.control).length) {
      records.push(record);
    }
  }
  return records;
}

export function recordCount(xml: string): number {
  const match = /<(?:\w+:)?numberOfRecords>(\d+)</.exec(xml);
  return match ? Number(match[1]) : 0;
}

const fieldsOf = (record: MarcRecord, tag: string) =>
  record.fields.filter((field) => field.tag === tag);
const sub = (field: Field | undefined, code: string): string =>
  field?.subfields.find(([c]) => c === code)?.[1] ?? "";
const subs = (field: Field, code: string): string[] =>
  field.subfields.filter(([c]) => c === code).map(([, value]) => value);

/** A catalogue's value without its closing ISBD punctuation or brackets. */
export function tidy(value: string): string {
  return value
    .replace(/\s*[/:;,=.]\s*$/, "")
    .replace(/^\[(.*)\]$/, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * "Clarke, Susanna" → "Susanna Clarke"; a name already in order stays. The
 * full stop of an initial ("J. K.") stays too.
 */
export function personName(value: string): string {
  const name = value
    .replace(/\s*[,;:/=]+\s*$/, "")
    .replace(/(\p{L}{2,})\.$/u, "$1")
    .replace(/^\[(.*)\]$/, "$1")
    .replace(/\s*\(.*\)$/, "")
    .replace(/\s+/g, " ")
    .trim();
  const match = /^([^,]+),\s*(.+)$/.exec(name);
  return match ? `${match[2].trim()} ${match[1].trim()}` : name;
}

/** A page count from a physical description ("270 páginas", "1 vol. (322 p.)", "335 S."). */
export function pageCount(extent: string): string {
  const match =
    /(\d+)\s*(?:p\b|p\.|pp\.?|pág|páginas|pages|S\.|Seiten|ff?\.)/i.exec(
      extent || "",
    );
  return match ? match[1] : "";
}

/**
 * The translators a statement of responsibility names: "traducción del
 * inglés de Antonio Padilla Esteban", "[traductora, Alicia Dellepiane]",
 * "traduit de l'anglais par Jean-François Ménard", "Aus dem Engl. von Klaus
 * Fritz".
 */
export function translatorsInStatement(statement: string): string[] {
  const text = (statement || "").replace(/[[\]]/g, "");
  // Language names are lower case in Spanish, French and Italian, which
  // tells "traducción del inglés de X" from "traducción de Ana Pérez".
  const patterns = [
    /(?:[Tt]raducci[oó]n|[Tt]raducid[oa]|[Tt]rad\.|[Tt]raductora?|[Tt]raductores|[Vv]ersi[oó]n)(?:\s+(?:del?|de la|al)\s+[a-záéíóúñ]+\.?)?(?:\s+(?:de|por|,))?[\s,:]+([^;.]+)/,
    /(?:[Tt]raduit|[Tt]raduction|[Tt]rad\.)(?:\s+(?:de|du)\s+l?'?[a-zéèêàçî]+\.?)?\s+(?:par|de)\s+([^;.]+)/,
    /(?:[Aa]us\s+dem\s+[\wäöüß]+\.?(?:\s+[\wäöüß]+\.?)?\s+(?:übersetzt\s+)?von|[Üü]bersetzt\s+von|[Üü]bers\.\s+von|[Dd]eutsch\s+von)\s+([^;.]+)/,
    /(?:[Tt]ranslated(?:\s+from\s+the\s+\w+)?\s+by|[Tt]ranslation\s+by)\s+([^;.]+)/,
    /(?:[Tt]raduzione\s+di|[Tt]radotto\s+da)\s+([^;.]+)/,
  ];
  for (const pattern of patterns) {
    const match = pattern.exec(text);
    if (match) {
      return match[1]
        .split(/\s*(?:,|\by\b|\bet\b|\bund\b|\band\b|\be\b)\s*/)
        .map((name) => tidy(name))
        .filter((name) => /\p{Lu}/u.test(name) && name.length > 2);
    }
  }
  return [];
}

function relatorIsTranslator(field: Field): boolean {
  const codes = [...subs(field, "4"), ...subs(field, "e")].map((value) =>
    value.toLowerCase(),
  );
  return codes.some(
    (code) =>
      code === "trl" ||
      code === "730" ||
      /^(tr\.?|trad\.?|traductor|traductora|traducción|translator|übersetzer|übersetzerin|traducteur|traductrice)$/.test(
        code.replace(/[.,]$/, ""),
      ),
  );
}

function relatorIsNarrator(field: Field): boolean {
  return [...subs(field, "4"), ...subs(field, "e")].some((value) =>
    /^(nrt|narrador|narradora|narrator|sprecher|sprecherin)\b/i.test(value),
  );
}

function relatorIsAuthor(field: Field): boolean {
  const codes = [...subs(field, "4"), ...subs(field, "e")];
  if (codes.length === 0) return false;
  return codes.some((value) =>
    /^(aut|070|autor|autora|author|verfasser|verfasserin|auteur)\b/i.test(
      value,
    ),
  );
}

function isbnsOf(values: string[]): { isbn13: string; isbn10: string } {
  let isbn13 = "";
  let isbn10 = "";
  for (const value of values) {
    const isbn = normalizeIsbn(value.split(/\s/)[0]);
    if (isbn.length === 13 && !isbn13) isbn13 = isbn;
    if (isbn.length === 10 && !isbn10) isbn10 = isbn;
  }
  if (!isbn13 && isbn10) isbn13 = toIsbn13(isbn10);
  if (!isbn10 && isbn13) isbn10 = toIsbn10(isbn13);
  return { isbn13, isbn10 };
}

function emptyBook(): Book {
  return { title: "", author: "", authors: [], coverUrl: "", link: "" };
}

function coverFor(isbn13: string): string {
  // Open Library answers 404 instead of a blank image when it has no cover.
  return isbn13
    ? `https://covers.openlibrary.org/b/isbn/${isbn13}-L.jpg?default=false`
    : "";
}

function joinUnique(values: string[], separator = ", "): string {
  return [...new Set(values.map((value) => tidy(value)).filter(Boolean))].join(
    separator,
  );
}

/** A MARC 21 record (BNE, DNB) as a Book. */
export function bookFromMarc21(record: MarcRecord, catalogue: Catalogue): Book {
  const book = emptyBook();
  const id = record.control["001"] || "";
  const f245 = fieldsOf(record, "245")[0];
  book.title = tidy(sub(f245, "a"));
  book.subtitle = tidy(sub(f245, "b"));
  const statement = sub(f245, "c");

  const people = [...fieldsOf(record, "100"), ...fieldsOf(record, "700")];
  const authors = [
    ...fieldsOf(record, "100").map((field) => personName(sub(field, "a"))),
    ...fieldsOf(record, "700")
      .filter((field) => !sub(field, "t") && relatorIsAuthor(field))
      .map((field) => personName(sub(field, "a"))),
  ].filter(Boolean);
  book.authors = [...new Set(authors)];
  book.author = book.authors[0] || "";

  const translators = people
    .filter((field) => !sub(field, "t") && relatorIsTranslator(field))
    .map((field) => personName(sub(field, "a")));
  book.translator = joinUnique(
    translators.length ? translators : translatorsInStatement(statement),
  );
  book.narrator = joinUnique(
    people
      .filter((field) => relatorIsNarrator(field))
      .map((field) => personName(sub(field, "a"))),
  );

  const published =
    fieldsOf(record, "264").find((field) => field.ind2 === "1") ||
    fieldsOf(record, "260")[0];
  book.publisher = tidy(sub(published, "b"));
  book.publishDate = parseBookDate(
    sub(published, "c") || sub(fieldsOf(record, "264")[0], "c"),
  );
  const extent = sub(fieldsOf(record, "300")[0], "a");
  book.totalPage = pageCount(extent);

  const contentType = sub(fieldsOf(record, "336")[0], "a").toLowerCase();
  if (/palabra hablada|spoken word|gesprochenes wort/.test(contentType)) {
    book.format = "Audiobook";
  } else if (
    /recurso en línea|online resource|online-ressource/i.test(extent)
  ) {
    book.format = "Ebook";
  }

  const isbns = isbnsOf(
    fieldsOf(record, "020").flatMap((field) => subs(field, "a")),
  );
  book.isbn13 = isbns.isbn13;
  book.isbn10 = isbns.isbn10;
  book.isbn = isbns.isbn13 || isbns.isbn10;

  const f041 = fieldsOf(record, "041")[0];
  const control008 = record.control["008"] || "";
  book.language =
    marcLanguage(sub(f041, "a")) || marcLanguage(control008.slice(35, 38));
  book.originalLanguage = marcLanguage(sub(f041, "h"));

  // The original title of a translation: the uniform title (240), BNE's
  // "Traducción de:" note (594) or DNB's name and title entry (700 $t).
  const uniform = tidy(sub(fieldsOf(record, "240")[0], "a"));
  const note594 = fieldsOf(record, "594")
    .map((field) => sub(field, "a"))
    .find((text) => /^traducci[oó]n de:/i.test(text));
  const nameTitle = fieldsOf(record, "700")
    .map((field) => sub(field, "t"))
    .find(Boolean);
  if (book.originalLanguage || book.translator) {
    book.originalTitle = tidy(
      uniform ||
        (note594 ? note594.replace(/^traducci[oó]n de:\s*/i, "") : "") ||
        nameTitle ||
        "",
    );
  }

  // A catalogue's series statement (490) is mostly the publisher's
  // collection ("Narrativa", "Folio junior ; 899"), not a story's series, so
  // it is left out of {{series}}.

  book.categories = joinUnique(
    [...fieldsOf(record, "655"), ...fieldsOf(record, "650")].map((field) =>
      sub(field, "a"),
    ),
  );
  book.description = tidy(sub(fieldsOf(record, "520")[0], "a"));
  book.coverUrl = coverFor(book.isbn13);
  book.sourceProvider = catalogue;
  book.sourceId = id;
  book.link =
    catalogue === "bne"
      ? `https://catalogo.bne.es/discovery/fulldisplay?docid=alma${id}&vid=34BNE_INST:CATALOGO`
      : `https://d-nb.info/${id}`;
  book.previewLink = book.link;
  return book;
}

/** A UNIMARC record (BnF) as a Book. */
export function bookFromUnimarc(record: MarcRecord): Book {
  const book = emptyBook();
  const f200 = fieldsOf(record, "200")[0];
  book.title = tidy(sub(f200, "a"));
  book.subtitle = tidy(sub(f200, "e"));

  const name = (field: Field) =>
    tidy([sub(field, "b"), sub(field, "a")].filter(Boolean).join(" "));
  const authorFields = [...fieldsOf(record, "700"), ...fieldsOf(record, "701")];
  book.authors = [...new Set(authorFields.map(name).filter(Boolean))];
  book.author = book.authors[0] || "";

  const translators = fieldsOf(record, "702")
    .filter((field) => relatorIsTranslator(field))
    .map(name);
  book.translator = joinUnique(
    translators.length ? translators : translatorsInStatement(sub(f200, "g")),
  );

  const published = fieldsOf(record, "214")[0] || fieldsOf(record, "210")[0];
  book.publisher = tidy(sub(published, "c"));
  book.publishDate = parseBookDate(sub(published, "d"));
  book.totalPage = pageCount(sub(fieldsOf(record, "215")[0], "a"));

  const isbns = isbnsOf(
    fieldsOf(record, "010").flatMap((field) => subs(field, "a")),
  );
  book.isbn13 = isbns.isbn13;
  book.isbn10 = isbns.isbn10;
  book.isbn = isbns.isbn13 || isbns.isbn10;

  const f101 = fieldsOf(record, "101")[0];
  book.language = marcLanguage(sub(f101, "a"));
  book.originalLanguage = marcLanguage(sub(f101, "c"));
  // The title of the original (454), only on translations.
  book.originalTitle = tidy(sub(fieldsOf(record, "454")[0], "t"));

  // The series statement (225) is mostly the publisher's collection.

  book.categories = joinUnique(
    [...fieldsOf(record, "608"), ...fieldsOf(record, "606")].map((field) =>
      sub(field, "a"),
    ),
  );
  book.description = tidy(sub(fieldsOf(record, "330")[0], "a"));
  book.coverUrl = coverFor(book.isbn13);
  book.sourceProvider = "bnf";
  const ark = (record.control["003"] || "").replace(/^http:/, "https:");
  book.sourceId = ark.replace(/^.*\/ark:/, "ark:");
  book.link = ark;
  book.previewLink = ark;
  return book;
}

// ── Searching ───────────────────────────────────────────────────────────────

const SRU: Record<Catalogue, string> = {
  bne: "https://catalogo.bne.es/view/sru/34BNE_INST?version=1.2&operation=searchRetrieve&recordSchema=marcxml",
  bnf: "https://catalogue.bnf.fr/api/SRU?version=1.2&operation=searchRetrieve&recordSchema=unimarcxchange",
  dnb: "https://services.dnb.de/sru/dnb?version=1.1&operation=searchRetrieve&recordSchema=MARC21-xml",
};

/** The CQL that asks a catalogue for an ISBN or for some words. */
export function catalogueQuery(catalogue: Catalogue, query: string): string {
  const isbn = normalizeIsbn(query);
  const words = query.replace(/"/g, " ").replace(/\s+/g, " ").trim();
  if (isbn) {
    if (catalogue === "bne") return `alma.isbn=${isbn}`;
    if (catalogue === "bnf") return `bib.fuzzyISBN all "${isbn}"`;
    return `isbn=${isbn}`;
  }
  if (catalogue === "bne") return `alma.all_for_ui all "${words}"`;
  if (catalogue === "bnf") return `bib.anywhere all "${words}"`;
  return `woe all "${words}"`;
}

/** The books in a catalogue's SRU answer. */
export function parseCatalogueResults(
  catalogue: Catalogue,
  xml: string,
): Book[] {
  return readRecords(xml)
    .map((record) =>
      catalogue === "bnf"
        ? bookFromUnimarc(record)
        : bookFromMarc21(record, catalogue),
    )
    .filter((book) => book.title);
}

/** How much a record says, to pick the fullest of several for one ISBN. */
function richness(book: Book): number {
  return [
    book.author,
    book.publisher,
    book.publishDate,
    book.totalPage,
    book.translator,
    book.originalTitle,
    book.description,
    book.categories,
  ].filter(Boolean).length;
}

/**
 * The record for an ISBN among several (one ISBN can stand for the first
 * printing at one publisher and a later one at another): the one listing the
 * ISBN, saying most, latest first.
 */
export function pickRecordForIsbn(books: Book[], isbn: string): Book | null {
  const wanted = toIsbn13(normalizeIsbn(isbn));
  const listing = books.filter(
    (book) => !wanted || toIsbn13(book.isbn13 || book.isbn10 || "") === wanted,
  );
  const candidates = listing.length ? listing : books;
  if (candidates.length === 0) return null;
  return [...candidates].sort(
    (a, b) =>
      richness(b) - richness(a) ||
      (b.publishDate || "").localeCompare(a.publishDate || ""),
  )[0];
}

/** The catalogue searched by title: the one chosen, else the reader's country's. */
export function chosenCatalogue(setting: string, locale: string): Catalogue {
  return isCatalogue(setting) ? setting : catalogueForLocale(locale);
}

export class LibraryCatalogueApi implements BaseBooksApiImpl {
  constructor(private readonly catalogue: Catalogue) {}

  private async search(
    catalogue: Catalogue,
    query: string,
    maximum: number,
  ): Promise<Book[]> {
    const cql = catalogueQuery(catalogue, query);
    const res = await httpRequest(
      {
        url: `${SRU[catalogue]}&maximumRecords=${maximum}&query=${encodeURIComponent(cql)}`,
        method: "GET",
      },
      { providerId: catalogue, purpose: "search", cacheTtlMs: 600_000 },
    );
    return parseCatalogueResults(catalogue, res.text || "");
  }

  /**
   * The books matching a query: by title in this catalogue, or the edition
   * of an ISBN in the catalogue of the ISBN's country (a French ISBN in the
   * BnF's, whichever catalogue is chosen for titles).
   */
  async getByQuery(query: string): Promise<Book[]> {
    const isbn = normalizeIsbn(query);
    if (!isbn) return this.search(this.catalogue, query, 20);
    const record = await this.findEdition(isbn);
    return record ? [{ ...record, fromIsbnSearch: true }] : [];
  }

  /**
   * The record as it goes into a note. A catalogue has no covers, so the
   * cover is Open Library's for the ISBN: kept only when Open Library has
   * one, or a note in Remote cover mode would link to nothing.
   */
  async getBook(book: Book): Promise<Book> {
    if (!book.coverUrl) return book;
    try {
      const res = await httpRequest(
        { url: book.coverUrl, method: "HEAD" },
        {
          providerId: "openlibrary",
          purpose: "cover",
          cacheTtlMs: 3_600_000,
          acceptStatuses: [404],
        },
      );
      return res.status >= 200 && res.status < 400
        ? book
        : { ...book, coverUrl: "" };
    } catch {
      return { ...book, coverUrl: "" };
    }
  }

  /** The record of one edition, by its ISBN, or null. */
  async findEdition(isbn: string): Promise<Book | null> {
    if (!normalizeIsbn(isbn)) return null;
    const catalogue = catalogueForIsbn(isbn) || this.catalogue;
    return pickRecordForIsbn(await this.search(catalogue, isbn, 10), isbn);
  }
}
