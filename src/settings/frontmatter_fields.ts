// The values a note's properties can hold, where each comes from, and how the
// Properties settings page reads and edits the frontmatter template.
//
// The template text (Notes → Frontmatter) stays the only record of what a
// note contains. The page reads it line by line, and every change it makes
// is a change to that text: a value switched on adds its line, switched off
// removes it, and a move swaps whole lines. Lines the user wrote by hand are
// kept as they are and move like the others.
import type { Book } from "@models/book.model";
import { FRONTMATTER_TEMPLATES } from "./frontmatter_templates";

export type TemplateLanguage = keyof typeof FRONTMATTER_TEMPLATES;

export const TEMPLATE_LANGUAGES = Object.keys(
  FRONTMATTER_TEMPLATES,
) as TemplateLanguage[];

/** Sources, as global search names them. */
export type FieldSource =
  | "goodreads"
  | "storygraph"
  | "hardcover"
  | "openlibrary"
  | "google"
  | "librarything"
  | "apple"
  | "bne"
  | "bnf"
  | "dnb"
  | "wikidata"
  | "todostuslibros";

export type FieldGroup =
  | "book"
  | "edition"
  | "series"
  | "reader"
  | "commonKnowledge"
  | "cover"
  | "yours";

export const FIELD_GROUPS: ReadonlyArray<{
  id: FieldGroup;
  heading: string;
  icon: string;
}> = [
  { id: "book", heading: "The book", icon: "book" },
  { id: "edition", heading: "The edition", icon: "book-copy" },
  { id: "series", heading: "Series", icon: "library" },
  { id: "reader", heading: "Moods, pace and warnings", icon: "heart-pulse" },
  {
    id: "commonKnowledge",
    heading: "LibraryThing's common knowledge",
    icon: "scroll-text",
  },
  { id: "cover", heading: "Cover, link and tags", icon: "image" },
  { id: "yours", heading: "Values you fill in", icon: "pencil" },
];

/**
 * How a value's line is written. `quoted` puts the variable in quotes, which
 * also keeps a list variable on one line; `plain` lets a list become a YAML
 * list. The other three are the lines with no variable: an empty string, an
 * empty value and an unticked checkbox.
 */
type LineForm = "plain" | "quoted" | "emptyString" | "empty" | "false";

export interface FieldDef {
  /** The template variable (a book field), or the id of a value the user fills in. */
  id: keyof Book | "prologue" | "dateRead" | "read";
  /** False for a value the user fills in (no variable). */
  variable: boolean;
  group: FieldGroup;
  label: string;
  desc: string;
  /** Sources that provide it; empty for values the plugin makes or the user fills in. */
  sources: FieldSource[];
  /** Who makes it when no source does. */
  madeBy?: string;
  form: LineForm;
}

const ALL: FieldSource[] = [
  "goodreads",
  "storygraph",
  "hardcover",
  "openlibrary",
  "google",
  "librarything",
];

/** Spain's, France's and Germany's national libraries. */
const LIBRARIES: FieldSource[] = ["bne", "bnf", "dnb"];

/**
 * Every value, in the order the page adds a line: a value switched on goes
 * after the nearest value above it in this list that the template has. The
 * built-in templates follow this order, so a value lands where they would
 * have put it.
 */
export const FIELDS: readonly FieldDef[] = [
  {
    id: "title",
    variable: true,
    group: "book",
    label: "Title",
    desc: "The edition's title.",
    sources: [...ALL, "apple", ...LIBRARIES, "todostuslibros"],
    form: "plain",
  },
  {
    id: "subtitle",
    variable: true,
    group: "book",
    label: "Subtitle",
    desc: "The edition's subtitle.",
    sources: ["goodreads", "hardcover", "openlibrary", "google", ...LIBRARIES],
    form: "plain",
  },
  {
    id: "originalTitle",
    variable: true,
    group: "book",
    label: "Original title",
    desc: "The title in the original language, for a translated book.",
    sources: ["goodreads", "openlibrary", ...LIBRARIES, "wikidata"],
    form: "plain",
  },
  {
    id: "author",
    variable: true,
    group: "book",
    label: "Author",
    desc: "The first author.",
    sources: [...ALL, "apple", ...LIBRARIES, "todostuslibros"],
    form: "plain",
  },
  {
    id: "authors",
    variable: true,
    group: "book",
    label: "Authors",
    desc: "All the authors, as a list.",
    sources: [...ALL, "apple", ...LIBRARIES, "todostuslibros"],
    form: "plain",
  },
  {
    id: "translator",
    variable: true,
    group: "book",
    label: "Translator",
    desc: "The translators.",
    sources: [
      "goodreads",
      "storygraph",
      "hardcover",
      "openlibrary",
      ...LIBRARIES,
      "todostuslibros",
    ],
    form: "plain",
  },
  {
    id: "narrator",
    variable: true,
    group: "book",
    label: "Narrator",
    desc: "An audiobook's narrators.",
    sources: ["goodreads", "storygraph", "hardcover", "openlibrary", "bne"],
    form: "plain",
  },
  {
    id: "prologue",
    variable: false,
    group: "yours",
    label: "Prologue",
    desc: "An empty value, for who wrote the prologue.",
    sources: [],
    madeBy: "You fill it in",
    form: "emptyString",
  },
  {
    id: "description",
    variable: true,
    group: "book",
    label: "Description",
    desc: "The summary.",
    sources: [
      "goodreads",
      "storygraph",
      "hardcover",
      "openlibrary",
      "google",
      "apple",
      "bnf",
      "todostuslibros",
    ],
    form: "quoted",
  },
  {
    id: "totalPage",
    variable: true,
    group: "edition",
    label: "Pages",
    desc: "The edition's page count.",
    sources: [...ALL, ...LIBRARIES, "todostuslibros"],
    form: "quoted",
  },
  {
    id: "publisher",
    variable: true,
    group: "edition",
    label: "Publisher",
    desc: "The edition's publisher.",
    sources: [...ALL, ...LIBRARIES, "todostuslibros"],
    form: "plain",
  },
  {
    id: "categories",
    variable: true,
    group: "book",
    label: "Categories",
    desc: "Genres and categories, separated by commas.",
    sources: [...ALL, "apple", ...LIBRARIES, "wikidata", "todostuslibros"],
    form: "plain",
  },
  {
    id: "isbn10",
    variable: true,
    group: "edition",
    label: "ISBN-10",
    desc: "The edition's ten-digit ISBN.",
    sources: [...ALL, ...LIBRARIES, "todostuslibros"],
    form: "quoted",
  },
  {
    id: "isbn13",
    variable: true,
    group: "edition",
    label: "ISBN-13",
    desc: "The edition's 13-digit ISBN.",
    sources: [...ALL, ...LIBRARIES, "todostuslibros"],
    form: "quoted",
  },
  {
    id: "asin",
    variable: true,
    group: "edition",
    label: "ASIN",
    desc: "Amazon's number for the edition.",
    sources: ["goodreads", "storygraph", "hardcover"],
    form: "plain",
  },
  {
    id: "publishDate",
    variable: true,
    group: "edition",
    label: "Publication date",
    desc: "When the edition came out.",
    sources: [...ALL, "apple", ...LIBRARIES, "todostuslibros"],
    form: "plain",
  },
  {
    id: "firstPublishDate",
    variable: true,
    group: "book",
    label: "First published",
    desc: "When the book first came out, in any edition (StoryGraph gives the year).",
    sources: ["goodreads", "storygraph", "hardcover", "wikidata"],
    form: "plain",
  },
  {
    id: "language",
    variable: true,
    group: "edition",
    label: "Language",
    desc: "The edition's language.",
    sources: [
      "goodreads",
      "storygraph",
      "hardcover",
      "openlibrary",
      ...LIBRARIES,
      "todostuslibros",
    ],
    form: "plain",
  },
  {
    id: "format",
    variable: true,
    group: "edition",
    label: "Format",
    desc: "Paperback, hardcover, Kindle edition, audiobook and so on.",
    sources: [
      "goodreads",
      "storygraph",
      "hardcover",
      "openlibrary",
      "apple",
      "bne",
      "todostuslibros",
    ],
    form: "plain",
  },
  {
    id: "series",
    variable: true,
    group: "series",
    label: "Series",
    desc: "The series the book belongs to.",
    sources: ["goodreads", "storygraph", "hardcover", "wikidata"],
    form: "plain",
  },
  {
    id: "seriesNumber",
    variable: true,
    group: "series",
    label: "Series number",
    desc: "The book's place in the series: 1, 0.5, 1-3.",
    sources: ["goodreads", "storygraph", "hardcover", "wikidata"],
    form: "plain",
  },
  {
    id: "seriesLink",
    variable: true,
    group: "series",
    label: "Series link",
    desc: "A [[wikilink]] to the series, when series linking is on under Notes.",
    sources: [],
    madeBy: "Made by the plugin from the series",
    form: "plain",
  },
  {
    id: "moods",
    variable: true,
    group: "reader",
    label: "Moods",
    desc: "Readers' moods, such as adventurous or dark.",
    sources: ["storygraph", "hardcover"],
    form: "plain",
  },
  {
    id: "pace",
    variable: true,
    group: "reader",
    label: "Pace",
    desc: "Fast-paced, medium-paced or slow-paced.",
    sources: ["storygraph"],
    form: "plain",
  },
  {
    id: "contentWarnings",
    variable: true,
    group: "reader",
    label: "Content warnings",
    desc: "Every warning readers reported, most serious first.",
    sources: ["storygraph", "hardcover"],
    form: "plain",
  },
  {
    id: "contentWarningsGraphic",
    variable: true,
    group: "reader",
    label: "Graphic content warnings",
    desc: "Warnings StoryGraph's readers rate as graphic.",
    sources: ["storygraph"],
    form: "plain",
  },
  {
    id: "contentWarningsModerate",
    variable: true,
    group: "reader",
    label: "Moderate content warnings",
    desc: "Warnings StoryGraph's readers rate as moderate.",
    sources: ["storygraph"],
    form: "plain",
  },
  {
    id: "contentWarningsMinor",
    variable: true,
    group: "reader",
    label: "Minor content warnings",
    desc: "Warnings StoryGraph's readers rate as minor.",
    sources: ["storygraph"],
    form: "plain",
  },
  {
    id: "characters",
    variable: true,
    group: "commonKnowledge",
    label: "Characters",
    desc: "The book's characters.",
    sources: ["goodreads", "hardcover", "librarything", "wikidata"],
    form: "quoted",
  },
  {
    id: "places",
    variable: true,
    group: "commonKnowledge",
    label: "Places",
    desc: "Where the book is set.",
    sources: ["goodreads", "librarything", "wikidata"],
    form: "quoted",
  },
  {
    id: "events",
    variable: true,
    group: "commonKnowledge",
    label: "Events",
    desc: "Historical events in the book.",
    sources: ["librarything"],
    form: "quoted",
  },
  {
    id: "firstWords",
    variable: true,
    group: "commonKnowledge",
    label: "First words",
    desc: "How the book begins.",
    sources: ["librarything"],
    form: "quoted",
  },
  {
    id: "lastWords",
    variable: true,
    group: "commonKnowledge",
    label: "Last words",
    desc: "How the book ends.",
    sources: ["librarything"],
    form: "quoted",
  },
  {
    id: "quotes",
    variable: true,
    group: "commonKnowledge",
    label: "Quotations",
    desc: "Passages readers quote.",
    sources: ["librarything"],
    form: "quoted",
  },
  {
    id: "dedication",
    variable: true,
    group: "commonKnowledge",
    label: "Dedication",
    desc: "The book's dedication.",
    sources: ["librarything"],
    form: "quoted",
  },
  {
    id: "blurbers",
    variable: true,
    group: "commonKnowledge",
    label: "Blurbers",
    desc: "Who praised the book on its cover.",
    sources: ["librarything"],
    form: "quoted",
  },
  {
    id: "relatedMovies",
    variable: true,
    group: "commonKnowledge",
    label: "Films",
    desc: "Films made from the book.",
    sources: ["librarything"],
    form: "quoted",
  },
  {
    id: "originalLanguage",
    variable: true,
    group: "commonKnowledge",
    label: "Original language",
    desc: "The language the book was written in.",
    sources: ["librarything", ...LIBRARIES, "wikidata", "todostuslibros"],
    form: "plain",
  },
  {
    id: "dateRead",
    variable: false,
    group: "yours",
    label: "Date read",
    desc: "An empty value, for when you read the book.",
    sources: [],
    madeBy: "You fill it in",
    form: "empty",
  },
  {
    id: "localCoverImage",
    variable: true,
    group: "cover",
    label: "Cover",
    desc: "The cover: saved in your vault or its web address, as cover mode under Notes says.",
    sources: [...ALL, "apple"],
    form: "quoted",
  },
  {
    id: "coverUrl",
    variable: true,
    group: "cover",
    label: "Cover address",
    desc: "The cover's web address, whatever the cover mode.",
    sources: [...ALL, "apple"],
    form: "quoted",
  },
  {
    id: "link",
    variable: true,
    group: "cover",
    label: "Link",
    desc: "The book's page at the source.",
    sources: [...ALL, "apple", ...LIBRARIES, "todostuslibros"],
    form: "plain",
  },
  {
    id: "tags",
    variable: true,
    group: "cover",
    label: "Tags",
    desc: "An author tag and a title tag, with the prefixes under Notes.",
    sources: [],
    madeBy: "Made by the plugin from the author and title",
    form: "plain",
  },
  {
    id: "read",
    variable: false,
    group: "yours",
    label: "Read",
    desc: "A checkbox, unticked, to tick when you have read the book.",
    sources: [],
    madeBy: "You fill it in",
    form: "false",
  },
];

export const FIELDS_BY_ID: ReadonlyMap<string, FieldDef> = new Map(
  FIELDS.map((field) => [field.id, field]),
);

// ── Property names in each language ─────────────────────────────────────────

/** The order of the languages in NAMES and WARNING_LEVELS. */
const NAME_LANGUAGES: readonly TemplateLanguage[] = [
  "English",
  "Spanish",
  "French",
  "German",
  "Italian",
  "Portuguese",
  "Dutch",
  "Russian",
  "Simplified Chinese",
  "Japanese",
  "Korean",
  "Arabic",
  "Hindi",
  "Bengali",
  "Indonesian",
  "Urdu",
];

/** Names in NAME_LANGUAGES order, for the values the built-in templates lack. */
const NAMES: Record<string, readonly string[]> = {
  // English, Spanish, French, German, Italian, Portuguese, Dutch, Russian,
  // Simplified Chinese, Japanese, Korean, Arabic, Hindi, Bengali, Indonesian, Urdu
  subtitle: [
    "Subtitle",
    "Subtítulo",
    "Sous-titre",
    "Untertitel",
    "Sottotitolo",
    "Subtítulo",
    "Ondertitel",
    "Подзаголовок",
    "副标题",
    "副題",
    "부제",
    "العنوان الفرعي",
    "उपशीर्षक",
    "উপশিরোনাম",
    "Subjudul",
    "ذیلی عنوان",
  ],
  authors: [
    "Authors",
    "Autores",
    "Auteurs",
    "Autoren",
    "Autori",
    "Autores",
    "Auteurs",
    "Авторы",
    "作者列表",
    "著者一覧",
    "저자 목록",
    "المؤلفون",
    "लेखकगण",
    "লেখকগণ",
    "Para penulis",
    "مصنفین",
  ],
  narrator: [
    "Narrator",
    "Narrador",
    "Narrateur",
    "Sprecher",
    "Narratore",
    "Narrador",
    "Verteller",
    "Чтец",
    "朗读者",
    "ナレーター",
    "내레이터",
    "الراوي",
    "वाचक",
    "পাঠক",
    "Narator",
    "راوی",
  ],
  firstPublishDate: [
    "First published",
    "Primera publicación",
    "Première publication",
    "Erstveröffentlichung",
    "Prima pubblicazione",
    "Primeira publicação",
    "Eerste publicatie",
    "Первая публикация",
    "首次出版",
    "初版発行日",
    "최초 출판일",
    "أول نشر",
    "प्रथम प्रकाशन",
    "প্রথম প্রকাশ",
    "Terbit pertama",
    "پہلی اشاعت",
  ],
  language: [
    "Language",
    "Idioma",
    "Langue",
    "Sprache",
    "Lingua",
    "Idioma",
    "Taal",
    "Язык",
    "语言",
    "言語",
    "언어",
    "اللغة",
    "भाषा",
    "ভাষা",
    "Bahasa",
    "زبان",
  ],
  format: [
    "Format",
    "Formato",
    "Format",
    "Format",
    "Formato",
    "Formato",
    "Formaat",
    "Формат",
    "格式",
    "形式",
    "형식",
    "الصيغة",
    "प्रारूप",
    "ফরম্যাট",
    "Format",
    "فارمیٹ",
  ],
  series: [
    "Series",
    "Serie",
    "Série",
    "Reihe",
    "Serie",
    "Série",
    "Reeks",
    "Серия",
    "系列",
    "シリーズ",
    "시리즈",
    "السلسلة",
    "शृंखला",
    "সিরিজ",
    "Seri",
    "سلسلہ",
  ],
  seriesNumber: [
    "Series number",
    "Número en la serie",
    "Numéro dans la série",
    "Band",
    "Numero nella serie",
    "Número na série",
    "Deel",
    "Номер в серии",
    "系列序号",
    "シリーズ番号",
    "시리즈 번호",
    "الرقم في السلسلة",
    "शृंखला क्रमांक",
    "সিরিজ নম্বর",
    "Urutan dalam seri",
    "سلسلہ نمبر",
  ],
  seriesLink: [
    "Series link",
    "Enlace de la serie",
    "Lien de la série",
    "Link zur Reihe",
    "Link alla serie",
    "Link da série",
    "Link naar reeks",
    "Ссылка на серию",
    "系列链接",
    "シリーズリンク",
    "시리즈 링크",
    "رابط السلسلة",
    "शृंखला लिंक",
    "সিরিজ লিংক",
    "Tautan seri",
    "سلسلہ لنک",
  ],
  moods: [
    "Moods",
    "Atmósfera",
    "Ambiance",
    "Stimmung",
    "Atmosfera",
    "Atmosfera",
    "Sfeer",
    "Настроение",
    "氛围",
    "雰囲気",
    "분위기",
    "الأجواء",
    "माहौल",
    "আবহ",
    "Suasana",
    "ماحول",
  ],
  pace: [
    "Pace",
    "Ritmo",
    "Rythme",
    "Tempo",
    "Ritmo",
    "Ritmo",
    "Tempo",
    "Темп",
    "节奏",
    "テンポ",
    "전개 속도",
    "الإيقاع",
    "गति",
    "গতি",
    "Tempo",
    "رفتار",
  ],
  contentWarnings: [
    "Content warnings",
    "Advertencias de contenido",
    "Avertissements de contenu",
    "Inhaltswarnungen",
    "Avvisi sui contenuti",
    "Avisos de conteúdo",
    "Inhoudswaarschuwingen",
    "Предупреждения о содержании",
    "内容警告",
    "コンテンツ警告",
    "콘텐츠 경고",
    "تحذيرات المحتوى",
    "सामग्री चेतावनियाँ",
    "বিষয়বস্তু সতর্কতা",
    "Peringatan konten",
    "مواد سے متعلق انتباہات",
  ],
  characters: [
    "Characters",
    "Personajes",
    "Personnages",
    "Figuren",
    "Personaggi",
    "Personagens",
    "Personages",
    "Персонажи",
    "人物",
    "登場人物",
    "등장인물",
    "الشخصيات",
    "पात्र",
    "চরিত্র",
    "Tokoh",
    "کردار",
  ],
  places: [
    "Places",
    "Lugares",
    "Lieux",
    "Schauplätze",
    "Luoghi",
    "Lugares",
    "Plaatsen",
    "Места",
    "地点",
    "舞台",
    "배경",
    "الأماكن",
    "स्थान",
    "স্থান",
    "Tempat",
    "مقامات",
  ],
  events: [
    "Events",
    "Acontecimientos",
    "Événements",
    "Ereignisse",
    "Eventi",
    "Acontecimentos",
    "Gebeurtenissen",
    "События",
    "事件",
    "出来事",
    "사건",
    "الأحداث",
    "घटनाएँ",
    "ঘটনা",
    "Peristiwa",
    "واقعات",
  ],
  firstWords: [
    "First words",
    "Primeras palabras",
    "Premiers mots",
    "Erste Worte",
    "Prime parole",
    "Primeiras palavras",
    "Eerste woorden",
    "Первые слова",
    "开篇语",
    "書き出し",
    "첫 문장",
    "الكلمات الأولى",
    "आरंभिक शब्द",
    "প্রথম শব্দ",
    "Kalimat pembuka",
    "ابتدائی الفاظ",
  ],
  lastWords: [
    "Last words",
    "Últimas palabras",
    "Derniers mots",
    "Letzte Worte",
    "Ultime parole",
    "Últimas palavras",
    "Laatste woorden",
    "Последние слова",
    "结尾语",
    "結び",
    "마지막 문장",
    "الكلمات الأخيرة",
    "अंतिम शब्द",
    "শেষ শব্দ",
    "Kalimat penutup",
    "آخری الفاظ",
  ],
  quotes: [
    "Quotations",
    "Citas",
    "Citations",
    "Zitate",
    "Citazioni",
    "Citações",
    "Citaten",
    "Цитаты",
    "引文",
    "引用",
    "인용구",
    "اقتباسات",
    "उद्धरण",
    "উদ্ধৃতি",
    "Kutipan",
    "اقتباسات",
  ],
  dedication: [
    "Dedication",
    "Dedicatoria",
    "Dédicace",
    "Widmung",
    "Dedica",
    "Dedicatória",
    "Opdracht",
    "Посвящение",
    "献词",
    "献辞",
    "헌사",
    "الإهداء",
    "समर्पण",
    "উৎসর্গ",
    "Persembahan",
    "انتساب",
  ],
  blurbers: [
    "Blurbers",
    "Recomendado por",
    "Recommandé par",
    "Empfohlen von",
    "Consigliato da",
    "Recomendado por",
    "Aanbevolen door",
    "Рекомендуют",
    "推荐人",
    "推薦者",
    "추천인",
    "أوصى به",
    "अनुशंसक",
    "সুপারিশকারী",
    "Direkomendasikan oleh",
    "سفارش کنندگان",
  ],
  relatedMovies: [
    "Films",
    "Películas",
    "Films",
    "Verfilmungen",
    "Film",
    "Filmes",
    "Verfilmingen",
    "Экранизации",
    "相关电影",
    "映画化",
    "영화화",
    "أفلام",
    "फ़िल्में",
    "চলচ্চিত্র",
    "Film",
    "فلمیں",
  ],
  originalLanguage: [
    "Original language",
    "Idioma original",
    "Langue originale",
    "Originalsprache",
    "Lingua originale",
    "Idioma original",
    "Oorspronkelijke taal",
    "Язык оригинала",
    "原语言",
    "原語",
    "원어",
    "اللغة الأصلية",
    "मूल भाषा",
    "মূল ভাষা",
    "Bahasa asli",
    "اصل زبان",
  ],
  coverUrl: [
    "Cover URL",
    "URL de la portada",
    "URL de la couverture",
    "Cover-URL",
    "URL della copertina",
    "URL da capa",
    "Omslag-URL",
    "URL обложки",
    "封面链接",
    "表紙のURL",
    "표지 URL",
    "رابط الغلاف",
    "आवरण URL",
    "প্রচ্ছদের URL",
    "URL sampul",
    "سرورق کا URL",
  ],
};

/** StoryGraph's three levels, in NAME_LANGUAGES order: graphic, moderate, minor. */
const WARNING_LEVELS: readonly (readonly [string, string, string])[] = [
  ["graphic", "moderate", "minor"],
  ["explícitas", "moderadas", "leves"],
  ["explicites", "modérés", "mineurs"],
  ["drastisch", "mäßig", "gering"],
  ["espliciti", "moderati", "lievi"],
  ["explícitos", "moderados", "leves"],
  ["expliciet", "matig", "licht"],
  ["явные", "умеренные", "незначительные"],
  ["严重", "中等", "轻微"],
  ["重度", "中度", "軽度"],
  ["심각", "보통", "경미"],
  ["صريحة", "متوسطة", "طفيفة"],
  ["गंभीर", "मध्यम", "मामूली"],
  ["গুরুতর", "মাঝারি", "সামান্য"],
  ["eksplisit", "sedang", "ringan"],
  ["سنگین", "درمیانے", "معمولی"],
];

const WARNING_FIELDS = [
  "contentWarningsGraphic",
  "contentWarningsModerate",
  "contentWarningsMinor",
] as const;

/** The value forms of the built-in templates' lines with no variable. */
const STATIC_BY_VALUE: Record<string, string> = {
  '""': "prologue",
  "": "dateRead",
  false: "read",
};

type NameTable = Map<string, Partial<Record<TemplateLanguage, string>>>;
let propertyNameTable: NameTable | null = null;

/** Each value's property name in each language: the built-in templates' own, then NAMES. */
function propertyNames(): NameTable {
  if (propertyNameTable) return propertyNameTable;
  const names: NameTable = new Map();
  const set = (id: string, language: TemplateLanguage, name: string) => {
    const forField = names.get(id) ?? {};
    forField[language] ??= name;
    names.set(id, forField);
  };
  TEMPLATE_LANGUAGES.forEach((language) => {
    const index = NAME_LANGUAGES.indexOf(language);
    // Read without the values the user fills in: their names are being
    // collected here, so only their value forms say which they are.
    const { entries } = readTemplate(FRONTMATTER_TEMPLATES[language], false);
    for (const entry of entries) {
      if (entry.fieldId) set(entry.fieldId, language, entry.key);
      else if (entry.key && entry.variables.length === 0) {
        const id = STATIC_BY_VALUE[entry.value];
        if (id) set(id, language, entry.key);
      }
    }
    for (const [id, list] of Object.entries(NAMES))
      set(id, language, list[index]);
    const base = NAMES.contentWarnings[index];
    WARNING_FIELDS.forEach((id, level) =>
      set(id, language, `${base} (${WARNING_LEVELS[index][level]})`),
    );
  });
  propertyNameTable = names;
  return names;
}

/** A value's property name in a language, English when it has none there. */
export function propertyName(id: string, language: TemplateLanguage): string {
  const names = propertyNames().get(id);
  return (
    names?.[language] ?? names?.English ?? FIELDS_BY_ID.get(id)?.label ?? id
  );
}

/** The names a value the user fills in has in any language, folded. */
function staticNames(id: string): Set<string> {
  return new Set(
    Object.values(propertyNames().get(id) ?? {}).map((name) => fold(name)),
  );
}

function fold(text: string): string {
  return text.trim().toLowerCase();
}

// ── Reading a template ──────────────────────────────────────────────────────

/** One property of a template: its first line and the lines that continue it. */
export interface TemplateEntry {
  lines: string[];
  /** The property name, "" for a line without one (a comment, a stray list item). */
  key: string;
  /** What follows the colon on the first line, trimmed. */
  value: string;
  /** The variables the entry uses, each once. */
  variables: string[];
  /** The value it holds, when it is one of FIELDS. */
  fieldId?: string;
}

export interface ParsedTemplate {
  /** The opening "---" and anything above it. */
  head: string[];
  entries: TemplateEntry[];
  /** The closing "---" and anything below it. */
  tail: string[];
}

const VARIABLE = /{{(\w+)(?::\w+)*}}/g;
const STATIC_IDS = FIELDS.filter((field) => !field.variable).map(
  (field) => field.id,
);

function isDelimiter(line: string): boolean {
  return line.trim() === "---";
}

/** A line that continues the property above it: indented, a list item, or blank. */
function continuesEntry(line: string): boolean {
  return line.trim() === "" || /^\s/.test(line) || line.startsWith("- ");
}

function describe(lines: string[], findStatic = true): TemplateEntry {
  const first = lines[0];
  const colon = first.indexOf(":");
  const hasKey = colon > 0 && !first.trimStart().startsWith("#");
  const key = hasKey ? first.slice(0, colon).trim() : "";
  const value = hasKey ? first.slice(colon + 1).trim() : first.trim();
  const variables = [
    ...new Set([...lines.join("\n").matchAll(VARIABLE)].map((m) => m[1])),
  ];
  const entry: TemplateEntry = { lines, key, value, variables };
  if (!key) return entry;
  if (variables.length === 1 && FIELDS_BY_ID.get(variables[0])?.variable) {
    entry.fieldId = variables[0];
  } else if (variables.length === 0 && findStatic) {
    const id = STATIC_IDS.find((candidate) =>
      staticNames(candidate).has(fold(key)),
    );
    if (id) entry.fieldId = id;
  }
  return entry;
}

/** A template's lines as properties, so they can be switched and moved whole. */
export function parseTemplate(text: string): ParsedTemplate {
  return readTemplate(text, true);
}

function readTemplate(text: string, findStatic: boolean): ParsedTemplate {
  const lines = text.split("\n");
  let start = 0;
  let end = lines.length;
  const firstContent = lines.findIndex((line) => line.trim() !== "");
  if (firstContent !== -1 && isDelimiter(lines[firstContent])) {
    start = firstContent + 1;
    for (let i = lines.length - 1; i >= start; i--) {
      if (isDelimiter(lines[i])) {
        end = i;
        break;
      }
    }
  }
  const entries: TemplateEntry[] = [];
  let current: string[] | null = null;
  for (const line of lines.slice(start, end)) {
    if (current && continuesEntry(line)) current.push(line);
    else {
      if (current) entries.push(describe(current, findStatic));
      current = [line];
    }
  }
  if (current) entries.push(describe(current, findStatic));
  return {
    head: lines.slice(0, start),
    entries,
    tail: lines.slice(end),
  };
}

export function serializeTemplate(template: ParsedTemplate): string {
  return [
    ...template.head,
    ...template.entries.flatMap((entry) => entry.lines),
    ...template.tail,
  ].join("\n");
}

/**
 * The language of a template's property names: the built-in template sharing
 * most of them, Spanish first on a tie, English when none matches.
 */
export function detectLanguage(text: string): TemplateLanguage {
  const keys = new Set(
    parseTemplate(text)
      .entries.map((entry) => fold(entry.key))
      .filter(Boolean),
  );
  let best: TemplateLanguage = "English";
  let bestScore = 0;
  for (const language of TEMPLATE_LANGUAGES) {
    const score = builtInKeys(language).filter((key) => keys.has(key)).length;
    if (score > bestScore) {
      best = language;
      bestScore = score;
    }
  }
  return best;
}

const builtInKeyCache = new Map<TemplateLanguage, string[]>();

function builtInKeys(language: TemplateLanguage): string[] {
  let keys = builtInKeyCache.get(language);
  if (!keys) {
    keys = readTemplate(FRONTMATTER_TEMPLATES[language], false).entries.map(
      (entry) => fold(entry.key),
    );
    builtInKeyCache.set(language, keys);
  }
  return keys;
}

/**
 * Whether a template has a value: "on" with a line of its own, "custom" when
 * only a line that also holds other variables uses it (it cannot be switched
 * off without rewriting that line), else "off".
 */
export function fieldState(
  template: ParsedTemplate,
  id: string,
): "on" | "custom" | "off" {
  if (template.entries.some((entry) => entry.fieldId === id)) return "on";
  if (template.entries.some((entry) => entry.variables.includes(id)))
    return "custom";
  return "off";
}

// ── Changing a template ─────────────────────────────────────────────────────

function lineFor(field: FieldDef, name: string): string {
  switch (field.form) {
    case "plain":
      return `${name}: {{${field.id}}}`;
    case "quoted":
      return `${name}: "{{${field.id}}}"`;
    case "emptyString":
      return `${name}: ""`;
    case "empty":
      return `${name}:`;
    case "false":
      return `${name}: false`;
  }
}

/**
 * The template with a value's line added, named in the language given, after
 * the nearest value above it in FIELDS that the template has (at the top when
 * none is, so it comes before every value below it).
 */
export function addField(
  text: string,
  id: string,
  language: TemplateLanguage,
): string {
  const field = FIELDS_BY_ID.get(id);
  if (!field) return text;
  if (text.trim() === "")
    return `---\n${lineFor(field, propertyName(id, language))}\n---`;
  const template = parseTemplate(text);
  if (fieldState(template, id) !== "off") return text;

  const keys = new Set(template.entries.map((entry) => fold(entry.key)));
  let name = propertyName(id, language);
  if (keys.has(fold(name))) {
    let n = 2;
    while (keys.has(fold(`${name} ${n}`))) n++;
    name = `${name} ${n}`;
  }
  const entry = describe([lineFor(field, name)]);

  const rank = (fieldId?: string) =>
    fieldId === undefined ? -1 : FIELDS.findIndex((f) => f.id === fieldId);
  const own = rank(id);
  // After the value closest above it in FIELDS, wherever the user moved it.
  let at = -1;
  let closest = -1;
  template.entries.forEach((candidate, index) => {
    const r = rank(candidate.fieldId);
    if (r !== -1 && r < own && r >= closest) {
      closest = r;
      at = index;
    }
  });
  if (at === -1) {
    const below = template.entries.findIndex(
      (candidate) => rank(candidate.fieldId) > own,
    );
    at = below === -1 ? template.entries.length - 1 : below - 1;
  }
  // A blank line closing the entry above stays below the new line.
  const above = template.entries[at];
  if (above) {
    const trailing: string[] = [];
    while (
      above.lines.length > 1 &&
      above.lines[above.lines.length - 1].trim() === ""
    ) {
      trailing.unshift(above.lines.pop() ?? "");
    }
    entry.lines.push(...trailing);
  }
  template.entries.splice(at + 1, 0, entry);
  return serializeTemplate(template);
}

/** The template without the lines of its own that a value has. */
export function removeField(text: string, id: string): string {
  const template = parseTemplate(text);
  const kept = template.entries.filter((entry) => entry.fieldId !== id);
  if (kept.length === template.entries.length) return text;
  return serializeTemplate({ ...template, entries: kept });
}

/** The template with one property moved up (-1) or down (+1), whole. */
export function moveEntry(text: string, index: number, delta: -1 | 1): string {
  const template = parseTemplate(text);
  const to = index + delta;
  if (
    index < 0 ||
    index >= template.entries.length ||
    to < 0 ||
    to >= template.entries.length
  ) {
    return text;
  }
  const entries = [...template.entries];
  [entries[index], entries[to]] = [entries[to], entries[index]];
  return serializeTemplate({ ...template, entries });
}
