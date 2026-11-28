jest.mock("@utils/http", () => ({
  httpRequest: jest.fn(),
  ProviderBlockedError: class ProviderBlockedError extends Error {
    constructor(
      _providerId: string,
      _status: number,
      _retryInMs: number,
      detail: { message?: string } = {},
    ) {
      super(detail.message);
    }
  },
}));

import { httpRequest } from "@utils/http";
import {
  cleanTitle,
  languageName,
  mayHaveIsbn,
  parseBookPage,
  siteDate,
  technicalSheet,
  TodosTusLibrosApi,
} from "./todostuslibros_api";
import {
  TTL_CANICHE,
  TTL_HARRY_POTTER,
  TTL_PIRANESI,
  TTL_PIRANESI_CATALAN,
} from "../../test/fixtures/sources";

describe("a todostuslibros book page", () => {
  it("reads a translated edition in full, without its cover", () => {
    expect(parseBookPage(TTL_PIRANESI)).toMatchObject({
      title: "Piranesi",
      author: "Susanna Clarke",
      authors: ["Susanna Clarke"],
      translator: "Antonio Padilla Esteban",
      publisher: "SALAMANDRA",
      publishDate: "2021/09/16",
      totalPage: "272",
      format: "Tapa blanda o Bolsillo",
      categories:
        "Fantasía contemporánea, Realismo mágico, Ficción metafísica / filosófica",
      language: "Spanish",
      originalLanguage: "English",
      isbn13: "9788418363283",
      isbn10: "8418363282",
      coverUrl: "",
      link: "https://www.todostuslibros.com/libros/piranesi_978-84-18363-28-3",
      sourceProvider: "todostuslibros",
    });
    expect(parseBookPage(TTL_PIRANESI)?.description).toMatch(
      /^Vuelve la autora de Jonathan Strange y el señor Norrell/,
    );
  });

  it("takes the series from the title's tail when it names the collection", () => {
    expect(parseBookPage(TTL_HARRY_POTTER)).toMatchObject({
      title: "Harry Potter y la piedra filosofal",
      series: "Harry Potter",
      seriesNumber: "1",
      translator: "Alicia Dellepiane Rawson",
      publisher: "Salamandra Infantil y Juvenil",
      publishDate: "1999/03/01",
      totalPage: "264",
      format: "Cartoné",
      coverUrl: "",
    });
  });

  it("leaves out what the site says it does not have", () => {
    const caniche = parseBookPage(TTL_CANICHE);
    expect(caniche).toMatchObject({
      title: "[45 - 120]",
      author: "",
      authors: [],
      description: "",
      publisher: "Caniche Editorial",
      language: "Spanish",
      originalLanguage: "Spanish",
    });
    expect(caniche?.series).toBeUndefined();
    const catalan = parseBookPage(TTL_PIRANESI_CATALAN);
    expect(catalan).toMatchObject({
      language: "Catalan",
      translator: "Ferran Ràfols i Gesa",
      description: "",
      totalPage: "276",
    });
    // A publisher's collection is not a series.
    expect(catalan?.series).toBeUndefined();
  });

  it("reads the technical sheet by its labels", () => {
    const sheet = technicalSheet(TTL_PIRANESI);
    expect(sheet.get("Colección")).toEqual(["Salamandra Narrativa"]);
    expect(sheet.get("Idioma original")).toEqual(["Inglés"]);
    expect(technicalSheet("<html></html>").size).toBe(0);
  });

  it("cleans titles and dates", () => {
    expect(cleanTitle("El túnel / Ernesto Sabato.").title).toBe("El túnel");
    expect(
      cleanTitle(
        "Harry Potter y la cámara secreta (Harry Potter 2)",
        "Harry Potter",
      ),
    ).toEqual({ title: "Harry Potter y la cámara secreta", seriesNumber: "2" });
    expect(cleanTitle("Cuentos (1950-1960)", "Narrativa").title).toBe(
      "Cuentos (1950-1960)",
    );
    expect(siteDate("16-09-2021")).toBe("2021/09/16");
    expect(siteDate("1999-03-01 00:00:00")).toBe("1999/03/01");
    expect(siteDate("")).toBe("");
    expect(languageName("Castellano")).toBe("Spanish");
    expect(languageName("Catalán")).toBe("Catalan");
    expect(languageName("Klingon")).toBe("");
  });

  it("is asked only for ISBNs that Spanish bookshops may sell", () => {
    expect(mayHaveIsbn("9788418363283")).toBe(true);
    expect(mayHaveIsbn("9789585965263")).toBe(true);
    expect(mayHaveIsbn("9780156001311")).toBe(false);
    expect(mayHaveIsbn("9781635575637")).toBe(false);
    expect(mayHaveIsbn("words")).toBe(false);
  });
});

describe("TodosTusLibrosApi", () => {
  beforeEach(() => jest.clearAllMocks());

  it("reads a book by its ISBN, and nothing when the site answers 404", async () => {
    (httpRequest as jest.Mock).mockResolvedValueOnce({
      status: 200,
      text: TTL_PIRANESI,
    });
    const [book] = await new TodosTusLibrosApi().getByQuery(
      "978-84-18363-28-3",
    );
    expect(book).toMatchObject({ title: "Piranesi", fromIsbnSearch: true });
    expect(httpRequest).toHaveBeenCalledWith(
      {
        url: "https://www.todostuslibros.com/isbn/9788418363283",
        method: "GET",
      },
      expect.objectContaining({ acceptStatuses: [404] }),
    );
    (httpRequest as jest.Mock).mockResolvedValueOnce({ status: 404, text: "" });
    expect(await new TodosTusLibrosApi().getByQuery("9788400000000")).toEqual(
      [],
    );
  });

  it("refuses words, which the site cannot be searched by", async () => {
    await expect(
      new TodosTusLibrosApi().getByQuery("piranesi"),
    ).rejects.toThrow(/only be searched by ISBN/);
    expect(httpRequest).not.toHaveBeenCalled();
  });

  it("takes no page of another book", async () => {
    (httpRequest as jest.Mock).mockResolvedValueOnce({
      status: 200,
      text: TTL_PIRANESI,
    });
    expect(
      await new TodosTusLibrosApi().findEdition("9788478884452"),
    ).toBeNull();
  });
});
