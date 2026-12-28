# APIDocsChat

Paste API docs, or a link to them, and ask questions in plain English. Answers come only from the docs you gave it, with code in your language and a link to the section they came from. If the docs don't cover something, it says so.

## How it works

1. **Add docs.** Enter a URL or paste text. Pages are turned into light Markdown, so headings, tables and code samples keep their shape.
2. **Ask.** The docs are split into sections by heading. Up to about 20,000 characters go to Claude with each question. Shorter docs are sent whole. For longer ones the best matching sections are picked with BM25, and Claude also gets a list of the headings that were left out.
3. **Check.** Each answer lists the sections it used. Press one to open it beside the chat.

## Running it

You need Node 18.18 or newer, a [Supabase](https://supabase.com) project and an [Anthropic API key](https://console.anthropic.com).

```bash
npm install
cp .env.example .env.local
npm run dev
```

1. Fill in `.env.local`.
2. Run `supabase/migrations/001_initial_schema.sql` in the Supabase SQL editor.
3. Create a GitHub OAuth app with the callback `https://<your-project>.supabase.co/auth/v1/callback`, then turn on the GitHub provider in Supabase with its id and secret.
4. In Supabase, under Authentication > URL Configuration, add `http://localhost:3000/auth/callback` to the redirect URLs. Add your production address too when you deploy.

## Plans

| | Free | Pro |
| --- | --- | --- |
| Docs | 3 | Unlimited |
| Questions a month | 20 | Unlimited |
| Length of each doc | 50,000 characters | 200,000 characters |

Limits are enforced in the database as well as the API. There is no payment provider yet, so to put an account on Pro, run this in the SQL editor:

```sql
update profiles set plan = 'pro'
where id = (select id from auth.users where email = 'you@example.com');
```

## Good to know

- A URL reads one page, not a whole site. Pages that need a login or build themselves with JavaScript have to be pasted.
- The fetcher refuses private and internal addresses, and checks every redirect as well.
- Saved docs don't update when the original changes. Add the page again to refresh it.
- It never runs code or calls the APIs it reads about.

## Checks

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

## Stack

Next.js 14, TypeScript, Supabase, Claude, Tailwind CSS and Shiki.
