// The ready-made frontmatter templates the Language button offers, one per
// language. Their property names are also the names the Properties page gives
// a value it adds to a template in that language.

export const FRONTMATTER_TEMPLATES = {
  Spanish: `---
Título: {{title}}
Título original: {{originalTitle}}
Autor: {{author}}
Traductor: {{translator}}
Prólogo: ""
Resumen: "{{description}}"
Páginas: "{{totalPage}}"
Editorial: {{publisher}}
Géneros: {{categories}}
isbn 10: "{{isbn10}}"
isbn 13: "{{isbn13}}"
ASIN: {{asin}}
Fecha de publicación: {{publishDate}}
Fecha de lectura: 
Portada: "{{localCoverImage}}"
Enlace: {{link}}
tags: {{tags}}
Leído: false
---`,
  English: `---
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
---`,
  French: `---
Titre: {{title}}
Titre original: {{originalTitle}}
Auteur: {{author}}
Traducteur: {{translator}}
Prologue: ""
Description: "{{description}}"
Nombre total de pages: "{{totalPage}}"
Éditeur: {{publisher}}
Catégories: {{categories}}
isbn 10: "{{isbn10}}"
isbn 13: "{{isbn13}}"
Asin: {{asin}}
Publié: {{publishDate}}
Date de lecture: 
Couverture: "{{localCoverImage}}"
Lien: {{link}}
tags: {{tags}}
Lu: false
---`,
  German: `---
Titel: {{title}}
Originaltitel: {{originalTitle}}
Autor: {{author}}
Übersetzer: {{translator}}
Prolog: ""
Beschreibung: "{{description}}"
Gesamtseitenzahl: "{{totalPage}}"
Verlag: {{publisher}}
Kategorien: {{categories}}
isbn 10: "{{isbn10}}"
isbn 13: "{{isbn13}}"
Asin: {{asin}}
Veröffentlicht: {{publishDate}}
Lesedatum: 
Cover: "{{localCoverImage}}"
Link: {{link}}
tags: {{tags}}
Gelesen: false
---`,
  Italian: `---
Titolo: {{title}}
Titolo originale: {{originalTitle}}
Autore: {{author}}
Traduttore: {{translator}}
Prologo: ""
Descrizione: "{{description}}"
Pagine totali: "{{totalPage}}"
Editore: {{publisher}}
Categorie: {{categories}}
isbn 10: "{{isbn10}}"
isbn 13: "{{isbn13}}"
Asin: {{asin}}
Pubblicato: {{publishDate}}
Data di lettura: 
Copertina: "{{localCoverImage}}"
Link: {{link}}
tags: {{tags}}
Letto: false
---`,
  Portuguese: `---
Título: {{title}}
Título original: {{originalTitle}}
Autor: {{author}}
Tradutor: {{translator}}
Prólogo: ""
Descrição: "{{description}}"
Total de páginas: "{{totalPage}}"
Editora: {{publisher}}
Categorias: {{categories}}
isbn 10: "{{isbn10}}"
isbn 13: "{{isbn13}}"
Asin: {{asin}}
Publicado: {{publishDate}}
Data de leitura: 
Capa: "{{localCoverImage}}"
Link: {{link}}
tags: {{tags}}
Lido: false
---`,
  Dutch: `---
Titel: {{title}}
Oorspronkelijke titel: {{originalTitle}}
Auteur: {{author}}
Vertaler: {{translator}}
Proloog: ""
Beschrijving: "{{description}}"
Totaal aantal pagina's: "{{totalPage}}"
Uitgever: {{publisher}}
Categorieën: {{categories}}
isbn 10: "{{isbn10}}"
isbn 13: "{{isbn13}}"
Asin: {{asin}}
Gepubliceerd: {{publishDate}}
Gelezen op: 
Omslag: "{{localCoverImage}}"
Link: {{link}}
tags: {{tags}}
Gelezen: false
---`,
  Russian: `---
Название: {{title}}
Оригинальное название: {{originalTitle}}
Автор: {{author}}
Переводчик: {{translator}}
Пролог: ""
Описание: "{{description}}"
Всего страниц: "{{totalPage}}"
Издатель: {{publisher}}
Категории: {{categories}}
isbn 10: "{{isbn10}}"
isbn 13: "{{isbn13}}"
Asin: {{asin}}
Опубликовано: {{publishDate}}
Дата прочтения: 
Обложка: "{{localCoverImage}}"
Ссылка: {{link}}
tags: {{tags}}
Прочитано: false
---`,
  "Simplified Chinese": `---
标题: {{title}}
原标题: {{originalTitle}}
作者: {{author}}
译者: {{translator}}
序言: ""
描述: "{{description}}"
总页数: "{{totalPage}}"
出版社: {{publisher}}
分类: {{categories}}
isbn 10: "{{isbn10}}"
isbn 13: "{{isbn13}}"
Asin: {{asin}}
出版日期: {{publishDate}}
阅读日期: 
封面: "{{localCoverImage}}"
链接: {{link}}
tags: {{tags}}
已读: false
---`,
  Japanese: `---
タイトル: {{title}}
原題: {{originalTitle}}
著者: {{author}}
翻訳者: {{translator}}
プロローグ: ""
説明: "{{description}}"
総ページ数: "{{totalPage}}"
出版社: {{publisher}}
カテゴリ: {{categories}}
isbn 10: "{{isbn10}}"
isbn 13: "{{isbn13}}"
Asin: {{asin}}
出版日: {{publishDate}}
読了日: 
表紙: "{{localCoverImage}}"
リンク: {{link}}
tags: {{tags}}
読了: false
---`,
  Korean: `---
제목: {{title}}
원제: {{originalTitle}}
저자: {{author}}
번역가: {{translator}}
프롤로그: ""
설명: "{{description}}"
총 페이지 수: "{{totalPage}}"
출판사: "{{publisher}}"
카테고리: "{{categories}}"
isbn 10: "{{isbn10}}"
isbn 13: "{{isbn13}}"
Asin: "{{asin}}"
출판일: "{{publishDate}}"
읽은 날짜: 
표지: "{{localCoverImage}}"
링크: "{{link}}"
tags: {{tags}}
읽음: false
---`,
  Arabic: `---
العنوان: {{title}}
العنوان الأصلي: {{originalTitle}}
المؤلف: {{author}}
المترجم: {{translator}}
المقدمة: ""
الوصف: "{{description}}"
عدد الصفحات: "{{totalPage}}"
الناشر: {{publisher}}
التصنيفات: {{categories}}
isbn 10: "{{isbn10}}"
isbn 13: "{{isbn13}}"
Asin: {{asin}}
تاريخ النشر: {{publishDate}}
تاريخ القراءة: 
الغلاف: "{{localCoverImage}}"
الرابط: {{link}}
tags: {{tags}}
تمت القراءة: false
---`,
  Hindi: `---
शीर्षक: {{title}}
मूल शीर्षक: {{originalTitle}}
लेखक: {{author}}
अनुवादक: {{translator}}
प्रस्तावना: ""
विवरण: "{{description}}"
कुल पृष्ठ: "{{totalPage}}"
प्रकाशक: {{publisher}}
श्रेणियाँ: {{categories}}
isbn 10: "{{isbn10}}"
isbn 13: "{{isbn13}}"
Asin: {{asin}}
प्रकाशन तिथि: {{publishDate}}
पढ़ने की तिथि: 
आवरण: "{{localCoverImage}}"
लिंक: {{link}}
tags: {{tags}}
पढ़ी गई: false
---`,
  Bengali: `---
শিরোনাম: {{title}}
মূল শিরোনাম: {{originalTitle}}
লেখক: {{author}}
অনুবাদক: {{translator}}
ভূমিকা: ""
বিবরণ: "{{description}}"
মোট পৃষ্ঠা: "{{totalPage}}"
প্রকাশক: {{publisher}}
বিভাগ: {{categories}}
isbn 10: "{{isbn10}}"
isbn 13: "{{isbn13}}"
Asin: {{asin}}
প্রকাশের তারিখ: {{publishDate}}
পড়ার তারিখ: 
প্রচ্ছদ: "{{localCoverImage}}"
লিংক: {{link}}
tags: {{tags}}
পড়া হয়েছে: false
---`,
  Indonesian: `---
Judul: {{title}}
Judul asli: {{originalTitle}}
Penulis: {{author}}
Penerjemah: {{translator}}
Prolog: ""
Deskripsi: "{{description}}"
Jumlah halaman: "{{totalPage}}"
Penerbit: {{publisher}}
Kategori: {{categories}}
isbn 10: "{{isbn10}}"
isbn 13: "{{isbn13}}"
Asin: {{asin}}
Tanggal terbit: {{publishDate}}
Tanggal dibaca: 
Sampul: "{{localCoverImage}}"
Tautan: {{link}}
tags: {{tags}}
Sudah dibaca: false
---`,
  Urdu: `---
عنوان: {{title}}
اصل عنوان: {{originalTitle}}
مصنف: {{author}}
مترجم: {{translator}}
پیش لفظ: ""
تفصیل: "{{description}}"
کل صفحات: "{{totalPage}}"
ناشر: {{publisher}}
زمرے: {{categories}}
isbn 10: "{{isbn10}}"
isbn 13: "{{isbn13}}"
Asin: {{asin}}
تاریخ اشاعت: {{publishDate}}
پڑھنے کی تاریخ: 
سرورق: "{{localCoverImage}}"
لنک: {{link}}
tags: {{tags}}
پڑھی گئی: false
---`,
};
