# Paperlight

A PDF reader for the phone that can turn a chapter into a short illustrated story, answer questions about the book and animate a hard idea. Its Today page logs water, gym, skincare, body and time.

| Folder | What it holds |
|---|---|
| `web/` | The app's page. No build step: `index.html`, `reader.js` (library, subject shelves, reading), `ai.js` (key, models, the one request function), `stories.js` (chapter stories and the player), `ask.js` (questions and idea animations), `storyart.js` (cut-paper drawings), `daily.js` (the Today page), `notes.js` (short notes), `garden.js`, `flowers.js` and `art/` (the garden), `glim.js` (the character), `challenge.js` (friend challenges), `library.js` and `epub.js` (free libraries), `photos.js` (paper books from photos) |
| `android/` | The Android app around the page, with daily time limits for social apps. See its README |
| `tests/` | Browser tests and the test plan |
| `tools/` | `art/` renders the pictures. The rest bundles Anthropic's official SDK into `web/anthropic.min.js` |

## How chapter stories work

1. The page reads the chapter's text from the PDF on the phone.
2. It sends one request to Anthropic with the reader's own API key. The reply is plain lines, not JSON or images: a heading, one or two sentences, and a picture line such as `p12 dusk court: king left raise crown break; noble right bow`. This keeps it short enough for the cheapest model.
3. `StoryArt.read` turns each picture line into a scene and fills in whatever the model left out. `storyart.js` draws and animates the scenes. The finished story is kept on the phone, so opening it again makes no request.

The key is kept by the Android app's secure storage (`PLNative.secretSet` / `secretGet`), or in the browser's storage when there is no app around the page. Never commit a key. Model names and prices are at the top of `web/ai.js`.

## How the Free library works

The reader searches two libraries that give books away and downloads what they choose. Paperlight has no server and hosts no books.

1. The search runs on the phone, in `web/free/gutenberg.txt` (classics) and `web/free/oapen.txt` (open access books). These are the libraries' own lists, shortened by `tools/library/build.py`. Run it again now and then for new books. Neither library is asked anything during a search: Gutenberg blocks automated searches, and OAPEN's search interface is closed to the public.
2. **Copyright.** Gutenberg checks United States law only. The list therefore keeps a classic only when everyone Gutenberg names on it (author, translator, editor) died by 1945, which covers India (60 years) and countries with up to 80. Books with an unknown date are left out. From OAPEN only books with a Creative Commons licence are listed.
3. A download goes through the Android app (`library/FreeLibraries.kt`), because the libraries don't let web pages read their files. The page asks for `library/gutenberg/<number>` or `library/oapen/<file>`; no other address can be reached. `PLNative.libraries()` tells the page that this exists.
4. OAPEN hands over a PDF, which is kept as it is. Gutenberg hands over an EPUB. `epub.js` cleans it, lets the browser lay it out in pages for a phone, and writes a PDF with chapters, so stories, Ask, notes and search work as with any other book.

Users download from the library themselves. Before charging money for the app, read [Project Gutenberg's licence](https://www.gutenberg.org/policy/license.html) on the use of its name.

## How Ask works

**Nothing is generated until its button is pressed, and one press is one paid request.** `PLAI.ask` is called only from Convert, Get answer, Answer again and Show animation. Keep it that way for new AI features; `tests/ask.test.cjs` checks it.

1. The reader types a question and chooses where to look: this page (with the pages beside it), the chapter, or the whole book. For the whole book the phone searches the text itself and sends only the 8 best pages.
2. A page can also be sent as a picture, for formulas, figures and scans. This is on by default for books on a science shelf.
3. An answer comes back as short JSON. An animation comes back in a line format (see `I_SYSTEM` in `web/ask.js`) that names a moving picture for each step, such as `particles` or `graph`. `storyart.js` draws and moves it.
4. Both are kept in the `answers` store on the phone. Opening them, or asking the same question again, makes no request.

## How paper books work

`photos.js` turns photos of a chapter into a book in the library. It uses no AI and makes no request.

1. Each photo goes to `PLNative.readPhoto(id, base64Jpeg)`. The Android app reads the words with Google's ML Kit on the phone and answers with `plPhotoText(id, json)`: `{"lines":[{"t","x","y","w","h","a"}]}` in pixels, `a` being the slope in degrees, or `{"error"}`. A sideways photo is turned and read again.
2. A photo of an open book is cut at the spine into two pages. `tidyLines` levels the lines, straightens the margins and drops page numbers and running titles, so that text view finds whole paragraphs.
3. The book is saved as an ordinary PDF: the page pictures, their words as an invisible layer, and one entry in the contents per chapter. Reading, search, stories and Ask therefore need nothing special. The `files` record also has `photo`, which says where each picture is in the PDF, so that a later chapter can be added at the end.
4. Pages wait in the `files` store as `photo-draft-…` until the chapter is saved, because Android may close Paperlight while the camera is open.

In a browser without the app the pages are kept as pictures only. The recognition covers languages in Latin letters.

## How Today works

`daily.js` keeps everything on the phone and makes no network request. It has three stores in the page's database: `days` (one record per calendar day: drinks, skincare steps, body measurements, time), `sets` (one record per gym set) and `photos` (progress photos, made smaller first). The water goal, skincare steps, exercise list, weekly workout plan, targets and running timer are in `localStorage` under `pl.daily`.

In the weekly plan, each weekday points to a routine, and a routine is a name with a list of exercises. The next goal for an exercise is worked out on the phone by `nextGoal` from the last workout's best set: one more rep, then more weight at the top of the rep range, up to the user's target.

A few parts need the Android app, and the page hides or explains them when a function is missing:

| Function | What it does |
|---|---|
| `PLNative.setReminders(json)` | Replaces all reminders, so `daily.js` also sends those for short notes. `{"items":[{"id","tag","time":"09:00","days":[1],"title","text","doneDay":"2026-12-29"}]}`. `days` are weekdays with Sunday as 0, and daily when missing. An item stays quiet on its `doneDay`, because its task is finished. A new notification replaces the one with the same `tag`. An item with a `date`, such as `"2026-12-30"`, comes on that day only |
| `PLNative.exactState()` | `"on"` when reminders may be exact, otherwise `"ask"` |
| `PLNative.askExact()` | Opens the "Alarms & reminders" setting |
| `PLNative.reminderState()` | `"on"`, `"off"` or `"ask"` |
| `PLNative.askReminders()` | Asks for the notification permission, or opens its settings |
| `PLNative.usageDays(n)` | Time per app: `{"access":true,"days":[{"day","apps":[{"id","name","min"}]}]}` |
| `PLNative.askUsage()` | Opens the usage access setting |

Other parts of the page can follow what the user finishes: after each change `daily.js` sends a `pl-day` event with the day, and `PLDaily.facts(day)` returns `{water, workout, am, pm}`.

The app calls `plOpenToday(id)` when a reminder is tapped, with the `id` of its item, and `plRemindersChanged()` when the user returns to it.

## How short notes work

`notes.js` keeps notes of up to 300 letters in the `notes` store, each with the book's id and title and the page. A note outlives its book. There is no AI and no request; the sentences offered while writing come from the page's own text.

- Today shows one note a day: the one a notification brought, or else one that changes daily.
- Reminders are off until the user switches them on, and are offered once, after the first note. The settings are in `C.rems.notes` in `daily.js`.
- The page picks the times and notes itself, for 60 days ahead, so notifications keep coming while the app stays closed. After 60 days without opening Paperlight they stop. `plan` keeps the result in `localStorage` under `pl.notePlan` and makes it longer when half is used up.
- The chosen hours are split into one part for each reminder of the day, with a random minute in each. Every note has its turn before one comes back.
- An item's id is `note/<note>/<time>`. A tap hands it back, and Today shows that note.

## How the look works

`game.css` loads last and gives every screen the same look: the garden's sky and hill on top, tiles and buttons that press down, Baloo 2, and one set of colours for light and dark. New screens should use its shared classes (`.btn`, `.chip`, `.seg`, `.box`, `.sw`, `.mi`, `.sheetp`, `h2.sec`) and variables (`--paper`, `--edge`, `--track`, `--soft`, `--leaf`, `--gold`). The page of an open book is left alone on purpose.

## How the garden works

A finished task plants a flower and earns coins, and coins buy other flowers. `garden.js` holds the rules and prices, `flowers.js` the drawings.

- `daily.js` sends `pl-day` on `window` after every change, and the garden reads `PLDaily.facts(day)`. Challenges send `pl-task` with `{id, day, done, title}` for tasks the user typed.
- All four tasks in one day grow a golden flower worth 15 more coins. It cannot be bought.
- A month is a row of floating islands with 36 places each. The next island opens before the last one is full (`opensAt`), and the page shows how many flowers are missing.
- On Today, `PLDaily.progress(day)` decides whether a plant is a seed, a sprout, a bud or in bloom. The sky follows the clock (`Glim.sky`).
- Each flower is one record in the `garden` store. Its id holds the day and the task, so a task can pay only once a day. Undoing a task switches the record off.
- The coin total is never stored. It is what the flowers earned minus what the bought ones cost.
- Reading pays too: the daily reading goal (15 minutes unless changed) grows a paper flower and pays 10 coins, and a book read to its last page pays 30, once per book. It is not one of the four tasks for the golden flower. Nothing is celebrated while a book is open: it waits for `pl-closed`.
- When the page starts, the garden only adds what is missing, so changing a goal later does not take flowers from earlier days.
- Coins exist only in the app. They are not money and cannot be bought.

### Its pictures

Every picture in `web/art/` is rendered in 3D with Blender from the scripts in `tools/art/`, with one camera and one light, so they fit together. To add a flower, write its function in `flowers.py`, add its name to `ALL`, and follow the README there.

## How friend challenges work

There is no server and no account, by Rushikesh's choice. `challenge.js` puts a card on Today and keeps everything in `localStorage` under `pl.challenges`. **Friends see progress only when it is sent to them.** A message has a readable part for anyone, and a last line starting `PL1:` that another Paperlight reads when the message is pasted. The first message is also the invitation. The line holds the challenge, the sender's name, their tasks and one bit per task and day; nothing else from Today is in it. `readLine` treats it as untrusted and keeps only known shapes. A newer message from the same person replaces the older one.

A task linked to water, workout or skincare follows `PLDaily.facts(day)` after each `pl-day` event. Ticking a typed task dispatches `pl-task` on `window` with `{id, day, done, title}`.

## How Glim works

`glim.js` holds Paperlight's character, a paper lantern: the drawing, its lines, its sounds and its moves (in `glim.css`). It uses no AI and makes no request.

- Each glass, set and skincare step gets a short reaction, on Today itself or popping up when Glim is out of sight. It never blocks a tap.
- The first time water, a workout or a skincare routine is finished on a day, Glim floats down and hands over the coins. The coins are already saved by then, so closing the app early loses nothing. Repeating a task after an undo does not celebrate again.
- Finishing all four adds one more celebration a day. Days in a row are worked out from the flowers.
- Reactions and sounds can be switched off at the bottom of Garden. With reactions off, a line of text says what was earned.
- `Glim.svg(mood, act)` returns every picture of the character.

## Map of the code

[Graphify](https://github.com/Graphify-Labs/graphify) builds a searchable map of the code locally, without an API key:

    pip install graphifyy          # two y's
    graphify update .              # after code changes; writes graphify-out/, which is not committed
    graphify query "how does convert make a story"
    graphify affected "convert"
