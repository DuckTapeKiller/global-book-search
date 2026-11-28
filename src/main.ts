import { MarkdownView, Notice, Plugin, TFile } from "obsidian";
import { factoryServiceProvider, resolveLocale } from "@apis/base_api";
import { Catalogue, chosenCatalogue } from "@apis/library_catalogue_api";
import { CalibreApi } from "@apis/calibre_api";
import { LibraryThingApi, probeLibraryThing } from "@apis/librarything_api";
import { probeHardcover } from "@apis/hardcover_api";

import { BookSearchModal } from "@views/book_search_modal";
import { BookSuggestModal } from "@views/book_suggest_modal";
import { ServiceSelectionModal } from "@views/service_selection_modal";
import { BulkImportModal } from "@views/bulk_import_modal";
import { CalibreMultiSelectModal } from "@views/calibre_multi_select_modal";
import { CalibreBrowseModal } from "@views/calibre_browse_modal";
import {
  DuplicateCheckModal,
  DuplicateAction,
} from "@views/duplicate_check_modal";
import {
  findExistingBookNote,
  frontmatterIsbns,
  toIsbn13,
} from "@utils/existing_note";
import { makeFileName } from "@utils/utils";
import { CursorJumper } from "@utils/cursor_jumper";
import { Book } from "@models/book.model";
import { BookNoteCreator, mergeIntoExistingNote } from "@utils/note_creator";
import {
  BookSearchSettingTab,
  BookSearchPluginSettings,
  DEFAULT_SETTINGS,
} from "@settings/settings";

import { GlobalSearchModal } from "@views/global_search_modal";
import { GlobalSuggestModal } from "@views/global_suggest_modal";
import { EnrichmentProgressModal } from "@views/enrichment_progress_modal";
import { EditionPickerModal } from "@views/edition_picker_modal";
import { ConflictResolverModal } from "@views/conflict_resolver_modal";
import {
  enrichBookByISBN,
  enrichFromIsbn,
  BookWithSource,
} from "@apis/global_search";
import { VaultIndexEntry, BookEdition } from "@models/accuracy.model";
import { clearHttpCache, configureHttp } from "@utils/http";
import { StoryGraphApi, storyGraphLogin } from "@apis/storygraph_api";
import { isMissingSecret, resolveSecret } from "@utils/secrets";
import { GLOBAL_SEARCH_SOURCE_LABELS } from "@src/constants";
import { asRecord, toErrorMessage } from "@utils/json";
import { loadHistory, serializeHistory } from "@utils/provider_history";
import {
  SettingsStore,
  requireReadableSettings,
  toDiskValue,
} from "@utils/settings_store";

export default class BookSearchPlugin extends Plugin {
  settings: BookSearchPluginSettings;

  private noteCreator: BookNoteCreator;
  private settingsStore: SettingsStore<BookSearchPluginSettings>;
  private settingTab?: BookSearchSettingTab;
  private didWarnSettingsNotSaved = false;

  public getVaultIndex(): VaultIndexEntry[] {
    const index: VaultIndexEntry[] = [];
    const files = this.app.vault.getMarkdownFiles();
    for (const file of files) {
      const cache = this.app.metadataCache.getFileCache(file);
      if (cache?.frontmatter) {
        // Any key spelling ("isbn 13", isbn13, ISBN-13…), numbers and hyphens
        // normalised; an ISBN-10 also counts in its ISBN-13 form.
        const isbns = frontmatterIsbns(asRecord(cache.frontmatter));
        const isbn10 = isbns.find((isbn) => isbn.length === 10) ?? "";
        const isbn13 =
          isbns.find((isbn) => isbn.length === 13) ?? toIsbn13(isbn10);
        if (isbn13 || isbn10) {
          index.push({
            path: file.path,
            isbn13,
            isbn10,
          });
        }
      }
    }
    return index;
  }

  async onload() {
    this.settingsStore = new SettingsStore(
      {
        load: async () => requireReadableSettings(await this.loadData()),
        save: (data) => this.saveData(data),
      },
      () => toDiskValue(DEFAULT_SETTINGS),
    );
    await this.loadSettings();
    this.noteCreator = new BookNoteCreator(this.app, this.settings);

    // Rehydrate the rolling provider-performance history and flush it to disk
    // periodically (it's updated in-memory on every request).
    loadHistory(this.settings.providerHistory);
    this.registerInterval(
      window.setInterval(() => this.flushProviderHistory(), 120_000),
    );

    // This creates an icon in the left ribbon.
    const ribbonIconEl = this.addRibbonIcon(
      "library-big",
      "Create new book note",
      (evt) => this.selectServiceAndSearch(evt),
    );
    ribbonIconEl.addClass("obsidian-book-search-plugin-ribbon-class");

    // ===== Core Commands =====
    this.addCommand({
      id: "open-book-search-modal",
      name: "Create new book note",
      callback: () => {
        void this.createNewBookNote().catch((err) => console.warn(err));
      },
    });

    this.addCommand({
      id: "open-book-search-modal-to-insert",
      name: "Insert the metadata",
      callback: () => {
        void this.insertMetadata().catch((err) => console.warn(err));
      },
    });

    // ===== Service-Specific Commands =====
    this.addCommand({
      id: "search-google-books",
      name: "Search Google Books",
      callback: () => {
        void this.createNewBookNote("google").catch((err) => console.warn(err));
      },
    });

    this.addCommand({
      id: "search-goodreads",
      name: "Search Goodreads",
      callback: () => {
        void this.createNewBookNote("goodreads").catch((err) =>
          console.warn(err),
        );
      },
    });

    this.addCommand({
      id: "search-calibre",
      name: "Search Calibre (multi-select)",
      callback: () => {
        void this.createMultipleCalibreNotes().catch((err) =>
          console.warn(err),
        );
      },
    });

    this.addCommand({
      id: "search-openlibrary",
      name: "Search Open Library",
      callback: () => {
        void this.createNewBookNote("openlibrary").catch((err) =>
          console.warn(err),
        );
      },
    });

    this.addCommand({
      id: "search-storygraph",
      name: "Search StoryGraph",
      callback: () => {
        void this.createNewBookNote("storygraph").catch((err) =>
          console.warn(err),
        );
      },
    });

    this.addCommand({
      id: "search-hardcover",
      name: "Search Hardcover",
      callback: () => {
        void this.createNewBookNote("hardcover").catch((err) =>
          console.warn(err),
        );
      },
    });

    this.addCommand({
      id: "search-librarything",
      name: "Search LibraryThing",
      callback: () => {
        void this.createNewBookNote("librarything").catch((err) =>
          console.warn(err),
        );
      },
    });

    this.addCommand({
      id: "search-apple-books",
      name: "Search Apple Books",
      callback: () => {
        void this.createNewBookNote("apple").catch((err) => console.warn(err));
      },
    });

    this.addCommand({
      id: "search-todostuslibros",
      name: "Search Todos tus libros (by ISBN)",
      callback: () => {
        void this.createNewBookNote("todostuslibros").catch((err) =>
          console.warn(err),
        );
      },
    });

    this.addCommand({
      id: "search-national-library",
      name: "Search a national library",
      callback: () => {
        void this.createNewBookNote(this.libraryCatalogue()).catch((err) =>
          console.warn(err),
        );
      },
    });

    this.addCommand({
      id: "test-librarything-connectivity",
      name: "Test LibraryThing connectivity",
      callback: () => {
        void (async () => {
          new Notice("Testing LibraryThing connectivity…");
          const report = await this.checkLibraryThing();
          new Notice("LibraryThing connectivity:\n" + report, 60000);
        })();
      },
    });

    this.addCommand({
      id: "test-storygraph-login",
      name: "Test StoryGraph login",
      callback: () => {
        void (async () => {
          new Notice("Testing StoryGraph login…");
          new Notice(await this.checkStoryGraphLogin(), 15_000);
        })();
      },
    });

    this.addCommand({
      id: "test-hardcover-connectivity",
      name: "Test Hardcover connectivity",
      callback: () => {
        void (async () => {
          new Notice("Testing Hardcover API…");
          const report = await this.checkHardcover();
          new Notice("Hardcover API:\n" + report, 60000);
        })();
      },
    });

    this.addCommand({
      id: "browse-calibre",
      name: "Browse Calibre library",
      callback: () => {
        void this.browseCalibreLibrary().catch((err) => console.warn(err));
      },
    });

    this.addCommand({
      id: "search-all",
      name: "Global search (all sources)",
      callback: () => {
        void this.createNewBookNoteGlobal().catch((err) => console.warn(err));
      },
    });

    this.addCommand({
      id: "bulk-import-isbns",
      name: "Bulk import from ISBN list",
      callback: () => {
        new BulkImportModal(this).open();
      },
    });

    // ===== Utility Commands =====
    this.addCommand({
      id: "clear-search-history",
      name: "Clear search history",
      callback: () => {
        this.clearSearchHistory();
        new Notice("Search history cleared");
      },
    });

    // This adds a settings tab
    this.settingTab = new BookSearchSettingTab(this.app, this);
    this.addSettingTab(this.settingTab);

    console.debug(
      `${this.manifest.name}: version ${this.manifest.version} (requires obsidian ${this.manifest.minAppVersion})`,
    );
  }

  showNotice(message: unknown) {
    try {
      const notice =
        message instanceof Error
          ? message.message
          : typeof message === "string"
            ? message
            : JSON.stringify(message) || "Unknown error";
      new Notice(notice);
    } catch {
      //
    }
  }

  // ========================================
  // Search History Management
  // ========================================

  addToSearchHistory(query: string): void {
    if (!query.trim()) return;

    const history = this.settings.searchHistory || [];
    // Remove if already exists (to move to top)
    const filtered = history.filter((h) => h !== query);
    // Add to beginning
    filtered.unshift(query);
    // Limit size
    this.settings.searchHistory = filtered.slice(
      0,
      this.settings.maxSearchHistory || 10,
    );
    void this.saveSettings();
  }

  getSearchHistory(): string[] {
    return this.settings.searchHistory || [];
  }

  clearSearchHistory(): void {
    this.settings.searchHistory = [];
    void this.saveSettings();
  }

  // ========================================
  // Duplicate Detection
  // ========================================

  /**
   * The note this book already has in the notes folder: matched by ISBN under
   * any key spelling, or by the file name a new note would get.
   */
  findExistingNote(book: Book, extraIsbn?: string): TFile | null {
    return findExistingBookNote(this.app, this.settings.folder, {
      title: book.title,
      isbns: [book.isbn13, book.isbn10, book.ids, extraIsbn].filter(
        (isbn): isbn is string => !!isbn,
      ),
      fileName: makeFileName(book, this.settings.fileNameFormat).replace(
        /\.md$/,
        "",
      ),
    });
  }

  async checkForDuplicate(
    book: Book,
  ): Promise<{ action: DuplicateAction; file?: TFile }> {
    if (!this.settings.warnOnDuplicate) {
      return { action: DuplicateAction.CREATE_ANYWAY };
    }

    const existingFile = this.findExistingNote(book);

    if (existingFile) {
      const modal = new DuplicateCheckModal(this.app, existingFile, book.title);
      const action = await modal.waitForChoice();
      return { action, file: existingFile };
    }

    return { action: DuplicateAction.CREATE_ANYWAY };
  }

  // ========================================
  // Core Book Search Functions
  // ========================================

  async searchBookMetadata(
    query?: string,
    serviceProvider?: string,
  ): Promise<Book> {
    const searchedBooks = await this.openBookSearchModal(
      query,
      serviceProvider,
    );
    const book = await this.openBookSuggestModal(searchedBooks);

    // Enrich book with full details if provider supports it
    const settings = await this.resolveProviderSettings();
    const api = factoryServiceProvider(settings, serviceProvider);

    if (!api.getBook) return book;

    // Show progress while fetching details (this is a network step and can take
    // a few seconds — never leave the user staring at nothing).
    const label = serviceProvider || settings.serviceProvider || "the source";
    const progressModal = new EnrichmentProgressModal(this.app);
    progressModal.open();
    progressModal.setStatus(
      `Fetching details from ${GLOBAL_SEARCH_SOURCE_LABELS[label] || label}…`,
    );
    try {
      const full = await api.getBook(book);
      // LibraryThing's Common Knowledge comes from the Wayback Machine's copy
      // of the work page; say so when it could not be read, rather than
      // leaving {{quotes}} and the rest empty without a word.
      if (api instanceof LibraryThingApi && api.commonKnowledgeProblem) {
        new Notice(
          `LibraryThing: the note has no Common Knowledge (first words, quotations, dedication…) because ${api.commonKnowledgeProblem}.`,
          15_000,
        );
      }
      return full;
    } finally {
      progressModal.close();
    }
  }

  // Returns a settings copy with API-key fields resolved from SecretStorage to
  // their actual values, so providers receive usable tokens regardless of
  // whether the key is stored as a secret name or as a plain value.
  async resolveProviderSettings(): Promise<BookSearchPluginSettings> {
    const [
      hardcoverApiToken,
      librarythingApiKey,
      storygraphSessionCookie,
      storygraphRememberToken,
    ] = await Promise.all([
      resolveSecret(this.app, this.settings.hardcoverApiToken),
      resolveSecret(this.app, this.settings.librarythingApiKey),
      resolveSecret(this.app, this.settings.storygraphSessionCookie),
      resolveSecret(this.app, this.settings.storygraphRememberToken),
    ]);
    return {
      ...this.settings,
      hardcoverApiToken,
      librarythingApiKey,
      storygraphSessionCookie,
      storygraphRememberToken,
    };
  }

  /** Probe Hardcover with the saved token; a readable, multi-line report. */
  async checkHardcover(): Promise<string> {
    const token = await resolveSecret(
      this.app,
      this.settings.hardcoverApiToken,
    );
    return this.withSecretHint("hardcover", await probeHardcover(token));
  }

  /**
   * A sentence for when a source's setting links to a secret that this
   * device's Keychain does not have, or "". Obsidian keeps secrets with the
   * app on each device, so a vault opened elsewhere has the link but not the
   * token, and the service refuses what is sent instead.
   */
  /** The national library searched by title: the one chosen, else the reader's country's. */
  libraryCatalogue(): Catalogue {
    return chosenCatalogue(
      this.settings.libraryCatalogue,
      resolveLocale(this.settings.localePreference),
    );
  }

  missingSecretHint(providerId: string): string {
    const stored =
      providerId === "hardcover"
        ? [this.settings.hardcoverApiToken]
        : providerId === "librarything"
          ? [this.settings.librarythingApiKey]
          : providerId === "storygraph"
            ? [
                this.settings.storygraphSessionCookie,
                this.settings.storygraphRememberToken,
              ]
            : [];
    if (!stored.some((value) => isMissingSecret(this.app, value))) return "";
    const label = GLOBAL_SEARCH_SOURCE_LABELS[providerId] || providerId;
    return `The ${label} setting links to a secret that is not in this device's Keychain (Settings → Keychain): Obsidian keeps secrets on each device, not in the vault. Add it there under the same name, or link it again under Settings → Global Book Search → Sources → ${label}.`;
  }

  /** A report with the missing-secret sentence first, when there is one. */
  private withSecretHint(providerId: string, report: string): string {
    const hint = this.missingSecretHint(providerId);
    return hint ? `${hint}\n\n${report}` : report;
  }

  /** Probe LibraryThing with the saved key; a readable, multi-line report. */
  async checkLibraryThing(): Promise<string> {
    const key = await resolveSecret(this.app, this.settings.librarythingApiKey);
    return this.withSecretHint("librarything", await probeLibraryThing(key));
  }

  /**
   * One test search with the saved StoryGraph login, reported in plain words.
   * The HTTP cache is cleared first so the answer reflects the login as it is
   * now, not an earlier result or pause.
   */
  async checkStoryGraphLogin(): Promise<string> {
    const login = storyGraphLogin(await this.resolveProviderSettings());
    if (!login) {
      return "No StoryGraph login is saved yet. Add it in Settings → Global Book Search → Sources → StoryGraph.";
    }
    clearHttpCache();
    try {
      const books = await new StoryGraphApi(login).getByQuery("dune");
      return this.withSecretHint(
        "storygraph",
        books.length > 0
          ? `StoryGraph login works: a test search found ${books.length} books.`
          : "StoryGraph accepted the request, but a test search found no books. The connection may have failed or StoryGraph may have changed its pages; the developer console has details.",
      );
    } catch (error) {
      return this.withSecretHint("storygraph", toErrorMessage(error));
    }
  }

  async insertMetadata(): Promise<void> {
    try {
      const markdownView = this.app.workspace.getActiveViewOfType(MarkdownView);
      if (!markdownView?.editor) {
        console.warn("Can not find an active markdown view with editor");
        return;
      }

      const editor = markdownView.editor;
      const originalFile = markdownView.file;
      const book = await this.searchBookMetadata(markdownView.file?.basename);
      const renderedContents = await this.noteCreator.getRenderedContents(book);

      // Re-verify the same note is still active after modals closed
      const currentView = this.app.workspace.getActiveViewOfType(MarkdownView);
      if (!currentView || currentView.file !== originalFile) {
        this.showNotice("Active note changed — metadata not inserted.");
        return;
      }

      // The note's own text and properties stay: the book's note is put in
      // front of the text, and fills only properties that are empty.
      const lastLine = editor.lastLine();
      const lastCh = editor.getLine(lastLine).length;
      editor.replaceRange(
        mergeIntoExistingNote(renderedContents, editor.getValue()),
        { line: 0, ch: 0 },
        { line: lastLine, ch: lastCh },
      );
      await new CursorJumper(this.app).jumpToNextCursorLocation();
    } catch (err) {
      console.warn(err);
      this.showNotice(err);
    }
  }

  async createNewBookNote(serviceProvider?: string): Promise<void> {
    try {
      const book = await this.searchBookMetadata(undefined, serviceProvider);

      // Check for duplicate
      const { action, file: existingFile } = await this.checkForDuplicate(book);

      if (action === DuplicateAction.CANCEL) {
        return;
      }

      if (action === DuplicateAction.OPEN_EXISTING && existingFile) {
        await this.openNewBookNote(existingFile);
        return;
      }

      if (action === DuplicateAction.UPDATE_METADATA && existingFile) {
        await this.noteCreator.updateMetadata(existingFile, book);
        new Notice(`Metadata updated in "${existingFile.basename}"`);
        await this.openNewBookNote(existingFile);
        return;
      }

      const targetFile = await this.noteCreator.create(book);
      await this.openNewBookNote(targetFile);
    } catch (err) {
      if (err instanceof Error && err.message !== "Cancelled request") {
        console.warn(err);
        this.showNotice(err);
      }
    }
  }

  async createMultipleCalibreNotes(): Promise<void> {
    try {
      // 1. Search for books via Calibre
      const searchedBooks = await this.openBookSearchModal(
        undefined,
        "calibre",
      );

      // 2. Open multi-select modal to let user pick which ones to import
      const selectedBooks =
        await this.openCalibreMultiSelectModal(searchedBooks);

      if (selectedBooks.length === 0) return;

      const ENRICH_LIMIT = 5;

      // ── PATH A: More than 5 books (No online enrichment) ──────────────────
      if (selectedBooks.length > ENRICH_LIMIT) {
        new Notice(
          `${selectedBooks.length} books selected — notes will be created without online enrichment.`,
        );

        for (const book of selectedBooks) {
          try {
            // Check for duplicate
            const { action, file: existingFile } =
              await this.checkForDuplicate(book);
            if (action === DuplicateAction.CANCEL) continue;
            if (action === DuplicateAction.OPEN_EXISTING && existingFile) {
              await this.openNewBookNote(existingFile);
              continue;
            }
            if (action === DuplicateAction.UPDATE_METADATA && existingFile) {
              await this.noteCreator.updateMetadata(existingFile, book);
              continue;
            }

            // Create note with original Calibre data
            const targetFile = await this.noteCreator.create(book);
            await this.openNewBookNote(targetFile);
          } catch (err) {
            console.warn(`Failed to create note for "${book.title}":`, err);
          }
        }
        return;
      }

      // ── PATH B: 1-5 books (Enrich each one before creation) ───────────────
      for (const book of selectedBooks) {
        const progressModal = new EnrichmentProgressModal(this.app);
        progressModal.open();

        try {
          progressModal.setStatus(`Enriching "${book.title}"...`);

          const bookWithSource = {
            ...book,
            _sourceIds: ["calibre"],
            _sourceLabels: ["Calibre"],
          } as BookWithSource;

          const enrichmentResult = await enrichBookByISBN(
            bookWithSource,
            await this.resolveProviderSettings(),
            (msg) => progressModal.setStatus(msg),
          );

          let enrichedBook = enrichmentResult.book;

          // 6. Conflict resolution
          if (enrichmentResult.conflicts.length > 0) {
            progressModal.setStatus("Resolving data conflicts...");
            const resolved = await new Promise<Book | null>((resolve) => {
              new ConflictResolverModal(this.app, enrichmentResult, (result) =>
                resolve(result),
              ).open();
            });

            if (resolved === null) {
              // User dismissed — cancel this book, move to next
              progressModal.close();
              continue;
            }

            enrichedBook = resolved;
          }

          const { action, file: existingFile } =
            await this.checkForDuplicate(enrichedBook);

          if (action === DuplicateAction.CANCEL) {
            progressModal.close();
            continue;
          }

          if (action === DuplicateAction.OPEN_EXISTING && existingFile) {
            progressModal.markDone("Opening existing note...");
            await this.openNewBookNote(existingFile);
            continue;
          }

          if (action === DuplicateAction.UPDATE_METADATA && existingFile) {
            progressModal.setStatus("Updating existing metadata...");
            await this.noteCreator.updateMetadata(existingFile, enrichedBook);
            progressModal.markDone("Metadata updated successfully.");
            await this.openNewBookNote(existingFile);
            continue;
          }

          const targetFile = await this.noteCreator.create(enrichedBook);

          const sourcesSummary =
            enrichmentResult.sources.length > 1
              ? `Data from: ${enrichmentResult.sources.join(", ")}`
              : "";
          progressModal.markDone(
            sourcesSummary
              ? `Note created. ${sourcesSummary}`
              : "Note created.",
          );

          await this.openNewBookNote(targetFile);
        } catch (err) {
          progressModal.markError(
            err instanceof Error ? err.message : "An error occurred.",
          );
          console.warn(`Enrichment failed for "${book.title}":`, err);

          // Fallback: Attempt to create the note with original data anyway
          try {
            const targetFile = await this.noteCreator.create(book);
            await this.openNewBookNote(targetFile);
          } catch (createErr) {
            console.warn(
              `Also failed to create note for "${book.title}":`,
              createErr,
            );
          }
        }
      }
    } catch (err) {
      if (err instanceof Error && err.message !== "Cancelled request") {
        console.warn(err);
        this.showNotice(err);
      }
    }
  }

  /**
   * Browse Calibre library by tags, series, or authors
   */
  async browseCalibreLibrary(): Promise<void> {
    try {
      const calibreApi = new CalibreApi(
        this.settings.calibreServerUrl,
        this.settings.calibreLibraryId,
      );

      const selectedBooks = await new Promise<Book[]>((resolve, reject) => {
        new CalibreBrowseModal(
          this.app,
          calibreApi,
          this.settings.showCoverImageInSearch,
          (error, books) => {
            if (error) {
              reject(error);
            } else {
              resolve(books || []);
            }
          },
        ).open();
      });

      if (selectedBooks.length === 0) {
        return;
      }

      // Enrich selected books with full details (with concurrency limit)
      const enrichedBooks: Book[] = [];
      const CONCURRENCY_LIMIT = 5;

      for (let i = 0; i < selectedBooks.length; i += CONCURRENCY_LIMIT) {
        const batch = selectedBooks.slice(i, i + CONCURRENCY_LIMIT);
        const batchResults = await Promise.all(
          batch.map(async (book) => {
            if (calibreApi.getBook) {
              return await calibreApi.getBook(book);
            }
            return book;
          }),
        );
        enrichedBooks.push(...batchResults);
      }

      // Create notes for all selected books
      let successCount = 0;
      let skippedCount = 0;
      const errors: string[] = [];
      const totalCount = enrichedBooks.length;
      const progressNotice = new Notice(
        `Importing 0 / ${totalCount} books...`,
        0,
      );

      for (const [index, book] of enrichedBooks.entries()) {
        try {
          progressNotice.setMessage(
            `Importing ${index + 1} / ${totalCount}: ${book.title}`,
          );
          if (this.settings.warnOnDuplicate) {
            const existingFile = this.findExistingNote(book);
            if (existingFile) {
              skippedCount++;
              continue;
            }
          }

          const targetFile = await this.noteCreator.create(book);
          await this.openNewBookNote(targetFile);
          successCount++;
        } catch (err) {
          errors.push(`${book.title}: ${toErrorMessage(err)}`);
        }
      }
      progressNotice.hide();

      let message = `Created ${successCount} book note${successCount !== 1 ? "s" : ""}`;
      if (skippedCount > 0) {
        message += `, skipped ${skippedCount} duplicate${skippedCount !== 1 ? "s" : ""}`;
      }
      if (errors.length > 0) {
        message += `. Failed: ${errors.join(", ")}`;
      }
      new Notice(message);
    } catch (err) {
      if (err instanceof Error && err.message !== "Cancelled request") {
        console.warn(err);
        this.showNotice(err);
      }
    }
  }

  /**
   * Open multi-select modal for Calibre books
   */
  async openCalibreMultiSelectModal(books: Book[]): Promise<Book[]> {
    return new Promise((resolve, reject) => {
      new CalibreMultiSelectModal(
        this.app,
        books,
        this.settings.showCoverImageInSearch,
        (error, selectedBooks) => {
          if (error) {
            reject(error);
          } else {
            resolve(selectedBooks || []);
          }
        },
      ).open();
    });
  }

  async openNewBookNote(targetFile: TFile) {
    if (!this.settings.openPageOnCompletion) return;

    const activeLeaf = this.app.workspace.getLeaf("tab");
    if (!activeLeaf) {
      console.warn("No active leaf");
      return;
    }

    await activeLeaf.openFile(targetFile, { state: { mode: "source" } });
    activeLeaf.setEphemeralState({ rename: "all" });
    await new CursorJumper(this.app).jumpToNextCursorLocation();
  }

  async openBookSearchModal(
    query = "",
    serviceProvider?: string,
  ): Promise<Book[]> {
    return new Promise((resolve, reject) => {
      return new BookSearchModal(
        this,
        query,
        serviceProvider,
        (error, results) => {
          return error ? reject(error) : resolve(results);
        },
      ).open();
    });
  }

  async openBookSuggestModal(books: Book[]): Promise<Book> {
    return new Promise((resolve, reject) => {
      return new BookSuggestModal(
        this.app,
        this.settings.showCoverImageInSearch,
        books,
        (error, selectedBook) => {
          return error ? reject(error) : resolve(selectedBook);
        },
      ).open();
    });
  }

  async loadSettings() {
    this.settings = await this.settingsStore.load();
    if (this.settingsStore.loadFailed) {
      new Notice(
        "Global Book Search could not read its settings file, so the defaults are in use for now. Your saved settings have not been touched.",
        15_000,
      );
    }
    this.applyRuntimeHttpConfig();
  }

  /**
   * Save the settings that changed. Never rejects: a settings file that cannot
   * be read is reported once and left untouched rather than overwritten.
   */
  async saveSettings(): Promise<void> {
    try {
      await this.settingsStore.save(this.settings);
    } catch (error) {
      console.warn("Global Book Search: settings were not saved", error);
      if (!this.didWarnSettingsNotSaved) {
        this.didWarnSettingsNotSaved = true;
        new Notice(
          "Global Book Search could not save your settings because its settings file (data.json in the plugin folder) is unreadable. Nothing was overwritten. If it stays like this, restore or delete that file.",
          15_000,
        );
      }
    }
    this.applyRuntimeHttpConfig();
  }

  /**
   * Persist the in-memory provider-performance history. Like every save, it
   * writes only what changed (normally just the history), so this periodic
   * task can never replace the user's other settings.
   */
  flushProviderHistory(): void {
    const history = serializeHistory();
    // Nothing recorded yet (a fresh install, or no requests this session):
    // leave the file alone rather than create one holding an empty history.
    if (
      this.settings.providerHistory === undefined &&
      Object.keys(history).length === 0
    ) {
      return;
    }
    this.settings.providerHistory = history;
    void this.saveSettings();
  }

  /**
   * Obsidian calls this when data.json was changed outside the plugin, for
   * example by sync from another device. Adopt the new values so a later save
   * cannot write stale ones back.
   */
  onExternalSettingsChange(): void {
    void this.reloadSettingsFromDisk().catch((err) => console.warn(err));
  }

  private async reloadSettingsFromDisk(): Promise<void> {
    // The settings object is updated in place, so every holder of it (the note
    // creator, open modals) sees the new values. The provider history lives in
    // memory and is rewritten by the next flush, so it is not a reason to
    // refresh anything.
    const adopted = (await this.settingsStore.reload(this.settings)).filter(
      (key) => key !== "providerHistory",
    );
    if (adopted.length === 0) return;

    this.applyRuntimeHttpConfig();
    this.settingTab?.refresh();
  }

  onunload() {
    this.flushProviderHistory();
  }

  private applyRuntimeHttpConfig(): void {
    // Keep runtime networking behavior in sync with settings without requiring a reload.
    configureHttp({
      diagnosticsEnabled: !!this.settings?.diagnosticsEnabled,
      cacheEnabled: this.settings?.httpCacheEnabled !== false,
      cacheTtlMs: Math.max(
        0,
        (this.settings?.httpCacheTtlMinutes || 0) * 60_000,
      ),
      rateLimitMs: Math.max(0, this.settings?.httpRateLimitMs || 0),
      maxRetries: Math.max(0, this.settings?.httpMaxRetries ?? 2),
      retryBaseDelayMs: Math.max(0, this.settings?.httpRetryBaseDelayMs ?? 650),
    });
  }

  async createNewBookNoteGlobal(): Promise<void> {
    try {
      // 1. Open global search input modal
      const searchedBooks = await new Promise<BookWithSource[]>(
        (resolve, reject) => {
          new GlobalSearchModal(this, "", (error, results) => {
            if (error) reject(error);
            else resolve(results);
          }).open();
        },
      );

      // 2. Open global suggest modal (source-tagged results)
      const selectedBook = await new Promise<BookWithSource>(
        (resolve, reject) => {
          new GlobalSuggestModal(
            this.app,
            this.settings.showCoverImageInSearch,
            searchedBooks,
            (error, book) => {
              if (error) reject(error);
              else resolve(book);
            },
          ).open();
        },
      );

      // 3. Handle multiple editions (ISBNs)
      let finalTargetBook: BookWithSource = selectedBook;
      if (selectedBook._editions && selectedBook._editions.length > 1) {
        const chosenEdition = await new Promise<BookEdition>((resolve) => {
          new EditionPickerModal(
            this.app,
            selectedBook.title,
            selectedBook._editions,
            (edition) => resolve(edition),
          ).open();
        });
        finalTargetBook = { ...selectedBook, ...chosenEdition };
      }

      // 4. Open progress modal
      const progressModal = new EnrichmentProgressModal(this.app);
      progressModal.open();

      try {
        // 5. Enrich by ISBN
        const enrichmentResult = await enrichBookByISBN(
          finalTargetBook,
          await this.resolveProviderSettings(),
          (msg) => progressModal.setStatus(msg),
        );

        let enrichedBook = enrichmentResult.book;

        // 6. Conflict resolution
        if (enrichmentResult.conflicts.length > 0) {
          progressModal.setStatus("Resolving data conflicts...");
          const resolved = await new Promise<Book | null>((resolve) => {
            new ConflictResolverModal(this.app, enrichmentResult, (result) =>
              resolve(result),
            ).open();
          });

          if (resolved === null) {
            // User dismissed — cancel the whole operation
            progressModal.close();
            return;
          }

          enrichedBook = resolved;
        }

        // 7. Duplicate check
        const { action, file: existingFile } =
          await this.checkForDuplicate(enrichedBook);

        if (action === DuplicateAction.CANCEL) {
          progressModal.close();
          return;
        }

        if (action === DuplicateAction.OPEN_EXISTING && existingFile) {
          progressModal.markDone("Opening existing note...");
          await this.openNewBookNote(existingFile);
          return;
        }

        if (action === DuplicateAction.UPDATE_METADATA && existingFile) {
          progressModal.setStatus("Updating existing metadata...");
          await this.noteCreator.updateMetadata(existingFile, enrichedBook);
          progressModal.markDone("Metadata updated successfully.");
          await this.openNewBookNote(existingFile);
          return;
        }

        // 8. Create note
        const targetFile = await this.noteCreator.create(enrichedBook);

        const sourcesSummary =
          enrichmentResult.sources.length > 1
            ? `Data from: ${enrichmentResult.sources.join(", ")}`
            : "";
        progressModal.markDone(
          sourcesSummary ? `Note created. ${sourcesSummary}` : "Note created.",
        );
        await this.openNewBookNote(targetFile);
      } catch (err) {
        progressModal.markError(
          err instanceof Error ? err.message : "An error occurred.",
        );
        throw err;
      }
    } catch (err) {
      if (err instanceof Error && err.message !== "Cancelled request") {
        console.warn(err);
        this.showNotice(err);
      }
    }
  }

  async createMultipleBookNotesFromIsbns(
    isbns: string[],
    options?: { skipDuplicates?: boolean; openLastCreated?: boolean },
  ): Promise<void> {
    const skipDuplicates = options?.skipDuplicates !== false;
    const openLastCreated = options?.openLastCreated !== false;

    const progressModal = new EnrichmentProgressModal(this.app);
    progressModal.open();

    let createdCount = 0;
    let skippedCount = 0;
    const errors: string[] = [];
    let lastCreated: TFile | undefined;

    try {
      const resolvedSettings = await this.resolveProviderSettings();
      for (let i = 0; i < isbns.length; i++) {
        const isbn = isbns[i];
        progressModal.setStatus(`(${i + 1}/${isbns.length}) ISBN ${isbn}...`);

        try {
          const enrichment = await enrichFromIsbn(
            isbn,
            resolvedSettings,
            (msg) =>
              progressModal.setStatus(`(${i + 1}/${isbns.length}) ${msg}`),
          );

          if (skipDuplicates) {
            const existing = this.findExistingNote(enrichment.book, isbn);
            if (existing) {
              skippedCount++;
              continue;
            }
          } else {
            const { action, file: existingFile } = await this.checkForDuplicate(
              enrichment.book,
            );

            if (action === DuplicateAction.CANCEL) {
              skippedCount++;
              continue;
            }

            if (action === DuplicateAction.OPEN_EXISTING && existingFile) {
              skippedCount++;
              lastCreated = existingFile;
              continue;
            }

            if (action === DuplicateAction.UPDATE_METADATA && existingFile) {
              await this.noteCreator.updateMetadata(
                existingFile,
                enrichment.book,
              );
              createdCount++;
              lastCreated = existingFile;
              continue;
            }
          }

          const targetFile = await this.noteCreator.create(enrichment.book);
          createdCount++;
          lastCreated = targetFile;
        } catch (err) {
          const msg = toErrorMessage(err);
          errors.push(`${isbn}: ${msg}`);
        }
      }

      progressModal.markDone(
        `Done. Created ${createdCount}, skipped ${skippedCount}.`,
      );

      if (openLastCreated && lastCreated) {
        await this.openNewBookNote(lastCreated);
      }

      if (errors.length > 0) {
        new Notice(`Bulk import errors: ${errors.slice(0, 5).join(" | ")}`);
      }
    } catch (err) {
      progressModal.markError(toErrorMessage(err));
      throw err;
    }
  }

  selectServiceAndSearch(_event?: MouseEvent) {
    new ServiceSelectionModal(this).open();
  }
}
