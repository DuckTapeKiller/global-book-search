import {
  catalogueForIsbn,
  catalogueForLocale,
  catalogueQuery,
  pageCount,
  parseCatalogueResults,
  personName,
  pickRecordForIsbn,
  recordCount,
  translatorsInStatement,
} from "./library_catalogue_api";
import {
  BNE_HARRY_POTTER,
  BNE_PIRANESI,
  BNF_ETRANGER,
  BNF_HARRY_POTTER,
  DNB_HARRY_POTTER,
} from "../../test/fixtures/sources";

// Real SRU answers, trimmed to the fields the plugin reads.
const FIXTURES: Record<string, string> = {
  "bne-harry-potter.xml": BNE_HARRY_POTTER,
  "bne-piranesi.xml": BNE_PIRANESI,
  "dnb-harry-potter.xml": DNB_HARRY_POTTER,
  "bnf-harry-potter.xml": BNF_HARRY_POTTER,
  "bnf-etranger.xml": BNF_ETRANGER,
};
const fixture = (name: string) => FIXTURES[name];

describe("which catalogue an ISBN belongs to", () => {
  it("goes by the ISBN's country", () => {
    expect(catalogueForIsbn("9788478884452")).toBe("bne");
    expect(catalogueForIsbn("84-7888-445-9")).toBe("bne");
    expect(catalogueForIsbn("979-13-991004-4-0")).toBe("bne");
    expect(catalogueForIsbn("9782070643028")).toBe("bnf");
    expect(catalogueForIsbn("9791036000000")).toBe("bnf");
    expect(catalogueForIsbn("9783551551672")).toBe("dnb");
    expect(catalogueForIsbn("9781635575637")).toBe("");
    expect(catalogueForIsbn("")).toBe("");
  });

  it("searches by title in the reader's country, Spain otherwise", () => {
    expect(catalogueForLocale("es")).toBe("bne");
    expect(catalogueForLocale("fr-CA")).toBe("bnf");
    expect(catalogueForLocale("de")).toBe("dnb");
    expect(catalogueForLocale("en")).toBe("bne");
  });

  it("asks each catalogue in its own query language", () => {
    expect(catalogueQuery("bne", "978-84-7888-445-2")).toBe(
      "alma.isbn=9788478884452",
    );
    expect(catalogueQuery("bnf", "9782070643028")).toBe(
      'bib.fuzzyISBN all "9782070643028"',
    );
    expect(catalogueQuery("dnb", "9783551551672")).toBe("isbn=9783551551672");
    expect(catalogueQuery("bne", 'piranesi "clarke"')).toBe(
      'alma.all_for_ui all "piranesi clarke"',
    );
    expect(catalogueQuery("bnf", "piranese")).toBe(
      'bib.anywhere all "piranese"',
    );
    expect(catalogueQuery("dnb", "vorleser")).toBe('woe all "vorleser"');
  });
});

describe("reading MARC 21 (BNE)", () => {
  const books = parseCatalogueResults("bne", fixture("bne-harry-potter.xml"));

  it("reads every edition the ISBN stands for", () => {
    expect(recordCount(fixture("bne-harry-potter.xml"))).toBe(2);
    expect(books).toHaveLength(2);
  });

  it("reads a Spanish translation in full", () => {
    const salamandra = books[0];
    expect(salamandra).toMatchObject({
      title: "Harry Potter y la piedra filosofal",
      author: "J. K. Rowling",
      translator: "Alicia Dellepiane Rawson",
      publisher: "Salamandra",
      publishDate: "2005",
      totalPage: "254",
      isbn10: "8478884459",
      isbn13: "9788478884452",
      language: "Spanish",
      originalLanguage: "English",
      originalTitle: "Harry Potter and the philosopher's stone",
      sourceProvider: "bne",
      sourceId: "991004606819708606",
      link: "https://catalogo.bne.es/discovery/fulldisplay?docid=alma991004606819708606&vid=34BNE_INST:CATALOGO",
      coverUrl:
        "https://covers.openlibrary.org/b/isbn/9788478884452-L.jpg?default=false",
    });
    expect(books[1]).toMatchObject({
      publisher: "Emecé",
      publishDate: "1999",
      translator: "Alicia Dellepiane",
    });
  });

  it("takes the fullest, latest record for an ISBN", () => {
    expect(pickRecordForIsbn(books, "9788478884452")?.publisher).toBe(
      "Salamandra",
    );
  });

  it("reads translators, narrators and formats from the people's roles", () => {
    const piranesi = parseCatalogueResults("bne", fixture("bne-piranesi.xml"));
    const audio = piranesi.find((book) => book.format === "Audiobook");
    expect(audio).toMatchObject({
      title: "Piranesi",
      author: "Susanna Clarke",
      narrator: "Íñigo Álvarez de Lara",
      translator: "Antonio Padilla",
      publisher: "Penguin Random House Audio",
    });
    const print = piranesi.find((book) => book.isbn13 === "9788418363283");
    expect(print).toMatchObject({
      publisher: "Salamandra",
      publishDate: "2021",
      totalPage: "270",
      translator: "Antonio Padilla",
      originalTitle: "Piranesi",
      language: "Spanish",
      originalLanguage: "English",
      categories: "Novelas psicológicas",
    });
    expect(print?.format).toBeUndefined();
    const catalan = piranesi.find((book) => book.isbn13 === "9788417918484");
    expect(catalan).toMatchObject({
      language: "Catalan",
      translator: "Ferran Ràfols Gesa",
    });
  });
});

describe("reading MARC 21 (DNB)", () => {
  it("reads a German translation, the original title from its name-title entry", () => {
    const [book] = parseCatalogueResults(
      "dnb",
      fixture("dnb-harry-potter.xml"),
    );
    expect(book).toMatchObject({
      title: "Harry Potter und der Stein der Weisen",
      author: "J. K. Rowling",
      translator: "Klaus Fritz",
      publisher: "Carlsen",
      publishDate: "1998",
      totalPage: "335",
      isbn13: "9783551551672",
      isbn10: "3551551677",
      language: "German",
      originalLanguage: "English",
      originalTitle: "Harry Potter and the philosopher's stone",
      link: "https://d-nb.info/958577617",
    });
  });
});

describe("reading UNIMARC (BnF)", () => {
  it("reads a French translation with its summary", () => {
    const [book] = parseCatalogueResults(
      "bnf",
      fixture("bnf-harry-potter.xml"),
    );
    expect(book).toMatchObject({
      title: "Harry Potter à l'école des sorciers",
      author: "J. K. Rowling",
      translator: "Jean-François Ménard",
      publisher: "Gallimard-Jeunesse",
      publishDate: "2011",
      totalPage: "322",
      isbn13: "9782070643028",
      language: "French",
      originalLanguage: "English",
      categories: "Romans",
      sourceProvider: "bnf",
    });
    expect(book.description).toMatch(/^Orphelin vivant chez son oncle/);
    expect(book.link).toMatch(/^https:\/\/catalogue\.bnf\.fr\/ark:\/12148\//);
  });

  it("reads a book written in French, with no translator or original", () => {
    const [book] = parseCatalogueResults("bnf", fixture("bnf-etranger.xml"));
    expect(book).toMatchObject({
      title: "L'Étranger",
      author: "Albert Camus",
      publisher: "Gallimard",
      publishDate: "1971",
      totalPage: "191",
      language: "French",
    });
    // A publisher's collection, not a series of stories.
    expect(book.series).toBeUndefined();
    expect(book.translator).toBe("");
    expect(book.originalLanguage).toBe("");
    expect(book.originalTitle).toBe("");
  });
});

describe("catalogue text", () => {
  it("finds the translators in a statement of responsibility", () => {
    expect(
      translatorsInStatement(
        "Susanna Clarke ; traducción del inglés de Antonio Padilla Esteban",
      ),
    ).toEqual(["Antonio Padilla Esteban"]);
    expect(
      translatorsInStatement("J.K. Rowling ; [traductora, Alicia Dellepiane]"),
    ).toEqual(["Alicia Dellepiane"]);
    expect(
      translatorsInStatement("traduit de l'anglais par Jean-François Ménard"),
    ).toEqual(["Jean-François Ménard"]);
    expect(
      translatorsInStatement(
        "Joanne K. Rowling. Aus dem Engl. von Klaus Fritz",
      ),
    ).toEqual(["Klaus Fritz"]);
    expect(
      translatorsInStatement("traducción de Ana Pérez y Luis Gómez"),
    ).toEqual(["Ana Pérez", "Luis Gómez"]);
    expect(
      translatorsInStatement(
        "Gabriel García Márquez ; edición de Jacques Joset",
      ),
    ).toEqual([]);
  });

  it("reads page counts in each catalogue's words", () => {
    expect(pageCount("270 páginas")).toBe("270");
    expect(pageCount("493 p.")).toBe("493");
    expect(pageCount("1 vol. (322 p.)")).toBe("322");
    expect(pageCount("1 volume 191 p")).toBe("191");
    expect(pageCount("335 S.")).toBe("335");
    expect(pageCount("1 recurso en línea")).toBe("");
  });

  it("turns catalogue names round", () => {
    expect(personName("Clarke, Susanna")).toBe("Susanna Clarke");
    expect(personName("Rowling, J. K.,")).toBe("J. K. Rowling");
    expect(personName("Homer")).toBe("Homer");
  });
});
