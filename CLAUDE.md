# CLAUDE.md

Monorepo for jisho.no, a Norwegian-Japanese dictionary. Read the `CLAUDE.md` in the folder you are working in:

- `front/`: public site, Vue 3
- `baksida/`: admin and contribution site, Vue 3 + Vuetify
- `backend/`: Express API and PostgreSQL migrations, used by both frontends
- `docs/`: changelog and shared documentation

Each app has its own dependencies and lockfile; run `npm` from inside its folder. There is no root `package.json`.

When changing an API response or route, check its use in both `front/` and `baksida/`.

## Git

- Never commit or push without explicit instruction from the user.
- Do not include `Co-Authored-By` or other attribution lines in commit messages.
