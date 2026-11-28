import {
  bookFromWikidata,
  firstPublished,
  labelOf,
  originalTitleOf,
} from "./wikidata_api";
import { WIKIDATA_HARRY_POTTER } from "../../test/fixtures/sources";

type Entity = Record<string, unknown>;
const work = WIKIDATA_HARRY_POTTER.work as Entity;
const labels = WIKIDATA_HARRY_POTTER.labels as Record<string, Entity>;

const book = {
  title: "Harry Potter y la piedra filosofal",
  author: "J. K. Rowling",
  authors: ["J. K. Rowling"],
  coverUrl: "",
  link: "",
};

describe("Wikidata", () => {
  it("reads the work's facts in the reader's language", () => {
    const facts = bookFromWikidata(book, work, labels, "es");
    expect(facts).toMatchObject({
      title: book.title,
      author: book.author,
      originalTitle: "Harry Potter and the Philosopher's Stone",
      originalLanguage: "English",
      firstPublishDate: "1997/06/26",
      series: "Harry Potter",
      seriesNumber: "1",
      sourceProvider: "wikidata",
      sourceId: "Q43361",
    });
    expect(facts.categories).toContain("fantasía");
    expect(facts.characters).toContain("Hermione Granger");
    expect(facts.places).toContain("Londres");
    expect(facts.places?.split("; ").length).toBeGreaterThan(3);
  });

  it("falls back to English labels", () => {
    const facts = bookFromWikidata(book, work, labels, "ja");
    expect(facts.places).toContain("London");
  });

  it("keeps the earliest date at the precision recorded", () => {
    const date = (time: string, precision: number) => ({
      claims: {
        P577: [
          {
            mainsnak: {
              snaktype: "value",
              datavalue: { value: { time, precision } },
            },
          },
        ],
      },
    });
    expect(firstPublished(date("+1942-00-00T00:00:00Z", 9))).toBe("1942");
    expect(firstPublished(date("+1995-01-01T00:00:00Z", 9))).toBe("1995");
    expect(firstPublished(date("+1995-03-01T00:00:00Z", 10))).toBe("1995/03");
    expect(firstPublished(date("+2002-09-12T00:00:00Z", 11))).toBe(
      "2002/09/12",
    );
    expect(firstPublished({})).toBe("");
  });

  it("takes the title in the language the work was written in", () => {
    const titles = (...pairs: Array<[string, string]>) => ({
      claims: {
        P1476: pairs.map(([text, language]) => ({
          mainsnak: {
            snaktype: "value",
            datavalue: { value: { text, language } },
          },
        })),
      },
    });
    expect(
      originalTitleOf(titles(["Der Vorleser", "de"], ["The Reader", "en"]), [
        "German",
      ]),
    ).toBe("Der Vorleser");
    expect(originalTitleOf(titles(["海辺のカフカ", "ja"]), ["Japanese"])).toBe(
      "海辺のカフカ",
    );
    expect(
      originalTitleOf(titles(["A", "fr"], ["B", "de"]), ["Japanese"]),
    ).toBe("");
  });

  it("labels in the language asked for, else English", () => {
    const entity = {
      labels: { en: { value: "London" }, es: { value: "Londres" } },
    };
    expect(labelOf(entity, "es")).toBe("Londres");
    expect(labelOf(entity, "de")).toBe("London");
    expect(labelOf(undefined, "es")).toBe("");
  });
});
