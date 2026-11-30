# Adding devotional content

The **Begin with God → Devotionals** library is intentionally empty until the author's original manuscripts are provided.
The app never invents devotional text or attributes generated text to the author.

There are two ways to add devotionals:

1. **Bundled (simplest):** add entries to `src/content/devotionals/index.ts` (`BUNDLED_DEVOTIONALS`). Each entry needs
   `id`, `slug`, `title`, `author`, `book` (e.g. the devotional's title), optional `scripture_ref`, and `body`
   (plain text; blank lines become paragraphs). Redeploy to publish.
2. **Database (no redeploy):** insert rows into `public.devotionals` with `published = true`. All signed-in users can read
   published rows; nobody can write them from the app (only the service role / SQL editor).

```sql
insert into public.devotionals (slug, title, author, book, scripture_ref, body, sort_order, published)
values ('day-1', 'Day 1 — …', 'Author Name', 'Begin with God', 'Matthew 6:33', '…', 1, true);
```

Scripture excerpts shipped with the app (`src/content/scriptures.ts`, `supabase/seed.sql`) are the KJV verses quoted in
the original planner (public domain).
