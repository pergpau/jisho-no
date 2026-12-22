# jisho.no

[jisho.no](https://jisho.no) is a free Norwegian-Japanese dictionary made by
volunteers. Look up a Norwegian word to find Japanese translations, inflections,
pronunciation and example sentences.

Anyone can help improve it by suggesting and voting on translations at
[baksida.jisho.no](https://baksida.jisho.no).

## What's in this repo

| Folder | What it is | Live at |
|---|---|---|
| [`front/`](front) | The public dictionary | [jisho.no](https://jisho.no) |
| [`baksida/`](baksida) | Where volunteers and admins work on translations | [baksida.jisho.no](https://baksida.jisho.no) |
| [`backend/`](backend) | The API and database migrations behind both sites | [api.jisho.no](https://api.jisho.no) |

Both sites are built with Vue 3 and Vite. The API runs on Node.js, Express and PostgreSQL.

## Getting started

Each app has its own dependencies, so run `npm` commands inside its folder.
Start the [backend](backend#running-locally) first, then either site:

```bash
cd front   # or baksida
npm install
npm run dev
```

## Contributing

- **Translations:** sign up at [baksida.jisho.no](https://baksida.jisho.no). No coding needed.
- **Code:** please open an issue before starting on anything big.

## Licenses

- **Translations:** [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/)
- **Example sentences:** from [Tatoeba](https://tatoeba.org), [CC BY 2.0 FR](https://creativecommons.org/licenses/by/2.0/fr/)
- **Code:** `backend` and `baksida` are GPL-3.0

This repo replaces the separate repos in the [jishono](https://github.com/jishono) organization.
