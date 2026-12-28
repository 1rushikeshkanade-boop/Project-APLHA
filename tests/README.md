# Test plan: reader page, chapter stories, Ask and subject shelves

Run with `cd tests && npm install && npx playwright install chromium && npm test`. Calls to Anthropic are answered by a mock, so the tests cost nothing and need no key.

| Area | Risk | Type | Covered by the tests |
|---|---|---|---|
| Full screen | Black strip, text under the camera or the progress line | Browser, reads real pixels | 4 page colours, home screen, text view, landscape |
| Existing books | An update loses books or bookmarks | Browser, real database | Upgrade from the old database version |
| API key | Key leaks or is sent elsewhere | Browser | Key form, wrong and admin keys, secure storage, removal, only Anthropic is contacted |
| Converting | Wrong pages sent, charged twice | Browser with mock AI | Request contents, one request per chapter, free reopening, all 3 models, chosen pages, cancel, reading on |
| Failures | Unclear message, half a story saved, a second charge | Browser with mock AI | 12 kinds of failure, no request without a press |
| AI output | Script or unknown values from a book or the AI | Browser | Hostile story shown as plain text, a loosely written story still gets sensible pictures, stories saved by the first version still play |
| Player | Stuck or cut off on small screens | Browser | Tap, swipe, keys, Back, autoplay, 4 screen sizes |
| Limits screen | Permission asked without consent, limits not saved | Browser with mock Android | Consent, declining, saving, undo; nothing outside the app |
| Drawings | Broken picture, unreadable text | Browser | Every place, person, pose, thing, change and diagram; contrast of at least 7:1 |
| Button rule | Money spent without a press | Browser, counts requests | Reading, opening every sheet, typing, choosing; one press is one request; double press; Convert follows it too |
| Questions | Wrong pages sent, answer misleading | Browser with mock AI | Page, chapter and whole-book contents; follow-up; "not from this book" note; repeated question is free |
| Idea animations | Cannot be drawn, does not move, cut off | Browser | 9 moving pictures with odd labels, real movement, reduced motion, 3 phone sizes, loose formatting from a small model |
| Science books | Formulas lost | Browser | Page picture is sent, readable size, about 1,700 tokens at most; scanned pages |
| Subjects | A book disappears from the library | Browser, real database | Add, move, rename, remove, restart |
| Update from stage 1 | Books or stories lost | Browser, real database | Upgrade from database version 2 |

## Not covered here

- A real request to Anthropic: whether the key is accepted from the app, the true cost, and how good the stories, answers and animations are.
- A real phone: camera cutout, Android's Back button, secure storage, speed of the animations.
- Scanned chapters. They are refused with a message, because Paperlight has no text recognition. A single scanned page can be asked about as a picture.
