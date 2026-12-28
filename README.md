# Paperlight

A PDF reader for the phone that can turn a chapter into a short illustrated story.

| Folder | What it holds |
|---|---|
| `web/` | The app's page. No build step: `index.html`, `reader.js`, `stories.js` (chapter stories), `storyart.js` (cut-paper drawings) |
| `android/` | The Android app around the page, with app time limits and the reel counter. See its README |
| `tests/` | Browser tests and the test plan |
| `tools/` | Bundles Anthropic's official SDK into `web/anthropic.min.js` |

## How chapter stories work

1. The page reads the chapter's text from the PDF on the phone.
2. It sends one request to Anthropic with the reader's own API key. The reply names what is in each scene (place, light, people, things or a diagram), not images.
3. `storyart.js` draws and animates the scenes. The finished story is kept on the phone, so opening it again makes no request.

The key is kept by the Android app's secure storage (`PLNative.secretSet` / `secretGet`), or in the browser's storage when there is no app around the page. Never commit a key. Model names and prices are at the top of `web/stories.js`.

## Map of the code

[Graphify](https://github.com/Graphify-Labs/graphify) builds a searchable map of the code locally, without an API key:

    pip install graphifyy          # two y's
    graphify update .              # after code changes; writes graphify-out/, which is not committed
    graphify query "how does convert make a story"
    graphify affected "convert"
