# jisho.no

The public dictionary site, [jisho.no](https://jisho.no).

- Search Norwegian words, with suggestions for near matches
- Japanese definitions with furigana, marked by source (including AI translations)
- Inflection tables, pronunciation, related words and example sentences
- Request a missing translation or send feedback on a word
- Interface in Japanese and Norwegian

Built with Vue 3 and Vite. Hosted on Netlify.

## Running locally

```bash
npm install
npm run dev
```

It expects the [backend](../backend) at `http://localhost:3001`. To use another
address, change `VITE_NODE_HOST` in `.env`.

## License

[GPL-3.0](../LICENSE)
