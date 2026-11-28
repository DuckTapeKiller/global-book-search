// Wikidata: facts about a work rather than an edition, in every language,
// free and with no key. Global search asks it for a book's original title and
// language, when it first came out, its genres, series, characters and the
// places it is set in, and uses them where the other sources have none.
//
// It goes through Wikidata's own API (search, then the items), not the query
// service, which limits clients hard whenever it is under load.
import { Book } from "@models/book.model";
import { httpRequest } from "@utils/http";
import { getArray, getProp, getString } from "@utils/json";
import { samePerson } from "@utils/contributors";
import LANGUAGES from "@utils/languages";

const API = "https://www.wikidata.org/w/api.php";
// Wikimedia asks every client to say who it is.
const API_USER_AGENT =
  "GlobalBookSearch (https://github.com/DuckTapeKiller/global-book-search)";

type Entity = Record<string, unknown>;

/** The values of one property of an item (only those with a value). */
function values(entity: Entity | undefined, property: string): unknown[] {
  return getArray(getProp(getProp(entity, "claims"), property))
    .filter(
      (claim) =>
        getString(getProp(getProp(claim, "mainsnak"), "snaktype")) === "value",
    )
    .map((claim) =>
      getProp(getProp(getProp(claim, "mainsnak"), "datavalue"), "value"),
    );
}

function itemIds(entity: Entity | undefined, property: string): string[] {
  return values(entity, property)
    .map((value) => getString(getProp(value, "id")))
    .filter(Boolean);
}

/** An item's label in the language asked for, else English, else any. */
export function labelOf(entity: Entity | undefined, language: string): string {
  const labels = getProp(entity, "labels");
  for (const code of [language, "en", "mul"]) {
    const value = getString(getProp(getProp(labels, code), "value"));
    if (value) return value;
  }
  return "";
}

function namesOf(entity: Entity | undefined): string[] {
  const names: string[] = [];
  for (const group of ["labels", "aliases"]) {
    const byLanguage = getProp(entity, group);
    if (!byLanguage || typeof byLanguage !== "object") continue;
    for (const value of Object.values(byLanguage as Record<string, unknown>)) {
      for (const item of Array.isArray(value) ? value : [value]) {
        const name = getString(getProp(item, "value"));
        if (name) names.push(name);
      }
    }
  }
  return names;
}

/** A two-letter code for a language's English name ("Japanese" → "ja"). */
function languageCode(name: string): string {
  const wanted = name.trim().toLowerCase();
  const match = Object.entries(LANGUAGES).find(
    ([code, label]) => code.length === 2 && label.toLowerCase() === wanted,
  );
  return match ? match[0] : "";
}

/**
 * The first publication date, the earliest one given, at the precision
 * Wikidata records it: "1997/06/30", "1995/03" or "1942".
 */
export function firstPublished(entity: Entity | undefined): string {
  const dates = values(entity, "P577")
    .map((value) => ({
      time: getString(getProp(value, "time")),
      precision: Number(getProp(value, "precision")) || 0,
    }))
    .map(({ time, precision }) => {
      const match = /^\+?(\d{4})-(\d{2})-(\d{2})/.exec(time);
      if (!match) return "";
      if (precision >= 11 && match[3] !== "00") {
        return `${match[1]}/${match[2]}/${match[3]}`;
      }
      if (precision >= 10 && match[2] !== "00")
        return `${match[1]}/${match[2]}`;
      return match[1];
    })
    .filter(Boolean)
    .sort();
  return dates[0] || "";
}

/**
 * The title in the original language: of the titles recorded (often one per
 * language), the one in the language the work was written in.
 */
export function originalTitleOf(
  entity: Entity | undefined,
  originalLanguages: string[],
): string {
  const titles = values(entity, "P1476").map((value) => ({
    text: getString(getProp(value, "text")),
    language: getString(getProp(value, "language")).toLowerCase(),
  }));
  if (titles.length === 1) return titles[0].text;
  const codes = originalLanguages.map(languageCode).filter(Boolean);
  const own = titles.find((title) =>
    codes.some(
      (code) =>
        title.language === code || title.language.startsWith(`${code}-`),
    ),
  );
  return own?.text || "";
}

/** The facts global search takes from a Wikidata work, on a copy of the book. */
export function bookFromWikidata(
  book: Book,
  work: Entity,
  labels: Record<string, Entity>,
  language: string,
): Book {
  const label = (id: string, inLanguage = language) =>
    labelOf(labels[id], inLanguage);
  const originalLanguages = itemIds(work, "P407")
    .map((id) => label(id, "en"))
    .filter(Boolean);
  const seriesClaim = getArray(getProp(getProp(work, "claims"), "P179"))[0];
  const seriesId = getString(
    getProp(
      getProp(getProp(getProp(seriesClaim, "mainsnak"), "datavalue"), "value"),
      "id",
    ),
  );
  const qualifier = getArray(
    getProp(getProp(seriesClaim, "qualifiers"), "P1545"),
  )[0];
  const ordinal = getString(getProp(getProp(qualifier, "datavalue"), "value"));
  return {
    title: book.title,
    author: book.author,
    authors: book.authors || [],
    coverUrl: "",
    link: "",
    originalTitle: originalTitleOf(work, originalLanguages),
    originalLanguage: originalLanguages.join(", "),
    firstPublishDate: firstPublished(work),
    categories: itemIds(work, "P136")
      .map((id) => label(id))
      .filter(Boolean)
      .join(", "),
    series: seriesId ? label(seriesId) : "",
    seriesNumber: seriesId ? ordinal : "",
    characters: itemIds(work, "P674")
      .map((id) => label(id))
      .filter(Boolean)
      .join(", "),
    places: itemIds(work, "P840")
      .map((id) => label(id))
      .filter(Boolean)
      .join("; "),
    sourceProvider: "wikidata",
    sourceId: getString(getProp(work, "id")),
  };
}

export class WikidataApi {
  private readonly language: string;

  constructor(locale: string) {
    this.language = (locale || "en").slice(0, 2).toLowerCase() || "en";
  }

  private async call(params: Record<string, string>): Promise<unknown> {
    const query = new URLSearchParams({ ...params, format: "json" });
    const res = await httpRequest(
      {
        url: `${API}?${query.toString()}`,
        method: "GET",
        headers: { "Api-User-Agent": API_USER_AGENT },
      },
      { providerId: "wikidata", purpose: params.action, cacheTtlMs: 3_600_000 },
    );
    try {
      const json: unknown = JSON.parse(res.text || "");
      return json;
    } catch {
      return null;
    }
  }

  private async entities(
    ids: string[],
    props: string,
  ): Promise<Record<string, Entity>> {
    const result: Record<string, Entity> = {};
    const languages = [...new Set([this.language, "en", "mul"])].join("|");
    // Fifty items at most per request, Wikidata's own limit.
    for (let i = 0; i < ids.length; i += 50) {
      const json = await this.call({
        action: "wbgetentities",
        ids: ids.slice(i, i + 50).join("|"),
        props,
        languages,
      });
      const found = getProp(json, "entities");
      if (found && typeof found === "object") {
        Object.assign(result, found as Record<string, Entity>);
      }
    }
    return result;
  }

  private async search(title: string, language: string): Promise<string[]> {
    const json = await this.call({
      action: "wbsearchentities",
      search: title,
      language,
      uselang: language,
      type: "item",
      limit: "7",
    });
    return getArray(getProp(json, "search"))
      .map((hit) => getString(getProp(hit, "id")))
      .filter(Boolean);
  }

  /**
   * The work a book is, found by its title and checked by its author: the
   * first item the search lists whose author is the book's. An edition leads
   * to the work it is an edition of. Null when none matches.
   */
  async findWork(book: Book): Promise<Book | null> {
    const authors = [book.author, ...(book.authors || [])].filter(Boolean);
    if (!book.title || authors.length === 0) return null;
    const titles = [...new Set([book.title, book.originalTitle || ""])].filter(
      Boolean,
    );
    const hits: string[] = [];
    for (const title of titles) {
      for (const language of [...new Set([this.language, "en"])]) {
        for (const id of await this.search(title, language)) {
          if (!hits.includes(id)) hits.push(id);
        }
        if (hits.length >= 7) break;
      }
    }
    if (hits.length === 0) return null;

    const items = await this.entities(hits.slice(0, 10), "claims|labels");
    const workOf = (id: string) => itemIds(items[id], "P629")[0] || id;
    const missing = [...new Set(hits.map(workOf))].filter((id) => !items[id]);
    if (missing.length) {
      Object.assign(items, await this.entities(missing, "claims|labels"));
    }
    const authorIds = [
      ...new Set(hits.flatMap((id) => itemIds(items[workOf(id)], "P50"))),
    ];
    if (authorIds.length === 0) return null;
    const people = await this.entities(authorIds, "labels|aliases");

    const workId = hits
      .map(workOf)
      .find((id) =>
        itemIds(items[id], "P50").some((authorId) =>
          namesOf(people[authorId]).some((name) =>
            authors.some((author) => samePerson(name, author)),
          ),
        ),
      );
    if (!workId) return null;
    const work = items[workId];

    const refs = [
      ...new Set(
        ["P407", "P136", "P674", "P840", "P179"].flatMap((property) =>
          itemIds(work, property),
        ),
      ),
    ];
    const labels = refs.length ? await this.entities(refs, "labels") : {};
    return bookFromWikidata(book, work, labels, this.language);
  }
}
