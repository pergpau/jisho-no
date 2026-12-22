# Baksida

The "back side" of jisho.no, where the dictionary gets made:
[baksida.jisho.no](https://baksida.jisho.no). Anyone can sign up and contribute.

**Everyone can**
- Suggest translations and new words
- Vote and comment on suggestions
- Approve AI translations
- Post on the community wall and see statistics

**Admins can also**
- Edit the dictionary directly
- Accept or reject suggestions
- See users and page visits

A suggestion is added to the dictionary when three other users vote for it, or
when an admin approves it. Only admins can reject suggestions.

Built with Vue 3, Vuetify and Vite. Hosted on Netlify. The interface is in
Norwegian and Japanese.

## Running locally

```bash
npm install
npm run dev
```

It expects the [backend](../backend) at `http://localhost:3001`. To use another
address, change `VITE_NODE_HOST` in `.env`.

## License

[GPL-3.0](../LICENSE)
