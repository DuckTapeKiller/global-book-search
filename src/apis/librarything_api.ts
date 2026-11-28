import { Book } from "@models/book.model";
import { BaseBooksApiImpl } from "@apis/base_api";
import { httpRequest, ProviderBlockedError } from "@utils/http";
import { isbnFromQuery, normalizeIsbn, toIsbn13 } from "@utils/existing_note";
import { sameTitle } from "@utils/editions";
import {
  asRecord,
  getArray,
  getNumber,
  getPath,
  getProp,
  getString,
  getStringArray,
  toErrorMessage,
} from "@utils/json";

// LibraryThing's HTML pages and its REST/covers APIs all sit behind Cloudflare's
// JS challenge, which Obsidian's requestUrl cannot solve. Two endpoints are NOT
// challenged and together make a complete, Cloudflare-free provider:
//   • Talpa Search API (token-gated JSON)  → query → work_id + title + ISBNs
//   • The Wayback Machine (archive.org)     → work_id → archived work page (CK)
const TALPA_API = "https://www.librarything.com/api/talpa.php";
const WAYBACK_AVAIL = "https://archive.org/wayback/available";
// The archive's capture index: it answers when the availability lookup
// gives up.
const WAYBACK_CDX = "https://web.archive.org/cdx/search/cdx";
const LT_WORK = "https://www.librarything.com/work";
// Page count + publisher aren't on the work page (they're edition-specific);
// OpenLibrary resolves them from the ISBN Talpa returns (open, no Cloudflare).
const OPENLIBRARY_BOOKS = "https://openlibrary.org/api/books";
const OPENLIBRARY = "https://openlibrary.org";

// Reader locale (2-letter) → OpenLibrary language code (ISO 639-2/B). Used to
// surface the edition in the reader's language (e.g. "El proceso", not "The
// Trial"). "eng"/unknown means no localisation.
const OL_LANGUAGE: Record<string, string> = {
  es: "spa",
  fr: "fre",
  de: "ger",
  it: "ita",
  pt: "por",
  nl: "dut",
  ca: "cat",
  gl: "glg",
  eu: "baq",
  ru: "rus",
  ja: "jpn",
  zh: "chi",
  ko: "kor",
  pl: "pol",
  sv: "swe",
  da: "dan",
  no: "nor",
  fi: "fin",
  tr: "tur",
  cs: "cze",
  el: "gre",
  he: "heb",
  ar: "ara",
  en: "eng",
};

const USER_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36";

// The Wayback Machine serves LibraryThing's English locale, where Common
// Knowledge rows are plain `<dt>Label</dt><dd>value</dd>` pairs. Map the stable
// English labels onto Book fields.
export const CK_FIELD_BY_LABEL: Record<string, keyof Book> = {
  "canonical title": "title",
  "original title": "originalTitle",
  "original publication date": "publishDate",
  "people/characters": "characters",
  "important places": "places",
  "important events": "events",
  "first words": "firstWords",
  "last words": "lastWords",
  quotations: "quotes",
  dedication: "dedication",
  blurbers: "blurbers",
  "original language": "originalLanguage",
  "related movies": "relatedMovies",
};

// Pages archived before LibraryThing's 2024 redesign keep Common Knowledge in
// `fwikiField` cells named by field, one `fwikiAtomicValue` per value.
export const CK_FIELD_BY_NAME: Record<string, keyof Book> = {
  canonicaltitle: "title",
  originaltitle: "originalTitle",
  originalpublicationdate: "publishDate",
  characternames: "characters",
  placesmentioned: "places",
  events: "events",
  firstwords: "firstWords",
  lastwords: "lastWords",
  quotations: "quotes",
  dedication: "dedication",
  blurbers: "blurbers",
  originallanguage: "originalLanguage",
  movies: "relatedMovies",
};

/**
 * Fields that are lists of names, whose values are joined with "; " as
 * LibraryThing writes them. The others are passages (several first words in
 * different translations, several quotations), joined with " | " so each
 * stays whole.
 */
const CK_LIST_FIELDS = new Set<keyof Book>([
  "characters",
  "places",
  "events",
  "blurbers",
  "relatedMovies",
]);

/** What separates the values of a passage field such as `{{quotes}}`. */
export const CK_PASSAGE_SEPARATOR = " | ";

const NAMED_ENTITIES: Record<string, string> = {
  agrave: "à",
  aacute: "á",
  acirc: "â",
  atilde: "ã",
  auml: "ä",
  aring: "å",
  ccedil: "ç",
  egrave: "è",
  eacute: "é",
  ecirc: "ê",
  euml: "ë",
  igrave: "ì",
  iacute: "í",
  icirc: "î",
  iuml: "ï",
  ntilde: "ñ",
  ograve: "ò",
  oacute: "ó",
  ocirc: "ô",
  otilde: "õ",
  ouml: "ö",
  oslash: "ø",
  ugrave: "ù",
  uacute: "ú",
  ucirc: "û",
  uuml: "ü",
  yacute: "ý",
  szlig: "ß",
  ndash: "–",
  mdash: "—",
  hellip: "…",
  rsquo: "’",
  lsquo: "‘",
  ldquo: "“",
  rdquo: "”",
  thinsp: " ",
};

function decodeEntities(value: string): string {
  return value
    .replace(/&#x([0-9a-f]+);/gi, (_, h: string) =>
      String.fromCodePoint(parseInt(h, 16)),
    )
    .replace(/&#(\d+);/g, (_, d: string) =>
      String.fromCodePoint(parseInt(d, 10)),
    )
    .replace(/&([a-z]+);/gi, (whole, name: string) => {
      const lower = name.toLowerCase();
      if (lower === "amp") return "&";
      if (lower === "quot") return '"';
      if (lower === "apos") return "'";
      if (lower === "lt") return "<";
      if (lower === "gt") return ">";
      if (lower === "nbsp") return " ";
      return NAMED_ENTITIES[lower] ?? whole;
    });
}

/**
 * Strip all tags from an HTML fragment and return clean, collapsed text. A
 * tag ends at the first `>` outside quotes: LibraryThing puts markup inside
 * some attributes (a related movie's link holds its own year links).
 */
export function stripTags(html: string): string {
  return decodeEntities(html.replace(/<(?:[^>"']|"[^"]*"|'[^']*')*>/g, " "))
    .replace(/\s+/g, " ")
    .replace(/\s+([;,.:!?])/g, "$1")
    .trim();
}

/**
 * One Common Knowledge value as text. Spoiler prompts ("Click to show") and
 * the "… show all" break in a long value go, and the hidden rest is joined
 * back without a gap ("there are a" + "lso visions"). Year links after a
 * date or an event go too ("1983 (English translation) (English
 * translation)"), except for movies, where the year is all they say:
 * "Le procès (1962 | IMDb)" becomes "Le procès (1962)".
 */
function ckValueText(html: string, field: keyof Book): string {
  let value = html
    .replace(/<span[^>]*class=["']note["'][^>]*>[\s\S]*?<\/span>/gi, "")
    .replace(/<a[^>]*showHiddenfieldcontent[^>]*>[\s\S]*?<\/a>/gi, "")
    .replace(/<span[^>]*class=["']hid["'][^>]*>/gi, "");
  if (field !== "relatedMovies") {
    value = value.replace(
      /<span[^>]*class=["']fwikiAutoLinks["'][^>]*>[\s\S]*?<\/span>/gi,
      "",
    );
  }
  let text = stripTags(value);
  if (field === "relatedMovies") {
    text = text
      .replace(/\(\s*(\d{4})\s*[|∙·]\s*IMDb\s*\)/gi, "($1)")
      .replace(/\(\s*IMDb\s*\)/gi, "")
      .replace(/\s+([;,])/g, "$1")
      .trim();
  }
  return text;
}

/** Several values of one field as one string (see `CK_LIST_FIELDS`). */
function joinCkValues(values: string[], field: keyof Book): string {
  const kept = values.map((v) => v.trim()).filter(Boolean);
  return kept.join(CK_LIST_FIELDS.has(field) ? "; " : CK_PASSAGE_SEPARATOR);
}

function metaContent(html: string, property: string): string {
  const re = new RegExp(
    `<meta[^>]+property=["']${property}["'][^>]+content=["']([^"']*)["']`,
    "i",
  );
  const m = html.match(re);
  return m ? decodeEntities(m[1]) : "";
}

/**
 * Parse a work page's Common Knowledge into Book fields. Pages from after
 * LibraryThing's 2024 redesign hold it in a `<dl>` with English labels; older
 * ones, which are all the Wayback Machine has of many books, in `fwikiField`
 * cells. Both are read.
 */
export function parseCommonKnowledge(
  html: string,
): Partial<Record<keyof Book, string>> {
  const idx = html.indexOf("newwork_ck_table");
  if (idx === -1) return parseLegacyCommonKnowledge(html);
  const out: Partial<Record<keyof Book, string>> = {};
  const dl = html.slice(idx).match(/<dl[^>]*>([\s\S]*?)<\/dl>/i);
  if (!dl) return out;

  const rowRe = /<dt>([\s\S]*?)<\/dt>\s*<dd[^>]*>([\s\S]*?)<\/dd>/gi;
  let m: RegExpExecArray | null;
  while ((m = rowRe.exec(dl[1])) !== null) {
    const label = stripTags(m[1]).replace(/\*+$/, "").trim().toLowerCase();
    const field = CK_FIELD_BY_LABEL[label];
    if (!field || out[field]) continue;
    // Several values of a row are separated by rules.
    const value = joinCkValues(
      m[2].split(/<hr\s*\/?>/i).map((part) => ckValueText(part, field)),
      field,
    );
    if (value) out[field] = value;
  }
  return out;
}

/** Common Knowledge as pages archived before the 2024 redesign hold it. */
export function parseLegacyCommonKnowledge(
  html: string,
): Partial<Record<keyof Book, string>> {
  const out: Partial<Record<keyof Book, string>> = {};
  const cellRe =
    /<td class=['"]fwikiField[^'"]*['"][^>]*?fieldName\s*=\s*['"]([^'"]+)['"][^>]*>([\s\S]*?)<td class=['"]fwikiItemControls['"]/gi;
  let m: RegExpExecArray | null;
  while ((m = cellRe.exec(html)) !== null) {
    const field = CK_FIELD_BY_NAME[m[1].toLowerCase()];
    if (!field || out[field]) continue;
    const values = [
      ...m[2].matchAll(
        /<div class=["']fwikiAtomicValue["'][^>]*>([\s\S]*?)<\/div>/gi,
      ),
    ].map((v) => ckValueText(v[1], field));
    const value = joinCkValues(values, field);
    if (value) out[field] = value;
  }
  return out;
}

/** Whether a work page has a Common Knowledge section in either layout. */
export function hasCommonKnowledge(html: string): boolean {
  return /newwork_ck_table|class=['"]fwikiField/.test(html);
}

/** Genres from the Classifications section. */
export function parseGenres(html: string): string {
  const idx = html.indexOf("section_classification");
  if (idx === -1) return "";
  const region = html.slice(idx, idx + 4000);
  const genres: string[] = [];
  const re = /<a href="\/genre\/[^"]*"[^>]*>([^<]+)<\/a>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(region)) !== null) {
    const g = decodeEntities(m[1]).trim();
    if (g && !genres.includes(g)) genres.push(g);
  }
  return genres.join(", ");
}

/** Primary author from the author-info section. */
export function parseAuthor(html: string): string {
  const m = html.match(/<div class="ais_aname"><a [^>]*>([^<]+)<\/a>/i);
  return m ? decodeEntities(m[1]).trim() : "";
}

function emptyBook(): Book {
  return { title: "", author: "", authors: [], coverUrl: "", link: "" };
}

/** Build a Book from one archived LibraryThing work page. */
export function parseWorkPage(html: string, link: string): Book {
  const book = emptyBook();
  book.link = link;
  book.previewLink = link;

  const ck = parseCommonKnowledge(html);
  Object.assign(book as unknown as Record<string, unknown>, ck);
  if (book.publishDate) {
    const year = book.publishDate.match(/\d{4}/);
    if (year) book.publishDate = year[0];
  }

  const author = parseAuthor(html);
  if (author) {
    book.author = author;
    book.authors = [author];
  }

  const genres = parseGenres(html);
  if (genres) {
    book.categories = genres;
    book.category = genres.split(",")[0].trim();
  }

  if (!book.title) {
    const t = metaContent(html, "og:title").replace(/\s+by\s+.+$/i, "");
    if (t) book.title = t.trim();
  }
  return book;
}

/**
 * Talpa answering with an error instead of results, as an error to show the
 * user (a token LibraryThing does not know, the day's 50 free searches used
 * up), or null when it answered with results.
 */
export function talpaRefusal(json: unknown): ProviderBlockedError | null {
  const error = getPath(json, ["error"]);
  if (error === undefined || error === null) return null;
  const code = getNumber(getProp(error, "code"));
  const wording = getString(getProp(error, "wording"));
  const message =
    code === 2
      ? "LibraryThing did not accept your API token (it does not exist or was deleted). Copy it again from librarything.com/developer/tokens, signed in to your LibraryThing account, and paste it under Settings → Global Book Search → Sources → LibraryThing."
      : code === 101
        ? "LibraryThing's free API token allows 50 searches a day, and today's are used up. Try again tomorrow."
        : code === 102
          ? "LibraryThing allows one search a second. Wait a moment and search again."
          : `LibraryThing could not search (${wording || `error ${code ?? "unknown"}`}).`;
  return new ProviderBlockedError("librarything", 200, 0, {
    message,
    shortReason:
      code === 2 ? "token refused" : code === 101 ? "daily limit" : "busy",
  });
}

/**
 * Map a Talpa Search JSON payload into Book stubs (title + work_id + ISBN).
 * For a search by ISBN (`isbn13`), only works that list that ISBN are kept,
 * and the book takes that ISBN: Talpa searches the number as text and can
 * rank another book first (Baudelaire's Selected Poems for Penguin's Crime
 * and Punishment, 9780140449136), whose Common Knowledge would then fill the
 * note.
 */
export function parseTalpaResults(json: unknown, isbn13 = ""): Book[] {
  return parseTalpaWorks(json, isbn13).map((work) => work.book);
}

/**
 * Talpa's works as Book stubs, each with the ISBNs Talpa lists for it (a
 * sample of five, not all of the work's editions).
 */
export function parseTalpaWorks(
  json: unknown,
  isbn13 = "",
): Array<{ book: Book; isbns: string[] }> {
  const list = getArray(getPath(json, ["response", "resultlist"]));
  const works: Array<{ book: Book; isbns: string[] }> = [];
  for (const item of list) {
    const rec = asRecord(item);
    const id = getNumber(rec.work_id);
    if (!id) continue;
    const workId = String(id);
    const isbns = getStringArray(rec.isbns);
    if (isbn13 && !isbns.includes(isbn13)) continue;
    const book = emptyBook();
    book.title = decodeEntities(getString(rec.title));
    book.sourceProvider = "librarything";
    book.sourceId = workId;
    book.link = `${LT_WORK}/${workId}`;
    book.previewLink = book.link;
    if (isbns.length) book.workIsbns = isbns;
    const isbn = isbn13 || isbns[0];
    if (isbn13) book.fromIsbnSearch = true;
    if (isbn) {
      book.isbn13 = isbn;
      book.isbn = isbn;
      book.coverUrl = `https://covers.openlibrary.org/b/isbn/${isbn}-L.jpg`;
    }
    works.push({ book, isbns });
  }
  return works;
}

/**
 * The work, among Talpa's answer to a search by title and author, that a book
 * another source found belongs to: the one listing its ISBN, else the first
 * with the same title. The stub takes the book's ISBN, so its edition is the
 * one read.
 */
export function pickTalpaWork(
  json: unknown,
  title: string,
  isbn: string,
): Book | null {
  const isbn13 = toIsbn13(normalizeIsbn(isbn));
  const works = parseTalpaWorks(json);
  const work =
    (isbn13 && works.find((w) => w.isbns.includes(isbn13))) ||
    works.find((w) => sameTitle(w.book.title, title));
  if (!work) return null;
  if (!isbn13) return work.book;
  return {
    ...work.book,
    isbn13,
    isbn: isbn13,
    coverUrl: `https://covers.openlibrary.org/b/isbn/${isbn13}-L.jpg`,
    fromIsbnSearch: true,
  };
}

export interface OpenLibraryExtra {
  author?: string;
  totalPage?: number;
  publisher?: string;
  publishDate?: string;
  categories?: string;
  subtitle?: string;
  workKey?: string;
}

/**
 * Core metadata + the OpenLibrary work key from a `jscmd=details` payload
 * (one call serves both the reliable fields and localisation).
 */
export function parseOpenLibraryData(
  json: unknown,
  isbn: string,
): OpenLibraryExtra {
  const details = asRecord(getPath(json, [`ISBN:${isbn}`, "details"]));
  const out: OpenLibraryExtra = {};

  const authors = getArray(details.authors);
  if (authors.length) {
    const name = getString(getPath(authors[0], ["name"]));
    if (name) out.author = name;
  }
  const pages = getNumber(details.number_of_pages);
  if (pages) out.totalPage = pages;
  // In jscmd=details, publishers + subjects are plain strings.
  const publishers = getStringArray(details.publishers);
  if (publishers.length) out.publisher = publishers[0];
  const publishDate = getString(details.publish_date);
  if (publishDate) out.publishDate = publishDate;
  const subjects = getStringArray(details.subjects);
  if (subjects.length) out.categories = subjects.slice(0, 5).join(", ");
  const subtitle = getString(details.subtitle);
  if (subtitle) out.subtitle = subtitle;
  const works = getArray(details.works);
  if (works.length) {
    const key = getString(getPath(works[0], ["key"]));
    if (key) out.workKey = key;
  }
  return out;
}

export interface LocalizedEdition {
  title?: string;
  totalPage?: number;
  publisher?: string;
  isbn13?: string;
  coverUrl?: string;
}

/** Pick the best edition in `lang` from an OpenLibrary work-editions payload. */
export function pickLocalizedEdition(
  json: unknown,
  lang: string,
): LocalizedEdition | null {
  const entries = getArray(getPath(json, ["entries"])).map(asRecord);
  const inLang = entries.filter((e) =>
    getArray(e.languages).some(
      (l) => getString(getPath(l, ["key"])) === `/languages/${lang}`,
    ),
  );
  if (!inLang.length) return null;

  const hasIsbn = (e: Record<string, unknown>) =>
    getStringArray(e.isbn_13).length > 0 ||
    getStringArray(e.isbn_10).length > 0;
  const realPublisher = (e: Record<string, unknown>) =>
    !/independent/i.test(getStringArray(e.publishers)[0] || "");

  // Prefer an edition with pages + ISBN + a real publisher; degrade gracefully.
  const best =
    inLang.find(
      (e) => getNumber(e.number_of_pages) && hasIsbn(e) && realPublisher(e),
    ) ||
    inLang.find((e) => getNumber(e.number_of_pages) && hasIsbn(e)) ||
    inLang.find((e) => hasIsbn(e)) ||
    inLang[0];

  const out: LocalizedEdition = {};
  const title = getString(best.title);
  if (title) out.title = title;
  const pages = getNumber(best.number_of_pages);
  if (pages) out.totalPage = pages;
  const publisher = getStringArray(best.publishers)[0];
  if (publisher) out.publisher = publisher;
  const isbn =
    getStringArray(best.isbn_13)[0] || getStringArray(best.isbn_10)[0];
  if (isbn) out.isbn13 = isbn;
  const coverId = getNumber(getArray(getPath(best, ["covers"]))[0]);
  if (coverId) {
    out.coverUrl = `https://covers.openlibrary.org/b/id/${coverId}-L.jpg`;
  }
  return out;
}

/** Copy only defined, non-empty values onto the target Book. */
function applyDefined(target: Book, fields: Record<string, unknown>): void {
  const t = target as unknown as Record<string, unknown>;
  for (const [key, value] of Object.entries(fields)) {
    if (value !== undefined && value !== null && value !== "") t[key] = value;
  }
}

function yearOf(value: string): string {
  return value.match(/\d{4}/)?.[0] ?? value;
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/**
 * The newest capture's timestamp in a CDX answer (`output=json`): a header
 * row, then one row per capture, oldest first.
 */
export function newestCdxTimestamp(json: unknown): string {
  const rows = getArray(json);
  for (let i = rows.length - 1; i >= 1; i--) {
    const stamp = getString(getArray(rows[i])[0]);
    if (/^\d{14}$/.test(stamp)) return stamp;
  }
  return "";
}

/** Words for the HTTP status the Wayback Machine answered with. */
function waybackStatusProblem(status: number): string {
  return status === 429
    ? "the Wayback Machine is limiting requests (HTTP 429); try again in a few minutes"
    : `the Wayback Machine answered HTTP ${status}`;
}

/**
 * The newest archived copy of a LibraryThing work page, or why there is none
 * to read: no copy, a Wayback error, or a copy without Common Knowledge.
 * LibraryThing's own pages refuse automated requests, so the archive is the
 * only way to its Common Knowledge.
 */
export async function fetchArchivedWorkPage(
  id: string,
): Promise<{ html: string; timestamp: string; problem: string }> {
  // Never cached: the lookup often answers "no copy" because it timed out
  // itself ({"archived_snapshots": {}, "error": {"code": "timeout"}}), and a
  // cached answer would keep the book without Common Knowledge.
  const availRes = await httpRequest(
    {
      url: `${WAYBACK_AVAIL}?url=${encodeURIComponent(
        `librarything.com/work/${id}`,
      )}`,
      method: "GET",
    },
    {
      providerId: "librarything",
      purpose: "wayback-lookup",
      bypassCache: true,
    },
  );
  let timestamp =
    availRes.status === 200
      ? getString(
          getPath(parseJson(availRes.text || ""), [
            "archived_snapshots",
            "closest",
            "timestamp",
          ]),
        )
      : "";
  if (!timestamp) {
    // The capture index answers when the lookup does not.
    const cdxRes = await httpRequest(
      {
        url: `${WAYBACK_CDX}?url=${encodeURIComponent(
          `librarything.com/work/${id}`,
        )}&filter=statuscode:200&fl=timestamp&output=json&limit=-1`,
        method: "GET",
      },
      {
        providerId: "librarything",
        purpose: "wayback-cdx",
        bypassCache: true,
      },
    );
    if (cdxRes.status === 200) {
      timestamp = newestCdxTimestamp(parseJson(cdxRes.text || ""));
    } else if (availRes.status !== 200) {
      return {
        html: "",
        timestamp: "",
        problem: waybackStatusProblem(availRes.status),
      };
    }
  }
  if (!timestamp) {
    return {
      html: "",
      timestamp: "",
      problem:
        "the Wayback Machine has no copy of this book's LibraryThing page",
    };
  }

  // `id_` returns the original (un-rewritten) page bytes.
  const res = await httpRequest(
    {
      url: `https://web.archive.org/web/${timestamp}id_/https://www.librarything.com/work/${id}`,
      method: "GET",
      headers: { "User-Agent": USER_AGENT },
    },
    { providerId: "librarything", purpose: "wayback-work" },
  );
  if (res.status !== 200) {
    return { html: "", timestamp, problem: waybackStatusProblem(res.status) };
  }
  const html = res.text || "";
  if (!hasCommonKnowledge(html)) {
    return {
      html,
      timestamp,
      problem: `the Wayback Machine's copy of this book's LibraryThing page (${timestamp.slice(0, 8)}) has no Common Knowledge`,
    };
  }
  return { html, timestamp, problem: "" };
}

export class LibraryThingApi implements BaseBooksApiImpl {
  // OpenLibrary language code to prefer, or "" for English/no localisation.
  private readonly olLanguage: string;

  /**
   * Why the last `getBook` got no Common Knowledge (first words, quotations,
   * dedication…), or "" when it did. The note is made either way; this is
   * what the user is told.
   */
  commonKnowledgeProblem = "";

  constructor(
    private readonly apiToken: string,
    locale = "en",
  ) {
    const code = OL_LANGUAGE[(locale || "en").slice(0, 2).toLowerCase()];
    this.olLanguage = code && code !== "eng" ? code : "";
  }

  private get token(): string {
    return (this.apiToken || "").trim();
  }

  /** Talpa's answer to a search, or its refusal thrown as an error. */
  private async searchTalpa(query: string): Promise<unknown> {
    const url = `${TALPA_API}?search=${encodeURIComponent(
      query,
    )}&token=${encodeURIComponent(this.token)}&limit=20`;
    const res = await httpRequest(
      { url, method: "GET", headers: { "User-Agent": USER_AGENT } },
      { providerId: "librarything", purpose: "search" },
    );
    const json = parseJson(res.text || "");
    const refusal = talpaRefusal(json);
    if (refusal) throw refusal;
    return json;
  }

  /**
   * The LibraryThing work of a book another source found (global search).
   * Talpa matches words, not ISBNs: asked for 9781400079278 (Kafka on the
   * Shore) it answers 1Q84 and a cookery book. So it is asked for the title
   * and author, and only a work listing the ISBN or with the same title is
   * taken; never another book.
   */
  async findWork(book: Book, isbn: string): Promise<Book | null> {
    if (!this.token || !book.title) return null;
    const json = await this.searchTalpa(
      `${book.title} ${book.author || ""}`.trim(),
    );
    return pickTalpaWork(json, book.title, isbn);
  }

  async getByQuery(query: string): Promise<Book[]> {
    if (!this.token) return [];
    try {
      const json = await this.searchTalpa(query);
      return parseTalpaResults(json, toIsbn13(isbnFromQuery(query)));
    } catch (error) {
      // A refused token or a used-up day is news, not an empty result.
      if (error instanceof ProviderBlockedError) throw error;
      console.warn("LibraryThing (Talpa) search error", error);
      return [];
    }
  }

  async getBook(book: Book): Promise<Book> {
    this.commonKnowledgeProblem = "";
    const id = book.sourceId;
    if (!id) return book;
    const isbn = book.isbn13 || book.isbn || "";
    try {
      // Wayback runs in parallel (it's a different host — archive.org). The
      // OpenLibrary calls are sequenced to respect OL's ~1 req/sec limit;
      // firing them together gets one of them throttled.
      const waybackPromise = this.fetchWaybackWork(id, book.link);
      const ol = await this.fetchOpenLibrary(isbn);
      // A search by ISBN wants that edition, never one in another language.
      const localized =
        ol.workKey && !book.fromIsbnSearch
          ? await this.fetchLocalizedEdition(ol.workKey)
          : null;
      const wayback = await waybackPromise;

      const result: Book = { ...book };

      // 1. Reliable ISBN-based English core metadata.
      applyDefined(result, {
        author: ol.author,
        totalPage: ol.totalPage,
        publisher: ol.publisher,
        publishDate: ol.publishDate ? yearOf(ol.publishDate) : undefined,
        categories: ol.categories,
        subtitle: ol.subtitle,
      });
      if (ol.author) result.authors = [ol.author];

      // 2. LibraryThing canonical author/genres, original publication date, and
      // unique Common Knowledge. The canonical English title is only used when
      // we are NOT showing a localised edition.
      if (wayback) {
        applyDefined(result, {
          author: wayback.author,
          publishDate: wayback.publishDate,
          categories: wayback.categories,
          originalTitle: wayback.originalTitle,
          originalLanguage: wayback.originalLanguage,
          characters: wayback.characters,
          places: wayback.places,
          events: wayback.events,
          firstWords: wayback.firstWords,
          lastWords: wayback.lastWords,
          quotes: wayback.quotes,
          dedication: wayback.dedication,
          blurbers: wayback.blurbers,
          relatedMovies: wayback.relatedMovies,
        });
        if (wayback.author) result.authors = wayback.authors;
        if (!localized) applyDefined(result, { title: wayback.title });
      }

      // 3. Localised edition wins for the edition-specific display fields.
      if (localized) {
        applyDefined(result, {
          title: localized.title,
          totalPage: localized.totalPage,
          publisher: localized.publisher,
          isbn13: localized.isbn13,
          isbn: localized.isbn13,
          coverUrl: localized.coverUrl,
        });
      }

      if (result.categories) {
        result.category = result.categories.split(",")[0].trim();
      }
      result.sourceProvider = "librarything";
      result.sourceId = id;
      return result;
    } catch (error) {
      console.warn("LibraryThing getBook error", error);
      return book;
    }
  }

  private async fetchWaybackWork(
    id: string,
    link: string,
  ): Promise<Book | null> {
    // Self-contained: archive.org can be flaky, so a failure here must not
    // reject the parallel OpenLibrary fetch — return null and keep going.
    try {
      const page = await fetchArchivedWorkPage(id);
      this.commonKnowledgeProblem = page.problem;
      return page.html
        ? parseWorkPage(page.html, link || `${LT_WORK}/${id}`)
        : null;
    } catch (error) {
      console.warn("LibraryThing Wayback fetch failed", error);
      this.commonKnowledgeProblem = `the Wayback Machine could not be reached (${toErrorMessage(error)})`;
      return null;
    }
  }

  private async fetchOpenLibrary(isbn: string): Promise<OpenLibraryExtra> {
    if (!isbn) return {};
    try {
      const res = await httpRequest(
        {
          url: `${OPENLIBRARY_BOOKS}?bibkeys=ISBN:${encodeURIComponent(
            isbn,
          )}&format=json&jscmd=details`,
          method: "GET",
        },
        { providerId: "librarything", purpose: "openlibrary-isbn" },
      );
      return parseOpenLibraryData(parseJson(res.text || ""), isbn);
    } catch {
      return {};
    }
  }

  private async fetchLocalizedEdition(
    workKey: string,
  ): Promise<LocalizedEdition | null> {
    if (!this.olLanguage || !workKey) return null;
    try {
      // Work → editions → best edition in the reader's language.
      const res = await httpRequest(
        {
          url: `${OPENLIBRARY}${workKey}/editions.json?limit=500`,
          method: "GET",
        },
        { providerId: "librarything", purpose: "openlibrary-editions" },
      );
      return pickLocalizedEdition(parseJson(res.text || ""), this.olLanguage);
    } catch {
      return null;
    }
  }
}

// Diagnostic: reports whether Talpa search (token) and the Wayback detail
// fetch are reachable. Surfaced via a command since requestUrl traffic never
// appears in DevTools.
export async function probeLibraryThing(apiToken?: string): Promise<string> {
  const token = (apiToken || "").trim();
  const lines: string[] = [];

  if (!token) {
    lines.push(
      "Talpa search: no key set (Settings → Global Book Search → Sources → LibraryThing).",
    );
  } else {
    try {
      const res = await httpRequest(
        {
          url: `${TALPA_API}?search=the+trial&token=${encodeURIComponent(
            token,
          )}&limit=3`,
          method: "GET",
          headers: { "User-Agent": USER_AGENT },
        },
        { providerId: "librarything", purpose: "probe-search" },
      );
      const json = asRecord(parseJson(res.text || ""));
      const err = getString(getPath(json, ["error", "wording"]));
      if (err) lines.push(`Talpa search: ERROR — ${err}`);
      else {
        const n = getNumber(getPath(json, ["response", "results"]));
        lines.push(`Talpa search: OK — ${n} results`);
      }
    } catch (err) {
      lines.push(`Talpa search: failed — ${toErrorMessage(err)}`);
    }
  }

  // Read one archived work page (The Trial) the way a note does, so a
  // Wayback error or a page the parser cannot read shows up here.
  try {
    const page = await fetchArchivedWorkPage("2152");
    if (page.problem) {
      lines.push(`Common Knowledge (Wayback): failed — ${page.problem}`);
    } else {
      const fields = Object.keys(parseCommonKnowledge(page.html)).length;
      lines.push(
        `Common Knowledge (Wayback): OK — ${fields} fields read from the ${page.timestamp.slice(0, 8)} copy`,
      );
    }
  } catch (err) {
    lines.push(`Common Knowledge (Wayback): failed — ${toErrorMessage(err)}`);
  }

  return lines.join("\n");
}
