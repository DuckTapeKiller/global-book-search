jest.mock("obsidian", () => ({
  ...jest.requireActual<object>("obsidian"),
  requireApiVersion: () => true,
}));

import type { App } from "obsidian";
import { isMissingSecret, resolveSecret } from "@utils/secrets";

// A device's Keychain holding the secrets "hardcover" and "storygraphsession".
const app = {
  secretStorage: {
    listSecrets: () => ["hardcover", "storygraphsession"],
    getSecret: (id: string) =>
      id === "hardcover"
        ? "PAT-value"
        : id === "storygraphsession"
          ? "c"
          : null,
  },
} as unknown as App;

describe("isMissingSecret", () => {
  it("is false for a link to a secret this device has", () => {
    expect(isMissingSecret(app, "hardcover")).toBe(false);
  });

  it("is true for a link to a secret this device does not have", () => {
    // A vault synced from a device where "librarything" was added.
    expect(isMissingSecret(app, "librarything")).toBe(true);
  });

  it("is false for nothing, and for a token pasted as plain text", () => {
    expect(isMissingSecret(app, "")).toBe(false);
    expect(isMissingSecret(app, "Bearer eyJhbGciOiJIUzI1NiJ9.e30.x")).toBe(
      false,
    );
  });
});

describe("resolveSecret", () => {
  it("gives the secret's value for a link", async () => {
    await expect(resolveSecret(app, "hardcover")).resolves.toBe("PAT-value");
  });

  it("keeps a token pasted as plain text working", async () => {
    await expect(resolveSecret(app, "Bearer abc.def")).resolves.toBe(
      "Bearer abc.def",
    );
  });
});
