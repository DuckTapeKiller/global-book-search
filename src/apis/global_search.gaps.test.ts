jest.mock("@settings/settings", () => ({
  DefaultFrontmatterKeyType: {
    snakeCase: "Snake Case",
    camelCase: "Camel Case",
  },
}));
jest.mock("@apis/base_api", () => ({
  factoryServiceProvider: jest.fn(),
  resolveLocale: () => "es",
}));
jest.mock("@apis/goodreads_api", () => ({ GoodreadsApi: jest.fn() }));
jest.mock("@apis/google_books_api", () => ({ GoogleBooksApi: jest.fn() }));
jest.mock("@apis/open_library_api", () => ({ OpenLibraryApi: jest.fn() }));
jest.mock("@apis/storygraph_api", () => ({
  StoryGraphApi: jest.fn(),
  storyGraphLogin: () => ({}),
}));
jest.mock("@apis/apple_books_api", () => ({ AppleBooksApi: jest.fn() }));
jest.mock("@apis/wikidata_api", () => ({ WikidataApi: jest.fn() }));
jest.mock("@apis/todostuslibros_api", () => ({
  ...jest.requireActual<Record<string, unknown>>("@apis/todostuslibros_api"),
  TodosTusLibrosApi: jest.fn(),
}));
jest.mock("@apis/library_catalogue_api", () => ({
  ...jest.requireActual<Record<string, unknown>>("@apis/library_catalogue_api"),
  LibraryCatalogueApi: jest.fn(),
}));
jest.mock("@utils/http", () => ({
  httpRequest: jest.fn(() => Promise.reject(new Error("offline"))),
  ProviderBlockedError: class ProviderBlockedError extends Error {},
}));

import type { BookSearchPluginSettings } from "@settings/settings";
import type { Book } from "@models/book.model";
import { factoryServiceProvider } from "@apis/base_api";
import { GoodreadsApi } from "@apis/goodreads_api";
import { GoogleBooksApi } from "@apis/google_books_api";
import { OpenLibraryApi } from "@apis/open_library_api";
import { StoryGraphApi } from "@apis/storygraph_api";
import { AppleBooksApi } from "@apis/apple_books_api";
import { WikidataApi } from "@apis/wikidata_api";
import { LibraryCatalogueApi } from "@apis/library_catalogue_api";
import { TodosTusLibrosApi } from "@apis/todostuslibros_api";
import { BookWithSource, enrichBookByISBN } from "@apis/global_search";

const nothingFound = () => ({
  getByQuery: () => Promise.resolve([]),
  getBook: (book: Book) => Promise.resolve(book),
});

const on = {
  hardcoverApiToken: "",
  librarythingApiKey: "",
  fieldSourcePreferences: {},
  useAppleBooks: true,
  useLibraryCatalogues: true,
  useWikidata: true,
  useTodosTusLibros: true,
} as unknown as BookSearchPluginSettings;

// Salamandra's Harry Potter as Goodreads gives it: no translator, no
// original title, no description or cover.
const picked: BookWithSource = {
  title: "Harry Potter y la piedra filosofal",
  author: "J. K. Rowling",
  authors: ["J. K. Rowling"],
  coverUrl: "",
  link: "https://www.goodreads.com/book/show/1",
  isbn13: "9788478884452",
  publisher: "Publicaciones y Ediciones Salamandra",
  totalPage: 256,
  _sourceIds: ["goodreads"],
  _sourceLabels: ["Goodreads"],
};

const bne: Book = {
  title: "Harry Potter y la piedra filosofal",
  author: "J. K. Rowling",
  authors: ["J. K. Rowling"],
  coverUrl: "",
  link: "https://catalogo.bne.es/x",
  translator: "Alicia Dellepiane Rawson",
  originalTitle: "Harry Potter and the philosopher's stone",
  originalLanguage: "English",
  language: "Spanish",
  publisher: "Salamandra",
  publishDate: "2005",
  totalPage: "254",
};

const wikidata: Book = {
  title: "Harry Potter y la piedra filosofal",
  author: "J. K. Rowling",
  authors: [],
  coverUrl: "",
  link: "",
  originalTitle: "Harry Potter and the Philosopher's Stone",
  originalLanguage: "English",
  firstPublishDate: "1997/06/26",
  series: "Harry Potter",
  seriesNumber: "1",
  characters: "Harry Potter, Hermione Granger",
  places: "Londres; Privet Drive",
  categories: "fantasía",
};

const apple: Book = {
  title: "Harry Potter y la piedra filosofal",
  author: "J.K. Rowling",
  authors: ["J.K. Rowling"],
  coverUrl: "https://is1-ssl.mzstatic.com/a/1200x1200bb.jpg",
  link: "https://books.apple.com/es/book/x",
  description: "Harry Potter se ha quedado huérfano.",
  categories: "Ficción y literatura",
};

const findEdition = jest.fn();
const findWork = jest.fn();
const findEbook = jest.fn();
const findPage = jest.fn();

let warn: jest.SpyInstance;
beforeEach(() => {
  jest.clearAllMocks();
  warn = jest.spyOn(console, "warn").mockImplementation(() => undefined);
  (factoryServiceProvider as jest.Mock).mockImplementation(nothingFound);
  for (const api of [
    GoodreadsApi,
    GoogleBooksApi,
    OpenLibraryApi,
    StoryGraphApi,
  ]) {
    (api as unknown as jest.Mock).mockImplementation(nothingFound);
  }
  findEdition.mockReset().mockResolvedValue(bne);
  findWork.mockReset().mockResolvedValue(wikidata);
  findEbook.mockReset().mockResolvedValue(apple);
  findPage.mockReset().mockResolvedValue(null);
  (TodosTusLibrosApi as unknown as jest.Mock).mockImplementation(() => ({
    findEdition: findPage,
  }));
  (LibraryCatalogueApi as unknown as jest.Mock).mockImplementation(() => ({
    findEdition,
  }));
  (WikidataApi as unknown as jest.Mock).mockImplementation(() => ({
    findWork,
  }));
  (AppleBooksApi as unknown as jest.Mock).mockImplementation(() => ({
    findEbook,
  }));
});
afterEach(() => warn.mockRestore());

describe("enrichBookByISBN with the sources that fill gaps", () => {
  it("fills what the other sources left empty, from the right catalogue", async () => {
    const result = await enrichBookByISBN(picked, on);
    expect(LibraryCatalogueApi).toHaveBeenCalledWith("bne");
    expect(findEdition).toHaveBeenCalledWith("9788478884452");
    expect(result.book).toMatchObject({
      translator: "Alicia Dellepiane Rawson",
      originalTitle: "Harry Potter and the Philosopher's Stone",
      originalLanguage: "English",
      language: "Spanish",
      firstPublishDate: "1997/06/26",
      series: "Harry Potter",
      seriesNumber: "1",
      characters: "Harry Potter, Hermione Granger",
      places: "Londres; Privet Drive",
      description: "Harry Potter se ha quedado huérfano.",
      coverUrl: "https://is1-ssl.mzstatic.com/a/1200x1200bb.jpg",
      publishDate: "2005",
    });
    expect(result.sources).toEqual(
      expect.arrayContaining(["Goodreads", "BNE", "Wikidata", "Apple Books"]),
    );
  });

  it("never replaces what another source gave, and adds no conflict", async () => {
    const result = await enrichBookByISBN(picked, on);
    expect(result.book.publisher).toBe("Publicaciones y Ediciones Salamandra");
    expect(result.book.totalPage).toBe(256);
    expect(result.book.title).toBe(picked.title);
    expect(result.book.author).toBe("J. K. Rowling");
    expect(result.conflicts).toEqual([]);
  });

  it("takes a field from a source put first for it", async () => {
    const result = await enrichBookByISBN(picked, {
      ...on,
      fieldSourcePreferences: { publisher: ["bne"], originalTitle: ["bne"] },
    } as unknown as BookSearchPluginSettings);
    expect(result.book.publisher).toBe("Salamandra");
    expect(result.book.originalTitle).toBe(
      "Harry Potter and the philosopher's stone",
    );
  });

  it("asks no national library for an ISBN from another country", async () => {
    await enrichBookByISBN({ ...picked, isbn13: "9780747532699" }, on);
    expect(LibraryCatalogueApi).not.toHaveBeenCalled();
    expect(findWork).toHaveBeenCalled();
  });

  it("asks Apple Books for the ebook of this book and edition", async () => {
    await enrichBookByISBN(picked, on);
    expect(findEbook).toHaveBeenCalledWith(
      expect.objectContaining({ title: picked.title }),
      "9788478884452",
    );
  });

  it("asks none of them when they are switched off", async () => {
    const result = await enrichBookByISBN(picked, {
      ...on,
      useAppleBooks: false,
      useLibraryCatalogues: false,
      useWikidata: false,
      useTodosTusLibros: false,
    } as unknown as BookSearchPluginSettings);
    expect(LibraryCatalogueApi).not.toHaveBeenCalled();
    expect(findWork).not.toHaveBeenCalled();
    expect(findEbook).not.toHaveBeenCalled();
    expect(findPage).not.toHaveBeenCalled();
    expect(result.book.translator || "").toBe("");
  });

  it("takes Todos tus libros' synopsis before Apple's, and never a cover from it", async () => {
    findPage.mockResolvedValue({
      ...bne,
      description: "Sinopsis de la editorial.",
      format: "Cartoné",
      coverUrl: "https://static.cegal.es/imagenes/marcadas/x.gif",
    });
    const result = await enrichBookByISBN(picked, on);
    expect(findPage).toHaveBeenCalledWith("9788478884452");
    expect(result.book.description).toBe("Sinopsis de la editorial.");
    expect(result.book.format).toBe("Cartoné");
    expect(result.book.coverUrl).toBe(apple.coverUrl);
    expect(result.sources).toContain("Todos tus libros");
  });

  it("does not ask Todos tus libros for an English-language ISBN", async () => {
    await enrichBookByISBN({ ...picked, isbn13: "9780747532699" }, {
      ...on,
      useTodosTusLibros: true,
    } as unknown as BookSearchPluginSettings);
    expect(findPage).not.toHaveBeenCalled();
  });

  it("carries on when one of them fails", async () => {
    findWork.mockRejectedValue(new Error("Wikidata is down"));
    findEdition.mockResolvedValue(null);
    const result = await enrichBookByISBN(picked, on);
    expect(result.book.description).toBe(
      "Harry Potter se ha quedado huérfano.",
    );
    expect(result.book.originalTitle || "").toBe("");
  });
});
