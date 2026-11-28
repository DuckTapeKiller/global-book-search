import {
  hasCommonKnowledge,
  parseCommonKnowledge,
  parseGenres,
  parseAuthor,
  parseWorkPage,
  parseTalpaResults,
  parseOpenLibraryData,
  pickLocalizedEdition,
  newestCdxTimestamp,
  pickTalpaWork,
  stripTags,
  talpaRefusal,
} from "@apis/librarything_api";

// A slice of a real archived (Wayback) LibraryThing work page — English locale,
// plain `<dt>Label</dt>` Common Knowledge, un-rewritten /author/ and /genre/ links.
const WORK_HTML = `
<meta property="og:title" content="The Trial by Franz Kafka"/>
<div id="newwork_ck_table"><dl class="loving comfort joined">
<dt>Canonical title</dt><dd>The Trial</dd>
<dt>Original title</dt><dd>Der Prozess</dd>
<dt>Alternate titles*</dt><dd>Der Proceß; Der Process</dd>
<dt>Original publication date</dt><dd>1925-04-26</dd>
<dt>People/Characters</dt><dd><a href="/character/x">Josef K.</a>; <a href="/character/y">Fräulein Bürstner</a></dd>
<dt>Important places</dt><dd>Prague, Czech Republic</dd>
<dt>Last words</dt><dd><span class="note">(Click to show.)</span><span class="hid">"Like a dog!" he said.</span></dd>
<dt>Original language</dt><dd>German</dd>
</dl></div>
<div class="ais_aname"><a href="/author/kafkafranz" >Franz Kafka</a></div>
<div id="section_classification"><dl><dt>Genres</dt><dd>
<a href="/genre/58/Fiction-and-Literature" class="" >Fiction and Literature</a>,
<a href="/genre/8/General-Fiction" class="" >General Fiction</a></dd></dl></div>`;

describe("stripTags", () => {
  it("removes tags and decodes entities", () => {
    expect(stripTags("<a>Der Proce&szlig;</a>")).toBe("Der Proceß");
  });
});

describe("parseCommonKnowledge (English labels)", () => {
  it("maps English dt labels to Book fields", () => {
    const ck = parseCommonKnowledge(WORK_HTML);
    expect(ck.title).toBe("The Trial");
    expect(ck.originalTitle).toBe("Der Prozess");
    expect(ck.publishDate).toBe("1925-04-26");
    expect(ck.characters).toBe("Josef K.; Fräulein Bürstner");
    expect(ck.places).toBe("Prague, Czech Republic");
    expect(ck.originalLanguage).toBe("German");
  });

  it("strips the spoiler prompt from last words", () => {
    const ck = parseCommonKnowledge(WORK_HTML);
    expect(ck.lastWords).toBe('"Like a dog!" he said.');
  });
});

describe("parseGenres / parseAuthor", () => {
  it("extracts genres from the classification section", () => {
    expect(parseGenres(WORK_HTML)).toBe(
      "Fiction and Literature, General Fiction",
    );
  });
  it("extracts the primary author", () => {
    expect(parseAuthor(WORK_HTML)).toBe("Franz Kafka");
  });
});

describe("parseWorkPage", () => {
  it("assembles a Book from the archived page", () => {
    const b = parseWorkPage(
      WORK_HTML,
      "https://www.librarything.com/work/2152",
    );
    expect(b.title).toBe("The Trial");
    expect(b.originalTitle).toBe("Der Prozess");
    expect(b.publishDate).toBe("1925"); // year only
    expect(b.author).toBe("Franz Kafka");
    expect(b.authors).toEqual(["Franz Kafka"]);
    expect(b.categories).toBe("Fiction and Literature, General Fiction");
    expect(b.characters).toBe("Josef K.; Fräulein Bürstner");
    expect(b.originalLanguage).toBe("German");
  });
});

describe("parseTalpaResults", () => {
  const payload = {
    response: {
      results: 161,
      resultlist: [
        {
          rank: 1,
          title: "The Trial",
          work_id: 2152,
          isbns: ["9780805209990", "9780099428657"],
        },
        { rank: 2, title: "No-ISBN Work", work_id: 99999, isbns: [] },
        { rank: 3, title: "Bad", work_id: 0 },
      ],
    },
  };

  it("maps Talpa results to Book stubs with work id + ISBN + cover", () => {
    const books = parseTalpaResults(payload);
    expect(books).toHaveLength(2); // work_id 0 skipped
    expect(books[0].title).toBe("The Trial");
    expect(books[0].sourceId).toBe("2152");
    expect(books[0].sourceProvider).toBe("librarything");
    expect(books[0].isbn13).toBe("9780805209990");
    expect(books[0].coverUrl).toContain("covers.openlibrary.org");
    expect(books[0].link).toBe("https://www.librarything.com/work/2152");
    // The work's ISBN sample, for global search to find its row.
    expect(books[0].workIsbns).toEqual(["9780805209990", "9780099428657"]);
    // no-ISBN result still maps, just without a cover
    expect(books[1].sourceId).toBe("99999");
    expect(books[1].coverUrl).toBe("");
    expect(books[1].workIsbns).toBeUndefined();
  });

  it("returns [] for an error/empty payload", () => {
    expect(parseTalpaResults({ error: { code: 2 } })).toEqual([]);
    expect(parseTalpaResults(null)).toEqual([]);
  });
});

describe("parseOpenLibraryData", () => {
  it("pulls author + pages + publisher + year + genres + work key (jscmd=details)", () => {
    const json = {
      "ISBN:9780805210408": {
        details: {
          authors: [{ name: "Franz Kafka" }],
          number_of_pages: 281,
          publishers: ["Schocken Books"],
          publish_date: "1995",
          subjects: ["Fiction", "Trials"],
          works: [{ key: "/works/OL498463W" }],
        },
      },
    };
    const d = parseOpenLibraryData(json, "9780805210408");
    expect(d.author).toBe("Franz Kafka");
    expect(d.totalPage).toBe(281);
    expect(d.publisher).toBe("Schocken Books");
    expect(d.publishDate).toBe("1995");
    expect(d.categories).toBe("Fiction, Trials");
    expect(d.workKey).toBe("/works/OL498463W");
  });

  it("returns {} when the ISBN isn't found", () => {
    expect(parseOpenLibraryData({}, "9780000000000")).toEqual({});
  });
});

describe("pickLocalizedEdition", () => {
  const editions = {
    entries: [
      { title: "The Trial", languages: [{ key: "/languages/eng" }] },
      {
        title: "Proceso",
        languages: [{ key: "/languages/spa" }],
        publishers: ["Independently Published"],
      },
      {
        title: "El proceso",
        languages: [{ key: "/languages/spa" }],
        number_of_pages: 308,
        publishers: ["Cátedra"],
        isbn_13: ["9788437608563"],
        covers: [12345],
      },
    ],
  };

  it("picks the best edition in the requested language", () => {
    const e = pickLocalizedEdition(editions, "spa");
    expect(e?.title).toBe("El proceso");
    expect(e?.totalPage).toBe(308);
    expect(e?.publisher).toBe("Cátedra");
    expect(e?.isbn13).toBe("9788437608563");
    expect(e?.coverUrl).toContain("/b/id/12345-L.jpg");
  });

  it("returns null when no edition matches the language", () => {
    expect(pickLocalizedEdition(editions, "fre")).toBeNull();
  });
});

// Rows of real archived pages after the 2024 redesign (The Trial, 2026; The
// Name of the Rose, 2025), with what made them hard to read: several values
// split by rules, a long value cut by a "show all" link in mid-word, a movie
// link holding markup in its attribute, year links after a date, two spoiler
// prompts.
const REDESIGN_HTML = `
<div id="newwork_ck_table"><dl class="loving comfort joined">
<dt>Original publication date</dt><dd>1983 (English translation) <span class="fwikiAutoLinks">(<a class="fwikiAutoLink" href="/commonknowledge/search.php?q=English+translation">English translation</a>)</span></dd>
<dt>Important events*</dt><dd><a target="_top" href="/events/Edat+mitjana+S+XIV" class="" >Edat mitjana S XIV</a> <span class="fwikiAutoLinks">(<a class="fwikiAutoLink" href="/commonknowledge/search.php?q=600">600</a> | <a class="fwikiAutoLink" href="/commonknowledge/search.php?q=1500">1500</a>)</span></dd>
<dt>Related movies</dt><dd><a target="_top" href=" <span class=&quot;fwikiAutoLinks&quot;>(<a class=&quot;fwikiAutoLink&quot; href=&quot;/commonknowledge/search.php?q=1962&quot;>1962</a> | <a class=&quot;fwikiAutoLink imdblink&quot; target=&quot;_blank&quot; href=&quot;http://www.imdb.com/title/tt0057427/&quot;>IMDb</a>)</span>" class="" >Le procès</a> <span class="fwikiAutoLinks">(<a class="fwikiAutoLink" href="/commonknowledge/search.php?q=1962">1962</a> | <a class="fwikiAutoLink imdblink" target="_blank" href="http://www.imdb.com/title/tt0057427/">IMDb</a>)</span>; <a target="_top" href="x" class="" >The Trial</a> <span class="fwikiAutoLinks">(<a class="fwikiAutoLink" href="/commonknowledge/search.php?q=1993">1993</a> | <a class="fwikiAutoLink imdblink" href="http://www.imdb.com/title/tt0108388/">IMDb</a>)</span></dd>
<dt>First words</dt><dd>Someone must have been telling lies about Joseph K., for without having done anything wrong he was arrested one fine morning.<hr>Jemand mußte Josef K. verleumdet haben, denn ohne daß er etwas Böses getan hätte, wurde er eines Morgens verhaftet.</dd>
<dt>Quotations</dt><dd>Books are not made to be believed, but to be subjected to inquiry.<hr>As I learned later from the delightful little book of the Abbé de Bucquoy, there are a<span id="u_40eef0d9" class="note" >... (<a href="#" onclick="$J('#u_40eef0d9, #u_4213168e').toggleClass('hid');return false;" class="" >show all</a>)</span><span id="u_4213168e" class="hid" >lso visions of books as yet unwritten.<hr>not infrequently, books speak of books: it is as if they spoke among themselves.</span></dd>
<dt>Last words</dt><dd><span id="u_13edd61f" class="note">(<a href="#" onclick="$J('#u_13edd61f, #u_c092c0ad').toggleClass('hid');return false;" class="">Click to show. Warning: May contain spoilers.</a>)</span><span id="u_c092c0ad" class="hid">"Like a dog!" he said; it was as if the shame of it must outlive him.<hr><span id="u_381b5e0c" class="note">(<a href="#" onclick="$J('#u_381b5e0c, #u_3ea16c36').toggleClass('hid');return false;" class="">Click to show. Warning: May contain spoilers.</a>)</span><span id="u_3ea16c36" class="hid">»Wie ein Hund!« sagte er.</span></span></dd>
<dt>Blurbers</dt><dd>Camus, Albert; Hesse, Hermann; Gide, André</dd>
</dl></div>`;

// The same fields as a page archived before the redesign holds them (The
// Trial, January 2023): all the Wayback Machine has of many books.
const LEGACY_HTML = `
<tr> <td valign="top" class="fwikiLabel"><a name="ck_firstwords"></a>First words</td> <td><table class="fwikiGroup"><tr><td class='fwikiField fwikiGroup' id='u_eb619167' itemType='1' itemNum='2152' fieldType='25' name='u_eb619167' allowmultiple='1' hasHistory = '1' fieldName = 'firstwords' uitype = '3' ltlang='eng' hint = 'The first sentence of the work.' ><div class='fwikiItem divfirstwords'><div class='fwikiItemText fwikiItemTextLong fwikiItemTextUnknownUser'><div class="fwikiAtomicValue" style="min-height:12px;" >Someone must have been telling lies about Joseph K., for without having done anything wrong he was arrested one fine morning.</div><img style="float:left;" src='https://image.librarything.com/pics/transdot.gif' height='12px' width='1px' alt=''></div></div> <!-- fwikiItem --><div class='fwikiItem divfirstwords'><div class='fwikiItemText fwikiItemTextLong fwikiItemTextUnknownUser'><div class="fwikiAtomicValue" style="min-height:12px;" >Someone must have slandered Josef K., for one morning, without having done anything wrong, he was arrested. (tr. Breon Mitchell)</div><img style="float:left;" src='https://image.librarything.com/pics/transdot.gif' height='12px' width='1px' alt=''></div></div> <!-- fwikiItem --></td><td class='fwikiItemControls'></td></td></tr></table></td> </tr>
<tr> <td valign="top" class="fwikiLabel"><a name="ck_quotations"></a>Quotations</td> <td><table class="fwikiGroup"><tr><td class='fwikiField' id='u_a9747f87' itemType='1' itemNum='2152' fieldType='27' name='u_a9747f87' allowmultiple='1' hasHistory = '1' fieldName = 'quotations' uitype = '3' ltlang='eng' hint = 'Well-known, relevant or interesting quotations from the work; Quotation marks are unnecessary.' ><div class='fwikiItem divquotations'><div class='fwikiItemText fwikiItemTextLong fwikiItemTextUnknownUser'><div class="fwikiAtomicValue" style="min-height:12px;" >"The Court wants nothing from you. It receives you when you come and it dismisses you when you go."</div><img style="float:left;" src='https://image.librarything.com/pics/transdot.gif' height='12px' width='1px' alt=''></div></div> <!-- fwikiItem --></td><td class='fwikiItemControls'></td></td></tr></table></td> </tr>
<tr> <td valign="top" class="fwikiLabel"><a name="ck_lastwords"></a>Last words</td> <td><table class="fwikiGroup"><tr><td class='fwikiField' id='u_6775cc27' itemType='1' itemNum='2152' fieldType='26' name='u_6775cc27' allowmultiple='1' hasHistory = '1' fieldName = 'lastwords' uitype = '3' ltlang='eng' hint = 'The last sentence of the work. Content will be hidden unless clicked.' ><div class='fwikiItem divlastwords'><div class='fwikiItemText fwikiItemTextLong fwikiItemTextUnknownUser'><div class="fwikiAtomicValue" id="u_57f01782" style="display: none; min-height:12px;" >"Like a dog!" he said; it was as if the shame of it must outlive him.</div><a href="javascript:showHiddenfieldcontent('u_57f01782')" id="link_u_57f01782">(Click to show. Warning: May contain spoilers.)</a><img style="float:left;" src='https://image.librarything.com/pics/transdot.gif' height='12px' width='1px' alt=''></div></div> <!-- fwikiItem --></td><td class='fwikiItemControls'></td></td></tr></table></td> </tr>
<tr> <td><table class="fwikiGroup"><tr><td class='fwikiField fwikiGroup' id='u_dea307c8' itemType='1' itemNum='2152' fieldType='37' name='u_dea307c8' allowmultiple='1' hasHistory = '1' fieldName = 'movies' uitype = '1' ltlang='eng' hint = 'Blade Runner (1982)' ><div class='fwikiItem divmovies'><div class='fwikiItemText fwikiItemTextUnknownUser'><div class="fwikiAtomicValue" style="min-height:12px;" editVal="Le proc&egrave;s (1962 | tt0057427)" ><a href="/commonknowledge/search.php?q=Le+proc%C3%A8s&f=37&exact=1&type=1">Le procès</a> <span class="fwikiAutoLinks">(<a class="fwikiAutoLink" href="/commonknowledge/search.php?q=1962">1962</a> | <a class="fwikiAutoLink imdblink" target="_top" href="http://www.imdb.com/title/tt0057427/">IMDb</a>)</span></div></div></div> <!-- fwikiItem --></td><td class='fwikiItemControls'></td></td></tr></table></td> </tr>
<tr> <td><table class="fwikiGroup"><tr><td class='fwikiField' id='u_1' itemType='1' itemNum='2152' fieldType='1' name='u_1' allowmultiple='1' hasHistory = '1' fieldName = 'dedication' uitype = '3' ltlang='eng' hint = 'Author&#039;s dedication' ><div class='fwikiItem divdedication'><div class='fwikiItemText fwikiItemTextLong fwikiItemTextUnknownUser'><div class="fwikiAtomicValue" style="min-height:12px;" ></div></div></div> <!-- fwikiItem --></td><td class='fwikiItemControls'></td></td></tr></table></td> </tr>
<tr> <td><table class="fwikiGroup"><tr><td class='fwikiField' id='u_2' itemType='1' itemNum='2152' fieldType='1' name='u_2' allowmultiple='1' hasHistory = '1' fieldName = 'blurbers' uitype = '1' ltlang='eng' hint = '' ><div class='fwikiItem'><div class="fwikiAtomicValue" style="min-height:12px;" >Camus, Albert</div></div><div class='fwikiItem'><div class="fwikiAtomicValue" style="min-height:12px;" >Hesse, Hermann</div></div> <!-- fwikiItem --></td><td class='fwikiItemControls'></td></td></tr></table></td> </tr>`;

describe("parseCommonKnowledge after the 2024 redesign", () => {
  const ck = parseCommonKnowledge(REDESIGN_HTML);

  it("keeps each quotation whole and apart, mended where 'show all' cut it", () => {
    expect(ck.quotes).toBe(
      "Books are not made to be believed, but to be subjected to inquiry. | " +
        "As I learned later from the delightful little book of the Abbé de Bucquoy, there are also visions of books as yet unwritten. | " +
        "not infrequently, books speak of books: it is as if they spoke among themselves.",
    );
  });

  it("separates the first words of each translation", () => {
    expect(ck.firstWords).toBe(
      "Someone must have been telling lies about Joseph K., for without having done anything wrong he was arrested one fine morning. | " +
        "Jemand mußte Josef K. verleumdet haben, denn ohne daß er etwas Böses getan hätte, wurde er eines Morgens verhaftet.",
    );
  });

  it("drops every spoiler prompt", () => {
    expect(ck.lastWords).toBe(
      '"Like a dog!" he said; it was as if the shame of it must outlive him. | »Wie ein Hund!« sagte er.',
    );
  });

  it("writes movies with their year, nothing else", () => {
    expect(ck.relatedMovies).toBe("Le procès (1962); The Trial (1993)");
  });

  it("drops the year links after dates and events", () => {
    expect(ck.publishDate).toBe("1983 (English translation)");
    expect(ck.events).toBe("Edat mitjana S XIV");
  });

  it("reads the blurbers", () => {
    expect(ck.blurbers).toBe("Camus, Albert; Hesse, Hermann; Gide, André");
  });
});

describe("parseCommonKnowledge on pages archived before the redesign", () => {
  const ck = parseCommonKnowledge(LEGACY_HTML);

  it("is recognised as Common Knowledge", () => {
    expect(hasCommonKnowledge(LEGACY_HTML)).toBe(true);
    expect(hasCommonKnowledge("<html>LibraryThing | High traffic</html>")).toBe(
      false,
    );
  });

  it("reads the quotations, first words and last words", () => {
    expect(ck.quotes).toBe(
      '"The Court wants nothing from you. It receives you when you come and it dismisses you when you go."',
    );
    expect(ck.firstWords).toBe(
      "Someone must have been telling lies about Joseph K., for without having done anything wrong he was arrested one fine morning. | " +
        "Someone must have slandered Josef K., for one morning, without having done anything wrong, he was arrested. (tr. Breon Mitchell)",
    );
    expect(ck.lastWords).toBe(
      '"Like a dog!" he said; it was as if the shame of it must outlive him.',
    );
  });

  it("joins list values with semicolons and leaves empty fields out", () => {
    expect(ck.relatedMovies).toBe("Le procès (1962)");
    expect(ck.blurbers).toBe("Camus, Albert; Hesse, Hermann");
    expect(ck.dedication).toBeUndefined();
  });
});

describe("Talpa answers", () => {
  it("decodes the HTML entities Talpa leaves in titles", () => {
    const books = parseTalpaResults({
      response: {
        resultlist: [{ work_id: 55320, title: "El t&uacute;nel", isbns: [] }],
      },
    });
    expect(books[0].title).toBe("El túnel");
  });

  it("turns Talpa's errors into messages for the user", () => {
    const token = talpaRefusal({
      error: { code: 2, wording: "Token does not exist or is deleted." },
    });
    expect(token?.shortReason).toBe("token refused");
    expect(token?.message).toContain("librarything.com/developer/tokens");
    expect(talpaRefusal({ error: { code: 101 } })?.shortReason).toBe(
      "daily limit",
    );
    expect(talpaRefusal({ error: { code: 102 } })?.message).toContain(
      "one search a second",
    );
  });

  it("lets results through", () => {
    expect(talpaRefusal({ response: { resultlist: [] } })).toBeNull();
    expect(talpaRefusal(null)).toBeNull();
  });
});

describe("parseTalpaResults for a search by ISBN", () => {
  // Talpa's answer to 9780140449136 (Penguin's Crime and Punishment), cut to
  // two works: it ranked Baudelaire first.
  const answer = {
    response: {
      resultlist: [
        {
          work_id: 328432,
          title: "Selected Poems (Penguin Classics)",
          isbns: ["9780140421880"],
        },
        {
          work_id: 3021,
          title: "Crime and Punishment",
          isbns: ["9780486415871", "9780140449136"],
        },
      ],
    },
  };

  it("keeps only the works that list the ISBN, with that ISBN", () => {
    const books = parseTalpaResults(answer, "9780140449136");
    expect(books.map((b) => b.title)).toEqual(["Crime and Punishment"]);
    expect(books[0].isbn13).toBe("9780140449136");
    // That edition is wanted, not one in the reader's language.
    expect(books[0].fromIsbnSearch).toBe(true);
    expect(parseTalpaResults(answer)[0].fromIsbnSearch).toBeUndefined();
  });

  it("gives nothing rather than another book", () => {
    expect(parseTalpaResults(answer, "9780156001311")).toEqual([]);
  });
});

describe("pickTalpaWork", () => {
  // Talpa's answer to "Kafka on the Shore Haruki Murakami", cut down: the
  // ISBN of the edition found elsewhere is not among the five Talpa lists.
  const answer = {
    response: {
      resultlist: [
        {
          work_id: 5819,
          title: "Kafka on the Shore",
          isbns: ["9781400044818", "9780099458326"],
        },
        { work_id: 10321102, title: "1Q84 Book 1", isbns: ["9780307593313"] },
      ],
    },
  };

  it("takes the work with the same title, with the book's ISBN", () => {
    const work = pickTalpaWork(answer, "Kafka on the Shore", "9781400079278");
    expect(work?.sourceId).toBe("5819");
    expect(work?.isbn13).toBe("9781400079278");
    expect(work?.fromIsbnSearch).toBe(true);
  });

  it("prefers the work that lists the ISBN", () => {
    const work = pickTalpaWork(answer, "Something else", "9780307593313");
    expect(work?.sourceId).toBe("10321102");
  });

  it("gives nothing rather than another book", () => {
    expect(pickTalpaWork(answer, "Norwegian Wood", "9780375704024")).toBeNull();
  });
});

describe("newestCdxTimestamp", () => {
  it("takes the newest capture from the archive's index", () => {
    // Its answer for librarything.com/work/15271547 (limit=-1 keeps the last).
    expect(
      newestCdxTimestamp([
        ["timestamp"],
        ["20240302204832"],
        ["20240819162748"],
      ]),
    ).toBe("20240819162748");
  });

  it("gives nothing for an empty or odd answer", () => {
    expect(newestCdxTimestamp([["timestamp"]])).toBe("");
    expect(newestCdxTimestamp([])).toBe("");
    expect(newestCdxTimestamp(null)).toBe("");
  });
});
