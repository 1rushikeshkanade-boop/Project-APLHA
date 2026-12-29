# Test plan: reader page, chapter stories, Ask, subject shelves and Today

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
| Free library: search | Books not found, searches sent to others | Browser | Titles, authors, translators, accents, odd characters, subjects, every suggested book present, no request |
| Free library: download | Half a book saved, stuck, fetched twice, unclear failure | Browser with a stand-in for the app | Both libraries, 7 kinds of failure and trying again, cancel, closing the sheet, restart, remove |
| Free library: making pages | Text lost, wrong chapters, a book that runs code | Browser, a small EPUB cut like Gutenberg's | Text, chapters, picture, formula, licence pages left out, scripts and outside pictures ignored |
| Limits screen | Permission asked without consent, limits not saved | Browser with mock Android | Consent, declining, saving, undo; nothing outside the app |
| Drawings | Broken picture, unreadable text | Browser | Every place, person, pose, thing, change and diagram; contrast of at least 7:1 |
| Button rule | Money spent without a press | Browser, counts requests | Reading, opening every sheet, typing, choosing; one press is one request; double press; Convert follows it too |
| Questions | Wrong pages sent, answer misleading | Browser with mock AI | Page, chapter and whole-book contents; follow-up; "not from this book" note; repeated question is free |
| Idea animations | Cannot be drawn, does not move, cut off | Browser | 9 moving pictures with odd labels, real movement, reduced motion, 3 phone sizes, loose formatting from a small model |
| Science books | Formulas lost | Browser | Page picture is sent, readable size, about 1,700 tokens at most; scanned pages |
| Paper books: reading | Wrong order, lost words, page numbers in the text | Browser, with what ML Kit really read from the pictures | Bent page, open book, sideways, no words, headings and paragraphs, search, contents |
| Paper books: collecting | Photos lost, chapter saved twice | Browser, real database | Restart before saving, moving, removing, second chapter, taking the last one back, unreadable pictures, missing title |
| Paper books: AI | A photo leaves the phone, a request without a press | Browser with mock AI | Story and question send words only, after a press |
| Subjects | A book disappears from the library | Browser, real database | Add, move, rename, remove, restart |
| Update from stage 1 | Books or stories lost | Browser, real database | Upgrade from database version 2 |
| Today: water | Wrong total, or lost at midnight | Browser, set clock | Adding, undo, deleting, goal, earlier days, new day, restart |
| Today: reminders | Nagging, or none at all | Browser with a stand-in for the app | Water every 30 minutes, workout by weekday, skincare, ranges past midnight, quiet once done, permissions, tapping one |
| Today: finished tasks | Garden or challenge pays wrongly | Browser | The event and facts after each change, undo, a changed plan |
| Today: gym | Wrong current or best set | Browser | Sets, 62,5 typed with a comma, body weight, limits, chart, removing an exercise keeps its sets |
| Today: weekly plan | Wrong routine on a day, logs lost | Browser, set clock | A routine per weekday, a week passing, order, shared, changed and deleted routines, a log from version 1.2 |
| Today: goals | A goal that is too heavy or never moves | Browser, set clock | Next goal after each kind of workout, never above the target, light weights, body weight, target set and removed |
| Today: skincare and body | History changes by itself | Browser | Ticks per day, edited steps, measurements, photos made smaller |
| Today: time | Minutes lost or counted twice | Browser, set clock | Timer over a restart and midnight, forgotten timer, by hand, reading, phone apps with and without access |
| Today: privacy | Personal data leaves the phone | Browser, counts requests | No request at all, script in names shown as plain text |
| Today: layout | Cut off, unreachable, unreadable | Browser | 3 phone sizes, light and dark contrast, touch size, Back |
| Challenges: messages | Friends see wrong or old progress | Browser, two phones | Invite, join, progress both ways, old and own messages, year-long challenge, cut-off text |
| Challenges: ticking | Ticks lost or unfair | Browser, set clock | Linked tasks and undo, restart, start on 1 January, weekly tasks, late joiners |
| Challenges: privacy | Personal data in a message, or a friend's text runs code | Browser | Message contents after logging water and weight, no request, hostile and broken messages |
| Notes: writing | A note is lost, or belongs to the wrong page | Browser, real database | Book and page, restart, a sentence from the page, scanned page, half-written notes, letter limit, script shown as text |
| Notes: reading | A note cannot be found again | Browser, set clock | One a day, another, the list, change, delete, Back, opening its page, a removed book |
| Notes: reminders | None come, the same one again and again, or one without consent | Browser with a stand-in for the app, set clock | Asked once, permission, 60 days, random times in the chosen hours, every note has its turn, restart, days away, edited and deleted notes, tapping one |
| Update from version 1.3 | Books or logs lost | Browser, real database | Upgrade from database version 5 |
| Update from stage 2 | Books, stories or answers lost | Browser, real database | Upgrade from database version 3 |
| Garden: coins | Paid twice, or lost | Browser, real database | Undo and redo, all four for the golden flower, restart, new day, earlier days, changed goal, logs from before the garden |
| Garden: own and challenge tasks | A missed task disappears, endless coins | Browser, set clock | Daily and one-time tasks, limits, paid for the first 5 a day |
| Garden: shop and planting | Charged without a flower, a flower overwritten | Browser | Cancel, taken place, too few coins, move, swap, full month, new year |
| Garden: plants and islands | A plant shows the wrong stage, a tap lands on another tile | Browser, set clock | Growing with each glass, islands opening when promised, taps on six tiles, the sky by hour, every picture present |
| Garden: layout | Unreadable, unreachable | Browser | 3 phone sizes, light and dark contrast, keyboard, Back |
| Glim: reactions | Blocks a tap, reacts to nothing or to an undo | Browser | Water, sets, skincare, own tasks, refused input, in sight and out of sight |
| Glim: celebrations | Coins lost or shown wrongly, stuck on screen | Browser, set clock | Once a day per task, the count, closing early, Back, two at once, all four, days in a row, sounds and switches, reduced motion, 3 phone sizes |
| Update from before the garden | Books or logs lost | Browser, real database | Upgrade from database version 4 |

## Not covered here

- Opening WhatsApp from the Android app, and copying a message out of WhatsApp.
- A real request to Anthropic: whether the key is accepted from the app, the true cost, and how good the stories, answers and animations are.
- Real books from the libraries. On 2026-12-30 every suggested classic was downloaded and opened once by hand, and one PDF was fetched from OAPEN.
- A real phone: camera cutout, Android's Back button, secure storage, speed of the animations.
- Reminders arriving while Paperlight is closed, and real app times. The Android app does both.
- Real photos of a real book. `make-photos.py` draws the pictures, and `fixtures/photos/*.json` is what ML Kit read from them on an Android 14 image (`PhotoTextTest` writes them to the app's files folder).
- Scanned PDF chapters. They are refused with a message, because text recognition is only used for photos. A single scanned page can be asked about as a picture.
