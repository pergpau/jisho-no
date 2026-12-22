# jisho.no API

The API behind [jisho.no](https://jisho.no) and
[baksida.jisho.no](https://baksida.jisho.no), live at
[api.jisho.no](https://api.jisho.no).

- Dictionary search, inflections and example sentences
- User accounts, suggestions, votes and comments
- Scheduled jobs: email digests, related words and AI translation of requested words

Built with Node.js, Express and PostgreSQL. Hosted with Coolify.

## Running locally

You need Docker.

```bash
cp .env.example .env
docker compose up
```

This starts the API on port 3001 with a local PostgreSQL, and creates the
database tables. No emails are sent when `NODE_ENV=development`.

The dictionary starts out empty. To add words, start [Baksida](../baksida),
sign up, and make yourself an admin:

```bash
docker compose exec postgres psql -U postgres jishono \
  -c "UPDATE brukere SET admin = true WHERE brukernavn = 'your-username'"
```

Log out and in again afterwards.

With production access, you can use `scripts/fetch-prod-db.sh` to replace your
local database with a copy of the real one.

## Commands

| Command | What it does |
|---|---|
| `npm run migrate:create -- name` | Create a database migration |
| `npm run migrate:up` | Apply pending migrations |
| `npm run translate -- --boy-tabell adj --dry-run` | Preview AI translations for a word class. Reads `.env.prod` |
| `npm run test:smoke` | Test startup, search and login. Needs an empty database |

## License

[GPL-3.0](../LICENSE)
