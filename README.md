# Phrase Sprint: Workplace English Practice

Phrase Sprint is a mobile-first, offline-capable PWA for short workplace English practice. This portfolio build uses three newly written fictional bilingual lessons instead of the original personal content. The interface is in Simplified Chinese, and the speaking exercises are in English.

## Try it

From this directory:

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open http://127.0.0.1:8000/ in a browser. No build, login, API key, or backend is needed. For installation and offline caching, use localhost or an HTTPS host.

1. Pick a 15-, 5-, or 1-minute session.
2. Use browser speech synthesis to hear a phrase, then speak it aloud and mark the card complete.
3. In longer modes, capture a useful expression. In the full mode, try the scripted role-play prompts and self-assess.
4. Complete a day to unlock a phrase card. Import a new JSON lesson pack under Settings when you want more material.

The app uses the device date, with one lesson completion per day. The salary-style number is fictional game scoring, not actual earnings. The role-play prompt is a copyable text prompt; no AI model or microphone is built into this portfolio version. Browser speech depends on installed voices,; the core app makes no third-party network requests.

## Privacy

Demo lessons and scores are synthetic. No real store data, study history, internal URLs, keys, or account information are included. New progress and user-entered content stay in this browser’s local storage. Sharing a copied report or prompt is optional and manual.
