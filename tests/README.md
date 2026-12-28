# Test plan: reader page and chapter stories

Run with `cd tests && npm install && npx playwright install chromium && npm test`. Calls to Anthropic are answered by a mock, so the tests cost nothing and need no key.

| Area | Risk | Type | Covered by the tests |
|---|---|---|---|
| Full screen | Black strip, text under the camera or the progress line | Browser, reads real pixels | 4 page colours, home screen, text view, landscape |
| Existing books | An update loses books or bookmarks | Browser, real database | Upgrade from the old database version |
| API key | Key leaks or is sent elsewhere | Browser | Key form, wrong and admin keys, secure storage, removal, only Anthropic is contacted |
| Converting | Wrong pages sent, charged twice | Browser with mock AI | Request contents, one request per chapter, free reopening, all 3 models, chosen pages, cancel, reading on |
| Failures | Unclear message, half a story saved | Browser with mock AI | 11 kinds of failure, one automatic retry |
| AI output | Script or unknown values from a book or the AI | Browser | Hostile story shown as plain text |
| Player | Stuck or cut off on small screens | Browser | Tap, swipe, keys, Back, autoplay, 4 screen sizes |
| Limits screen | Permission asked without consent, limits not saved | Browser with mock Android | Consent, declining, saving, undo; nothing outside the app |
| Drawings | Broken picture, unreadable text | Browser | Every place, person, pose, thing, diagram; contrast of at least 7:1 |

## Not covered here

- A real request to Anthropic: whether the key is accepted from the app, the true cost, and how good the stories are.
- A real phone: camera cutout, Android's Back button, secure storage, speed of the animations.
- Scanned books. They are refused with a message, because Paperlight has no text recognition.
