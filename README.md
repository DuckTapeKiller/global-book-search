![Global Book Search](screenshots/cover.png)

<h1 align="center">Global Book Search</h1>

<p align="center">
  <strong>Book notes for Obsidian, built from the best of Goodreads, StoryGraph, Google Books, Open Library, Hardcover, LibraryThing, Apple Books, national libraries, Todos tus libros, Wikidata and your own Calibre library.</strong>
</p>

<p align="center">
  <a href="https://community.obsidian.md/plugins/global-book-search"><img alt="Get it on Obsidian" src="assets/get-it-on-obsidian.svg"></a>
</p>

<p align="center">
  <a href="https://github.com/DuckTapeKiller/global-book-search/releases"><img alt="Downloads" src="https://img.shields.io/github/downloads/DuckTapeKiller/global-book-search/total?logo=obsidian&color=%23483699"></a>
  <a href="https://github.com/DuckTapeKiller/global-book-search/blob/main/manifest.json"><img alt="Version" src="https://img.shields.io/github/manifest-json/v/DuckTapeKiller/global-book-search?logo=obsidian&color=%23483699"></a>
  <a href="https://github.com/DuckTapeKiller/global-book-search"><img alt="Stars" src="https://img.shields.io/github/stars/DuckTapeKiller/global-book-search?style=flat&logo=obsidian&color=%23483699"></a>
  <a href="https://github.com/DuckTapeKiller/global-book-search/issues"><img alt="Open issues" src="https://img.shields.io/github/issues/DuckTapeKiller/global-book-search?logo=obsidian&color=%23483699"></a>
  <a href="https://github.com/DuckTapeKiller/global-book-search/issues?q=is%3Aissue+is%3Aclosed"><img alt="Closed issues" src="https://img.shields.io/github/issues-closed/DuckTapeKiller/global-book-search?logo=obsidian&color=%23483699"></a>
</p>

Search one source or all of them at once, pick the book, and get a note with its title, authors, translator, publisher, pages, ISBNs, genres, description, series and cover, laid out by your own template. When sources disagree, you choose which one wins, field by field.

## Contents

- [Highlights](#highlights)
- [Quick start](#quick-start)
- [Sources](#sources)
- [How a note is built](#how-a-note-is-built)
- [Templates](#templates)
- [Commands](#commands)
- [Settings](#settings)
- [Calibre](#calibre)
- [Mobile](#mobile)
- [Privacy and your data](#privacy-and-your-data)
- [Troubleshooting](#troubleshooting)
- [Installation](#installation)
- [Support and credits](#support-and-credits)

## Highlights

- **Every major book source in one search.** Goodreads, StoryGraph, Google Books, Open Library, Hardcover, LibraryThing and Apple Books, the national libraries of Spain, France and Germany, and Todos tus libros, with the results grouped by book and labelled by source.
- **Fills the gaps for you.** Once you pick a book, the plugin looks it up by ISBN in the other sources and fills in whatever the first one was missing: a translator from the national library, a Spanish synopsis from Todos tus libros, the original title, series, characters and places from Wikidata.
- **Your template, your language.** Ready-made frontmatter in 16 languages, a page of switches to choose and order the properties, or your own template file, with Templater support.
- **Series, translators and editions.** `{{series}}`, `{{seriesNumber}}` and a `[[wikilink]]` to the series; translators from StoryGraph and Goodreads; an edition picker when a book has several ISBNs.
- **No duplicates.** Before creating a note it checks your notes folder by ISBN and by file name, and offers to open or update the note you already have.
- **Covers saved in your vault**, or linked from the web if you prefer.
- **Scan a barcode** with your camera, or **bulk import** a list of ISBNs.
- **Your Calibre library**, searched or browsed by author, series and tag.

## Quick start

1. Install **Global Book Search** from **Settings → Community plugins** (see [Installation](#installation)).
2. Open **Settings → Global Book Search → Notes** and choose the folder for book notes and a frontmatter **Language**.
3. Click the book icon in the ribbon, or run **Global search (all sources)** from the command palette, type a title or ISBN and pick a result.

Goodreads, Open Library, Apple Books, the national libraries, Todos tus libros and Wikidata work straight away. For the other sources, see [Sources](#sources): each needs a key or a login that takes a minute or two to set up, and the settings explain every step.

## Sources

| Source | Setup | What it is good for |
| --- | --- | --- |
| **Goodreads** | None | The most complete source: translators, original titles, first publication, series, genres, characters, places, ASINs. |
| **Open Library** | None | The exact edition an ISBN names, often with its original title and translator; open data and covers. |
| **Google Books** | None; a free API key is recommended | Descriptions, categories, a wide catalogue in many languages. |
| **StoryGraph** | Your StoryGraph login | The exact edition you pick, with its series, translators, full description, moods, pace and content warnings. |
| **Hardcover** | A personal API token | The exact edition an ISBN names, with its translators, narrators, language and format; editions in your language when you search by title; readers' content warnings. |
| **LibraryThing** | A free API token | Common Knowledge: characters, places, first words, dedications and more. |
| **Apple Books** | None | The ebooks in your country's Apple Books store: a publisher's description, genres in your language and a large cover. |
| **National libraries** (BNE, BnF, DNB) | None | The record of each edition published in Spain, France or Germany: translator, original title and language, publisher, date and pages. A search by ISBN goes to the library of the ISBN's country; a search by title to the one chosen under **Sources**. |
| **Todos tus libros** | None; searched by ISBN only | The books on sale in Spanish bookshops: the publisher's Spanish synopsis, translator, binding, page count and categories. Its covers carry a watermark, so the plugin never uses them. |
| **Wikidata** | None | Facts about the work, in your language: original title and language, first publication, genres, series, characters and places. Used by global search only. |
| **Calibre** | Calibre's content server | Your own library, searched or browsed. |

In a global search, Apple Books, the national library, Todos tus libros and Wikidata fill only what the other sources leave empty, unless you put them first for a field under **Search & merging**, and each can be switched off under **Sources**. Fable and the Library of Congress can also supply a few fields; they are used only for the fields where you choose them under **Search & merging**.

### What each source provides

Every note starts from the same default set of values: title, authors, translator, publisher, dates, pages, ISBNs, description and cover. The sources differ in which of those they have, and some provide more: moods and pace, content warnings, characters and places, first words and dedications. Each value is a template variable, so a note shows it only when your template has the variable.

| Variable | Goodreads | StoryGraph | Hardcover | Open Library | Google Books | LibraryThing |
| --- | :-: | :-: | :-: | :-: | :-: | :-: |
| `{{title}}`, `{{author}}`, `{{publisher}}`, `{{publishDate}}`, `{{totalPage}}`, `{{isbn13}}`, `{{coverUrl}}` | ✓ | ✓ | ✓ | ✓ | ✓ | some |
| `{{description}}` | ✓ | ✓ | ✓ | ✓ | ✓ | – |
| `{{categories}}` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `{{translator}}`, `{{narrator}}` | ✓ | ✓ | ✓ | some | – | – |
| `{{originalTitle}}` | ✓ | – | – | some | – | – |
| `{{firstPublishDate}}` | ✓ | year | ✓ | – | – | – |
| `{{language}}`, `{{format}}` | ✓ | ✓ | ✓ | ✓ | – | – |
| `{{series}}`, `{{seriesNumber}}` | ✓ | ✓ | ✓ | – | – | – |
| `{{asin}}` | ✓ | ✓ | ✓ | – | – | – |
| `{{moods}}` | – | ✓ | ✓ | – | – | – |
| `{{pace}}` | – | ✓ | – | – | – | – |
| `{{contentWarnings}}` | – | ✓ | ✓ | – | – | – |
| `{{contentWarningsGraphic}}`, `{{contentWarningsModerate}}`, `{{contentWarningsMinor}}` | – | ✓ | – | – | – | – |
| `{{characters}}` | ✓ | – | ✓ | – | – | ✓ |
| `{{places}}` | ✓ | – | – | – | – | ✓ |
| `{{firstWords}}`, `{{lastWords}}`, `{{quotes}}`, `{{dedication}}`, `{{events}}`, `{{blurbers}}`, `{{relatedMovies}}`, `{{originalLanguage}}` | – | – | – | – | – | ✓ |

"Some" means the source has the value for some books only. Calibre fills what your own library holds.

The sources that need no setup fill these:

- **Apple Books:** `{{title}}`, `{{author}}`, `{{description}}`, `{{categories}}`, `{{publishDate}}`, `{{coverUrl}}`, `{{link}}`, and the ebook's `{{isbn13}}` when Apple names its cover after it.
- **National libraries:** `{{title}}`, `{{subtitle}}`, `{{author}}`, `{{translator}}`, `{{narrator}}` (BNE), `{{originalTitle}}`, `{{originalLanguage}}`, `{{language}}`, `{{publisher}}`, `{{publishDate}}`, `{{totalPage}}`, `{{isbn13}}`, `{{categories}}` and, from BnF, `{{description}}`. Their series statements are left out: they usually name a publisher's collection, not a series of stories.
- **Todos tus libros:** `{{title}}`, `{{author}}`, `{{translator}}`, `{{description}}`, `{{publisher}}`, `{{publishDate}}`, `{{totalPage}}`, `{{format}}` (the binding), `{{categories}}`, `{{language}}`, `{{originalLanguage}}`, `{{isbn13}}`, and `{{series}}` when the title names it. Never a cover.
- **Wikidata:** `{{originalTitle}}`, `{{originalLanguage}}`, `{{firstPublishDate}}`, `{{categories}}`, `{{series}}`, `{{seriesNumber}}`, `{{characters}}` and `{{places}}`.

**How the plugin chooses.** A search in one source fills the note from that source alone. A global search asks every source about the edition you chose and takes each value from the first source in its order under **Settings → Global Book Search → Search & merging** that has it. Values without an order there come from the source you chose, then Goodreads, StoryGraph, Google Books, Open Library and the rest. When sources disagree on the title, author, publisher, date, pages or categories, you see the options side by side and choose.

The Hardcover token, the LibraryThing token and the StoryGraph login are kept in Obsidian's secret storage (**Settings → Keychain**), not in your vault's files. Obsidian keeps secrets on each device, so a vault synced to a phone or another computer needs them added to that device's Keychain too; until then the source's status reads "Token not on this device". In **Settings → Global Book Search → Sources**, every source that needs setting up has a status label, a step-by-step guide and, where possible, a test button.

<p align="center">
  <img src="screenshots/settings-sources.png" alt="Source settings with status labels" width="720"><br>
  <sub>Each source shows whether it is ready, and how to set it up.</sub>
</p>

<details>
<summary><strong>StoryGraph: add your login</strong></summary>

StoryGraph has no public API and puts a Cloudflare check in front of every request that is not signed in, so anonymous searches fail with HTTP 403. Signed-in requests are answered normally, so the plugin uses your own login: two cookies from your browser.

1. Sign in at [app.thestorygraph.com](https://app.thestorygraph.com) with **Remember me** ticked.
2. Open the browser's developer tools and find the cookies:
   - **Chrome, Edge or Brave:** Cmd+Option+I (Mac) or F12, then **Application → Cookies → https://app.thestorygraph.com**.
   - **Firefox:** Cmd+Option+I (Mac) or F12, then **Storage → Cookies → https://app.thestorygraph.com**.
   - **Safari:** turn on **Settings → Advanced → Show features for web developers**, then **Develop → Show Web Inspector → Storage → Cookies**.
3. Copy the values of `_storygraph_session` and `remember_user_token`.
4. In **Settings → Global Book Search → Sources → StoryGraph**, click **Link…** beside each cookie, create a secret and paste the value.
5. Press **Test login**. The command **Test StoryGraph login** does the same.

<p align="center">
  <img src="screenshots/settings-storygraph.png" alt="StoryGraph login settings with the guide open" width="680"><br>
  <sub>The StoryGraph login, saved and ready, with its guide open.</sub>
</p>

> [!WARNING]
> These two values work like your password: anyone who has them can use your StoryGraph account. The plugin keeps them in Obsidian's secret storage and sends them only to `app.thestorygraph.com`. Never share them.

When they expire, the plugin says StoryGraph did not accept the login; repeat the steps. Without a login, StoryGraph searches tell you a sign-in is needed, and global search simply carries on without StoryGraph. This is an unofficial client acting as you, so StoryGraph can change how it treats it at any time.

</details>

<details>
<summary><strong>Google Books: get a free API key</strong></summary>

Google Books works without a key, but the free quota it shares with every user often runs out (HTTP 429). Your own key avoids that.

1. Open the [Credentials page](https://console.cloud.google.com/apis/credentials) of Google Cloud Console, and choose or create a project if it asks.
2. Choose **Create credentials → API key** and copy the key.
3. Optionally choose **Restrict key**: if **Books API** is listed under API restrictions, select it; otherwise leave the key unrestricted.
4. Paste the key into **Sources → Google Books → API key** and press **Save key**.

You don't need to find the API in the API Library. Google lists it as "Books API", and its documentation says to skip enabling it when it isn't listed.

</details>

<details>
<summary><strong>Hardcover: add your API token</strong></summary>

1. Sign in at [hardcover.app](https://hardcover.app).
2. Open [hardcover.app/account/api](https://hardcover.app/account/api) (your account settings → Hardcover API) and click **New API Key**.
3. Give it a name, choose how long it lasts, and tick the scopes `read:catalog` (searches, books and editions) and `read:me` (for the **Test** button).
4. Copy the token; Hardcover shows it only once.
5. In **Sources → Hardcover**, click **Link…**, create a secret and paste the token, then press **Test**.

A token stops working on the date chosen for it. Hardcover then refuses it, and the plugin says so; make a new one and paste it into the same secret under **Settings → Keychain**.

</details>

<details>
<summary><strong>LibraryThing: add your API token</strong></summary>

The plugin searches LibraryThing through its Talpa Search API, which needs a free API token.

1. Sign in to [LibraryThing](https://www.librarything.com), or create a free account. A Talpa Search account is not the same and has no tokens.
2. Open [Your Tokens](https://www.librarything.com/developer/tokens) in LibraryThing's Developer Hub while signed in and copy your API token.
3. In **Sources → LibraryThing**, click **Link…**, create a secret and paste the token, then press **Test**.

The free token allows 50 searches a day, one per second; for more, LibraryThing asks you to write to talpa@librarything.com.

A LibraryThing search for an ISBN finds only books that list that ISBN, and the note is that edition; a search by title takes the edition in your language when there is one.

LibraryThing refuses automated requests for its own book pages, so the Common Knowledge variables come from the Wayback Machine's latest copy of the book's page on LibraryThing, which can be months old. A book the Wayback Machine has never saved has no Common Knowledge, and when the archive cannot be read (it limits how often it answers), the note is made without it and a notice says why. **Test** checks both the token and the archive.

</details>

## How a note is built

When you pick a result in **Global search (all sources)**:

<p align="center">
  <img src="screenshots/global-search.png" alt="Global search results labelled by Goodreads, Open Library, StoryGraph, Hardcover and LibraryThing" width="640"><br>
  <sub>One search, every source: each result is labelled with every source that found it, LibraryThing included.</sub>
</p>

1. **Edition.** If the book has several editions with different ISBNs, you choose one.
2. **ISBN.** If the chosen edition has no ISBN (Goodreads keeps some of its best-known editions without one), the plugin looks for its twin: the same title, publisher, page count, binding and language, first in Goodreads' own list of the book's editions, then in Hardcover's and Open Library's (and Google Books' with an API key). It takes the ISBN only when exactly one edition matches; when two printings could be it, the note gets no ISBN rather than another edition's. A result that is a book rather than an edition takes the edition a source knows best.
3. **Goodreads** is fetched by ISBN for its detailed metadata.
4. **The other sources** are asked by ISBN at the same time: Google Books, StoryGraph and Open Library, plus Hardcover and LibraryThing when set up, including those that had found the book in the search. Alongside them, the national library of the ISBN's country, Todos tus libros (for books that Spanish bookshops may sell), Apple Books and Wikidata are asked too; they fill only the fields still empty after merging, one source per field, so they never open the conflict window. StoryGraph and Hardcover answer only for that exact edition. LibraryThing's search cannot look up an ISBN (it matches the digits as words), so it is asked for the title and author, and only a work that lists the ISBN or has the same title is used: never another book's Common Knowledge.
5. **Merging.** For each field the plugin takes the value from the source you prefer (**Search & merging**). If sources disagree on the title, author, publisher, date, pages or categories, you see the options side by side and choose: the value your preferences picked is already selected, and **Most frequent** marks the one that most sources gave.
6. **Duplicate check.** If a note for the book already exists, you can open it, update its metadata, create another anyway or cancel. **Update metadata** refreshes only the properties your template fills in from the book: fixed values such as `Read: false` or an empty `Date read:` keep what you wrote, and a value the sources leave empty never erases one the note already has.
7. **The note** is written from your template, the cover is saved to your vault (in Local cover mode, as JPG, PNG or WebP under **Notes → Cover file format**, converted when the source serves another format; on iPhone and iPad, which cannot write WebP, a cover is kept in its own format), and Templater runs if you use it.

<table>
  <tr>
    <td align="center" valign="top" width="44%">
      <img src="screenshots/conflicts.png" alt="The conflict window, one card per distinct value"><br>
      <sub>When sources disagree, you pick the value. Sources that agree share one card.</sub>
    </td>
    <td align="center" valign="top" width="56%">
      <img src="screenshots/book-note.png" alt="A finished book note with properties, cover and summary"><br>
      <sub>The finished note: translator from StoryGraph, series from Goodreads, cover saved in the vault.</sub>
    </td>
  </tr>
</table>

Searching a single source skips the merging: the note is built from that source alone, after it fetches the book's details.

## Templates

The frontmatter comes from **Notes → Frontmatter**, which offers ready-made templates in 16 languages (Spanish, English, French, German, Italian, Portuguese, Dutch, Russian, Simplified Chinese, Japanese, Korean, Arabic, Hindi, Bengali, Indonesian and Urdu), or from your own **Template file**. Spanish is the default. **Content** sets the body of the note.

**Settings → Properties** lists every value a note can hold, grouped, with the sources that provide each one and what they need (a token or a login). A switch adds or removes the value's line, and the arrows of the **Order** list move any property up or down. The page edits the frontmatter template above, so the two always match: a value switched on is added where the built-in templates would put it, named in your template's language (or the one chosen in **Names of new properties**), and lines you wrote yourself stay as they are and move like the others. A value used inside a line of yours, such as `Full title: {{title}}: {{subtitle}}`, is shown as in use and changed in the template. When a **Template file** is set, new notes take their properties from that file, and the page says so.

<table>
  <tr>
    <td align="center" valign="top" width="50%">
      <img src="screenshots/properties-order.png" alt="The Properties page: names of new properties and the Order list with arrows"><br>
      <sub>The properties new notes get, in order. The arrows move any of them, your own lines included.</sub>
    </td>
    <td align="center" valign="top" width="50%">
      <img src="screenshots/properties-values.png" alt="Moods, pace and content warnings, each with a switch and its sources"><br>
      <sub>Each value with a switch, the sources that provide it and what they need.</sub>
    </td>
  </tr>
</table>

<details>
<summary><strong>The English template</strong></summary>

```yaml
---
Title: {{title}}
Original title: {{originalTitle}}
Author: {{author}}
Translator: {{translator}}
Prologue: ""
Description: "{{description}}"
Total Pages: "{{totalPage}}"
Publisher: {{publisher}}
Categories: {{categories}}
isbn 10: "{{isbn10}}"
isbn 13: "{{isbn13}}"
Asin: {{asin}}
Published: {{publishDate}}
Date read:
Cover: "{{localCoverImage}}"
Link: {{link}}
Tags: {{tags}}
Read: false
---
```

</details>

### Variables

| Variable | What it holds |
| --- | --- |
| `{{title}}`, `{{subtitle}}`, `{{originalTitle}}` | The edition's title and subtitle, and the original title of a translated work. |
| `{{author}}`, `{{authors}}` | The first author, or all of them. |
| `{{translator}}`, `{{narrator}}` | The translators, however Goodreads, StoryGraph or Hardcover credits them ("Translator", "Traductor", "Translator, Introduction"…), and an audiobook's narrators. A translator that one source lists as an author is kept out of `{{authors}}` when another source credits them as the translator. |
| `{{description}}` | The summary. |
| `{{publisher}}`, `{{publishDate}}`, `{{totalPage}}` | The edition's publisher, publication date and page count. |
| `{{firstPublishDate}}` | When the work first came out, such as `1980/09/01` for *The Name of the Rose* in any edition (Goodreads, Hardcover; StoryGraph gives the year). |
| `{{language}}`, `{{format}}` | The edition's language and format, such as `Spanish` and `Paperback` or `Kindle Edition` (Goodreads, StoryGraph, Hardcover). |
| `{{moods}}`, `{{pace}}` | StoryGraph's moods (`adventurous, dark`) and pace (`fast-paced`); Hardcover's readers' moods when StoryGraph has none. |
| `{{contentWarnings}}` | The content warnings readers reported, separated by commas, most serious first: StoryGraph's, or Hardcover's when StoryGraph has none. |
| `{{contentWarningsGraphic}}`, `{{contentWarningsModerate}}`, `{{contentWarningsMinor}}` | StoryGraph's warnings by how much of the book they take up. StoryGraph's readers can file a warning under more than one level; each goes under the level most of them chose, most reported first, and warnings reported by fewer than a tenth as many readers as the most reported one are left out. |
| `{{isbn13}}`, `{{isbn10}}`, `{{asin}}` | Identifiers. |
| `{{categories}}` | Genres and categories, separated by commas. |
| `{{characters}}`, `{{places}}` | The book's characters, separated by commas, and its settings, separated by semicolons (Goodreads, LibraryThing; Hardcover's characters without spoilers). |
| `{{series}}`, `{{seriesNumber}}`, `{{seriesLink}}` | The series, the book's position in it (`1`, `0.5`, `1-3`) and a `[[wikilink]]` to it. |
| `{{localCoverImage}}`, `{{coverUrl}}` | The cover saved in your vault (a `[[wikilink]]` in Local mode, the address in Remote mode) and the cover's web address. |
| `{{link}}` | The book's page at the source. |
| `{{tags}}` | An author tag and a title tag, each with the prefix from **Notes → Tags**. |

<details>
<summary><strong>LibraryThing Common Knowledge variables</strong></summary>

Filled only when LibraryThing has the data, and empty for other sources: `{{events}}`, `{{firstWords}}`, `{{lastWords}}`, `{{quotes}}`, `{{dedication}}`, `{{blurbers}}`, `{{relatedMovies}}` and `{{originalLanguage}}`. `{{characters}}` and `{{places}}` come from Goodreads as well. In a global search they are kept whichever source is primary.

Names are separated by semicolons (`{{characters}}`, `{{places}}`, `{{events}}`, `{{blurbers}}`, `{{relatedMovies}}`); passages by a vertical bar, so several quotations, or the first words in more than one translation, stay whole: `"Never laugh at live dragons, Bilbo you fool!" | This thing all things devours…`. LibraryThing shows a quotation from another language's Common Knowledge when a book has none in English, and so does the note.

```yaml
Characters: "{{characters}}"
Places: "{{places}}"
First words: "{{firstWords}}"
Original language: {{originalLanguage}}
```

</details>

### Series

The series variables are not in the ready-made templates; add the ones you want:

```yaml
Series: "{{seriesLink}}"
Series name: "{{series}}"
Series number: "{{seriesNumber}}"
```

They come from Goodreads and Calibre. **Notes → Enable series linking** controls `{{seriesLink}}`: when it is off, no `[[wikilinks]]` are created while `{{series}}` and `{{seriesNumber}}` keep working. Goodreads lists some books in several series (a main series, a sub-series, foreign-language collections); the plugin uses the main one.

### Modifiers

Add `:raw` or `:url` to any variable, or both in order:

- `:raw` removes the `[[ ]]` round a wikilink, leaving the path.
- `:url` encodes the value for use in a link (spaces become `%20`).

```text
Cover: "{{localCoverImage:raw:url}}"   →  Cover: "images/foo%20bar.png"
![[{{localCoverImage:raw}}|150]]       →  ![[images/foo bar.png|150]]
```

### Writing templates that stay valid

> [!TIP]
> - Quote values that can contain a colon, a quote mark or a `#`: titles, descriptions and links. `Title: "{{title}}"`.
> - Leave `{{tags}}` unquoted on its own line, `tags: {{tags}}`, so it becomes a proper list.
> - Wikilinks such as `{{seriesLink}}` and `{{localCoverImage}}` are quoted for you if you forget.

### Dates, Templater and inline values

- In a **template file**, `{{date}}` and `{{time}}` insert today's date and the time, with an optional format and offset: `{{date:YYYY-MM-DD}}`, `{{date+7d}}`.
- In the **file name**, `{{DATE}}` and `{{DATE:YYYY}}` do the same.
- `<%= book.title %>` reads a field of the book, and `<%= book.authors[1] %>` reads one item of a list.
- If the [Templater](https://github.com/SilentVoid13/Templater) plugin is installed and is not already set to run on new files, the plugin runs it on each new note, so Templater commands in your template work.

## Commands

| Command | What it does |
| --- | --- |
| **Global search (all sources)** | Search every source at once and build the note from all of them. |
| **Create new book note** | Search your default source and create a note. |
| **Insert the metadata** | Search, then insert the result into the note you are editing. What the note already has stays: its text follows the new content, and its properties keep their values; the book fills only the empty or missing ones. |
| **Search Goodreads**, **Google Books**, **Open Library**, **StoryGraph**, **Hardcover**, **LibraryThing** | Search one source. |
| **Search Apple Books**, **Search a national library**, **Search Todos tus libros (by ISBN)** | Search one of the sources that need no setup; the national library is the one chosen under **Sources** (an ISBN goes to its country's). |
| **Search Calibre (multi-select)** | Find books in Calibre and import several at once. |
| **Browse Calibre library** | Browse Calibre by author, series or tag. |
| **Bulk import from ISBN list** | Paste a list of ISBNs and create a note for each. |
| **Test StoryGraph login**, **Test Hardcover connectivity**, **Test LibraryThing connectivity** | Check a login or token. |
| **Clear search history** | Forget recent searches. |

The ribbon's book icon opens a window with **Global search**, **Calibre** and **Bulk import**, and a button per source if you turn that on under **Sources**.

## Settings

<p align="center">
  <img src="screenshots/settings-pages.png" alt="The plugin settings, organised in six pages" width="720"><br>
  <sub>Settings are grouped in pages.</sub>
</p>

| Page | What you set there |
| --- | --- |
| **Notes** | Where notes go and how they are named, the frontmatter, template file and body, tags, series linking and covers. |
| **Properties** | Which values new notes record and in what order, with where each value comes from. |
| **Sources** | The default source, language and search options, each source's key or login with a guide and a test button, the national library searched by title, and switches for the sources that need no setup. |
| **Search & merging** | The duplicate warning, search history, and which source wins each field. |
| **Diagnostics** | Network settings and how each source has performed over the last three days. |
| **Support** | Ko-fi, bug reports and the installed version. |

On Obsidian 1.13 and later the six pages are Obsidian's own settings pages, so every setting also turns up in Obsidian's settings search (try "cookie" or "series"). Older versions of Obsidian show the same pages as tabs.

## Calibre

Turn on Calibre's content server (**Connect/share → Start Content server**, and **Preferences → Sharing over the net** to start it with Calibre), then enter its address and library ID under **Sources → Calibre**.

- **Search Calibre (multi-select)** imports several books at once. With five or fewer, each is enriched from the online sources; with more, notes use Calibre's data alone, to keep the import quick. An ISBN typed on its own finds the book by its ISBN, in either form.
- **Browse Calibre library** lists your library by author, series or tag and always uses Calibre's own data.

## Mobile

The plugin runs on iOS and Android. A few things to know:

- Copying StoryGraph's cookies needs a browser's developer tools, so do that on a computer.
- If a source works on your computer but not on your phone, check its key or login under **Sources** on the phone.
- To reach Calibre from a phone, use the computer's network address (such as `http://192.168.1.50:8080`), not `localhost`.

## Privacy and your data

- The plugin talks only to the sources you use and the sites that host their covers, to Fable and the Library of Congress if you choose them, to your Calibre server, and, when a Goodreads or LibraryThing page is blocked, to the public archives `web.archive.org` and `archive.ph`. The sources that need no setup are `itunes.apple.com` (Apple Books), `catalogo.bne.es`, `catalogue.bnf.fr` and `services.dnb.de` (national libraries), `www.todostuslibros.com` and `www.wikidata.org`; switch any of them off under **Sources**. There is no analytics or tracking.
- The Hardcover token, LibraryThing token and StoryGraph login live in Obsidian's secret storage and are sent only to their own services. The Google Books key is stored in the plugin's settings file (`data.json`).
- Settings are saved key by key, so the plugin never writes old values over settings changed on another device, and it leaves an unreadable settings file untouched.

## Troubleshooting

**Diagnostics → Service performance** shows how each source has done over the last three days, with the last error, so you can see at a glance which one is failing and why.

<p align="center">
  <img src="screenshots/service-performance.png" alt="Service performance panel" width="680"><br>
  <sub>Here Google Books' shared quota had run out (HTTP 429), the usual reason to add your own key.</sub>
</p>

| What you see | What to do |
| --- | --- |
| "StoryGraph only answers signed-in requests" | Add your StoryGraph login under **Sources → StoryGraph**. |
| "StoryGraph did not accept your login" | The cookies have expired. Sign in again and copy fresh values. |
| "Google Books' free shared quota has run out" | Add your own free API key under **Sources → Google Books**. |
| A Goodreads note misses the publisher or ISBN | Goodreads blocked the book page and the fallbacks could not fill everything. Try again later, or use global search to fill the gaps from other sources. |
| "Hardcover did not accept your token" | The token has expired or was revoked. Make a new one (see **Hardcover: add your API token**) and paste it into the same secret. |
| "Token not on this device" next to a source | The setting links to a secret this device's Keychain does not have. Add the token under **Settings → Keychain** with the same name. |
| LibraryThing's Common Knowledge fields are empty | The notice after the note says why: the Wayback Machine has no copy of the book's LibraryThing page, or it was limiting requests (try again in a few minutes). **Test LibraryThing connectivity** reads one archived page to check. |
| A source keeps failing | Open **Diagnostics**: the service performance panel shows what went wrong. Use **Copy report** when you open an issue. |

## Installation

**From Obsidian:** open **Settings → Community plugins → Browse**, search for **Global Book Search**, install it and turn it on.

**By hand:** download `main.js`, `manifest.json` and `styles.css` from the [latest release](https://github.com/DuckTapeKiller/global-book-search/releases), put them in `<your vault>/.obsidian/plugins/global-book-search/`, then turn the plugin on under **Settings → Community plugins**.

## Support and credits

If Global Book Search is useful to you, you can support its development on [Ko-fi](https://ko-fi.com/ducktapekiller). Bug reports and ideas are welcome in the [issues](https://github.com/DuckTapeKiller/global-book-search/issues).

Global Book Search is made and maintained by **DuckTapeKiller**. It builds on [obsidian-book-search-plugin](https://github.com/anpigon/obsidian-book-search-plugin) by anpigon. Released under the [MIT licence](LICENSE).
