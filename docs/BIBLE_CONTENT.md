# Bible content

## Rules

- Scripture text shown in Rooted comes only from translations stored in `bible_verses`. Each translation records its licence and attribution in `bible_translations`.
- Text is never generated, paraphrased or invented. If a passage is not available, the app says so and shows nothing in its place.
- Only translations Rooted has the right to display are imported. Today that means public-domain texts.

## Translations shipped

| ID | Name | Licence | Verses |
| --- | --- | --- | --- |
| `BSB` (default) | Berean Standard Bible | Dedicated to the public domain on 30 April 2023 | 31,086 |
| `KJV` | King James Version (1769) | Public domain in most countries. In the United Kingdom it is subject to Crown letters patent | 31,102 |

The verse counts differ because the two translations handle a few textual variants
differently. Each reader page shows the translation's attribution.

**UK deployments:** if Rooted is offered in the United Kingdom, either remove the KJV or
confirm your right to display it there.

## Importing text

The importer downloads the JSON editions from
[scrollmapper/bible_databases](https://github.com/scrollmapper/bible_databases). It
signs in as an administrator with the publishable key and sends the verses in batches to
the `admin_import_bible_verses` RPC, which checks the administrator role. No
service-role key is used.

```bash
ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='…' npm run bible:import -- BSB KJV
# or from a local file in the same format:
ADMIN_EMAIL=… ADMIN_PASSWORD=… npm run bible:import -- BSB --file=./BSB.json
```

The import is idempotent: verses are upserted on (translation, book, chapter, verse).

## Adding a translation

1. Confirm you have the right to display it, in writing if it is not public domain.
2. Insert a row into `bible_translations` with the licence, attribution and source URL.
3. Import its verses. For a licensed API (for example API.Bible), implement the `BibleProvider` interface in `lib/bible/provider.ts` instead of storing the text. Follow the provider's caching and attribution terms, and return an empty result when the API cannot answer.

## Editorial content

Rooted ships with an original starter library, written for Rooted (migration `0700`):

- **Studies:** 14 published studies with 58 reflection questions.
- **Reading plans:** Foundations: 7 Days with Jesus (7 days), The Gospel of John in 21 Days (21 days), Psalms for Anxious Seasons (10 days).
- **Verse of the day:** 60 passages in rotation.

Studies and plans store only references and original commentary. The Scripture text is
read from `bible_verses` when a page is displayed. Administrators can edit, unpublish or
archive all of it under **Admin → Content**. A verse of the day is limited to six verses.
At least one passage always stays in the rotation.

Quotations elsewhere in the interface, such as the Psalm 119:105 line on the 404 page,
use the BSB text exactly as it appears in the database.
