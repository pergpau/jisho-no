# jisho.no API

The API behind [jisho.no](https://jisho.no) and
[baksida.jisho.no](https://baksida.jisho.no), live at
[api.jisho.no](https://api.jisho.no).

- Dictionary search, inflections and example sentences
- User accounts, suggestions, votes and comments
- Scheduled jobs: email digests, related words and AI translation of requested words

Built with Node.js, Express and PostgreSQL. Hosted with Coolify.

## Running locally

Create `.env` with the variables listed in [CLAUDE.md](CLAUDE.md#environment-variables).
For the included database, set `DB_HOST_NODE=postgres`. Then run:

```bash
docker compose -f docker-compose.yaml -f docker-compose.dev.yaml up
```

This starts the API on port 3001 with a local PostgreSQL. No emails are sent
when `NODE_ENV=development`.

> **Note:** Migrations run at startup but currently fail on an empty database,
> so you need a copy of the existing one. With production access, use
> `scripts/fetch-prod-db.sh`, which replaces your local `jishono` database.

## Commands

| Command | What it does |
|---|---|
| `npm run migrate:create -- name` | Create a database migration |
| `npm run migrate:up` | Apply pending migrations |
| `npm run translate -- --boy-tabell adj --dry-run` | Preview AI translations for a word class. Reads `.env.prod` |
| `npm run test:smoke` | Test startup, search and login. Needs an empty database |

## License

[GPL-3.0](../LICENSE)
