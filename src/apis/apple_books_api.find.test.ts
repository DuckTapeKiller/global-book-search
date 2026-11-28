jest.mock("@utils/http", () => ({ httpRequest: jest.fn() }));

import { httpRequest } from "@utils/http";
import { AppleBooksApi } from "./apple_books_api";

const ebook = (trackName: string, artistName: string, trackId: number) => ({
  kind: "ebook",
  trackName,
  artistName,
  trackId,
  trackViewUrl: `https://books.apple.com/es/book/x/id${trackId}?uo=4`,
});

/** Apple's answers by address: what the fake store holds. */
function store(answers: Record<string, unknown[]>): string[] {
  const asked: string[] = [];
  (httpRequest as jest.Mock).mockImplementation(({ url }: { url: string }) => {
    asked.push(url);
    const key = Object.keys(answers).find((part) => url.includes(part));
    return Promise.resolve({
      text: JSON.stringify({ results: key ? answers[key] : [] }),
    });
  });
  return asked;
}

const book = {
  title: "Piranesi",
  author: "Susanna Clarke",
  authors: ["Susanna Clarke"],
  coverUrl: "",
  link: "",
};

describe("AppleBooksApi", () => {
  beforeEach(() => jest.clearAllMocks());

  it("asks the US store for an ISBN the reader's store does not know", async () => {
    const asked = store({
      "isbn=9781635575637&country=us": [ebook("Piranesi", "Susanna Clarke", 1)],
    });
    const found = await new AppleBooksApi("es").getByQuery("9781635575637");
    expect(found.map((b) => b.sourceId)).toEqual(["1"]);
    expect(asked.map((url) => /country=(\w+)/.exec(url)?.[1])).toEqual([
      "es",
      "us",
    ]);
  });

  it("finds the ebook by title and author when the ISBN is unknown", async () => {
    store({
      "search?term=Piranesi": [
        ebook("Piranesi", "Giovanni Battista Piranesi", 7),
        ebook("Piranesi", "Susanna Clarke", 8),
      ],
    });
    const found = await new AppleBooksApi("es").findEbook(
      book,
      "9788418363283",
    );
    expect(found?.sourceId).toBe("8");
  });

  it("takes no ebook of another book or author", async () => {
    store({
      "search?term=Piranesi": [
        ebook("Piranesi", "Giovanni Battista Piranesi", 7),
        ebook("Jonathan Strange & Mr Norrell", "Susanna Clarke", 9),
      ],
    });
    expect(
      await new AppleBooksApi("es").findEbook(book, "9788418363283"),
    ).toBeNull();
  });

  it("asks only once a store for one ISBN when the reader is in the US", async () => {
    const asked = store({});
    expect(await new AppleBooksApi("en").getByQuery("9780156001311")).toEqual(
      [],
    );
    expect(asked).toHaveLength(1);
  });
});
