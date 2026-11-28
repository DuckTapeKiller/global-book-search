jest.mock("@utils/http", () => ({ httpRequest: jest.fn() }));

import { httpRequest } from "@utils/http";
import { LibraryCatalogueApi } from "./library_catalogue_api";

const record = {
  title: "Piranesi",
  author: "Susanna Clarke",
  authors: ["Susanna Clarke"],
  link: "",
  coverUrl:
    "https://covers.openlibrary.org/b/isbn/9788418363290-L.jpg?default=false",
};

describe("a catalogue record's cover", () => {
  beforeEach(() => jest.clearAllMocks());

  it("is kept when Open Library has it", async () => {
    (httpRequest as jest.Mock).mockResolvedValue({ status: 200 });
    const book = await new LibraryCatalogueApi("bne").getBook(record);
    expect(book.coverUrl).toBe(record.coverUrl);
    expect(httpRequest).toHaveBeenCalledWith(
      { url: record.coverUrl, method: "HEAD" },
      expect.objectContaining({
        providerId: "openlibrary",
        acceptStatuses: [404],
      }),
    );
  });

  it("is dropped when Open Library has none or cannot be reached", async () => {
    (httpRequest as jest.Mock).mockResolvedValue({ status: 404 });
    expect(
      (await new LibraryCatalogueApi("bne").getBook(record)).coverUrl,
    ).toBe("");
    (httpRequest as jest.Mock).mockRejectedValue(new Error("offline"));
    expect(
      (await new LibraryCatalogueApi("bne").getBook(record)).coverUrl,
    ).toBe("");
  });

  it("asks nothing for a record without one", async () => {
    await new LibraryCatalogueApi("dnb").getBook({ ...record, coverUrl: "" });
    expect(httpRequest).not.toHaveBeenCalled();
  });
});
