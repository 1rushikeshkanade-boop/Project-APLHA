"""Builds web/free/: the lists of free books Paperlight can search, and the font its book pages use.

    pip install fonttools
    python3 tools/library/build.py <folder>

The folder holds three downloads:
  pg_catalog.csv.gz   https://www.gutenberg.org/cache/epub/feeds/pg_catalog.csv.gz   (public domain)
  oapen.csv           https://memo.oapen.org/file/oapen/OAPENLibrary.csv
  package/            the unpacked npm package @expo-google-fonts/literata (font: SIL Open Font License)
"""
import csv, gzip, json, os, re, sys

SRC, OUT = sys.argv[1], os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'web', 'free')
LAST_DEATH = 1945   # everyone named on a Gutenberg book died by then: free where copyright lasts up to 80 years after death (India: 60)
csv.field_size_limit(10 ** 9)
flat = lambda s: re.sub(r'\s+', ' ', s).strip()

# ---- Project Gutenberg: English texts whose authors, translators and editors all died long enough ago
SUBJECTS = {'Psychiatry/Psychology': 'Psychology', 'Philosophy & Ethics': 'Philosophy', 'Politics': 'Power and people', 'Sociology': 'Power and people',
    'History - Warfare': 'Power and people', 'Business/Management': 'Business', 'Economics': 'Economics', 'Science - Physics': 'Physics', 'Science - Chemistry/Biochemistry': 'Chemistry',
    'Science - Biology': 'Biology', 'Mathematics': 'Maths', 'Engineering & Technology': 'Technology', 'How To ...': 'Self-improvement', 'Health & Medicine': 'Health', 'Biographies': 'Biography'}
NAMES = ['Psychology', 'Philosophy', 'Power and people', 'Business', 'Economics', 'Physics', 'Chemistry', 'Biology', 'Maths', 'Technology', 'Self-improvement', 'Health', 'Biography', 'History']

def subjects(shelves, old):
    out = {SUBJECTS[c] for c in shelves if c in SUBJECTS} | {'History' for c in shelves if c.startswith('History')} | ({'Maths'} if 'Mathematics' in old else set()) | ({'Physics'} if 'Physics' in old else set()) | ({'Psychology'} if 'Psychology' in old else set())
    return ''.join(chr(97 + NAMES.index(s)) for s in sorted(out, key=NAMES.index))

def free(people):
    for p in people:
        p = re.sub(r'\s*\[[^\]]*\]', '', p)
        if re.search(r'BCE|B\.C\.|^Anonymous$|^Laozi$', p): continue
        m = re.search(r'-\??(\d{2,4})\??$', p)
        if not m or int(m[1]) > LAST_DEATH: return False
    return bool(people)

def name(p):
    p = re.sub(r'\s*\[[^\]]*\]|\s*\([^)]*\)', '', p)
    p = re.sub(r',\s*(active |\d|-|\?).*$', '', p)
    parts = [x.strip() for x in p.split(',') if x.strip() not in ('Sir', 'Mrs.', 'Lady', 'Lord')]
    if len(parts) > 2 and parts[2].endswith(' of'): return f'{parts[1]}, {parts[2]} {parts[0]}'   # Chesterfield, Philip ..., Earl of
    if len(parts) > 1 and re.match(r'(Emperor|King|Queen|Saint|Pope|Prince|of) ?', parts[1]): return parts[0]
    return ' '.join(([parts[1], parts[0]] + parts[2:]) if len(parts) > 1 else parts)

rows = []
for r in csv.DictReader(gzip.open(os.path.join(SRC, 'pg_catalog.csv.gz'), 'rt', encoding='utf8')):
    people = [p for p in r['Authors'].split('; ') if p]
    if r['Type'] != 'Text' or r['Language'] != 'en' or not free(people): continue
    shelves = [s.replace('Category: ', '') for s in r['Bookshelves'].split('; ')]
    if 'Journals' in shelves: continue
    title, _, sub = r['Title'].partition('\n')
    who = [p for p in people if '[' not in p]
    tr = [name(p) for p in people if '[Translator]' in p]
    by = ', '.join(name(p) for p in who[:2]) or (name(people[0]) if not tr else '')
    rows.append('\t'.join([r['Text#'], flat(title), flat(sub)[:90], by, ', '.join(tr[:2]), subjects(shelves, r['Bookshelves'])]))
open(os.path.join(OUT, 'gutenberg.txt'), 'w', encoding='utf8').write('\n'.join(rows))
print('Gutenberg', len(rows))

# ---- OAPEN: English books under a Creative Commons licence
CODES = [('JM', 'Psychology'), ('QD', 'Philosophy'), ('JP', 'Power and people'), ('JH', 'Power and people'), ('JW', 'Power and people'), ('KJ', 'Business'), ('KC', 'Economics'), ('PH', 'Physics'), ('PN', 'Chemistry'),
    ('PS', 'Biology'), ('PB', 'Maths'), ('T', 'Technology'), ('U', 'Technology'), ('VS', 'Self-improvement'), ('M', 'Health'), ('DNB', 'Biography'), ('NH', 'History')]
rows, seen = [], set()
for r in csv.DictReader(open(os.path.join(SRC, 'oapen.csv'), encoding='utf8')):
    if r['dc.date.issued'][:4] > '2100': r['dc.date.issued'] = ''   # a few records have a mistyped year
    m = re.fullmatch(r'https://library\.oapen\.org/bitstream/((?:id|20\.500\.12657)/[\w%.,()+\-/~]+\.pdf)', r['BITSTREAM_Download_URL'])
    c = re.search(r'creativecommons\.org/(?:licenses/([a-z-]+)|publicdomain/zero)', r['BITSTREAM_License'])
    if not m or not c or r['dc.type'] != 'book' or r['dc.language'] != 'eng' or m[1] in seen: continue
    seen.add(m[1])
    codes = re.split(r'\|\||;', r['dc.subject.classification.code'])
    subj = {s for code, s in CODES if any(x.startswith(code) for x in codes)}
    who = [re.sub(r'^([^,]+), *(.+)$', r'\2 \1', flat(p)) for p in re.split(r'\|\||;', r['dc.contributor.author'] or r['dc.contributor.editor']) if p.strip()]
    rows.append((r['dc.date.issued'][:4], '\t'.join([m[1].replace('20.500.12657/', ''), flat(r['dc.title']), flat(r['dc.title.alternative'])[:90], ', '.join(who[:2]) + (' and others' if len(who) > 2 else ''),
        r['dc.date.issued'][:4], ''.join(chr(97 + NAMES.index(s)) for s in sorted(subj, key=NAMES.index)), c[1] or 'cc0'])))
rows.sort(key=lambda x: x[0], reverse=True)
open(os.path.join(OUT, 'oapen.txt'), 'w', encoding='utf8').write('\n'.join(x[1] for x in rows))
print('OAPEN', len(rows))

# ---- The font of converted books, with the numbers a PDF needs
from fontTools import subset
from fontTools.ttLib import TTFont
CHARS = [*range(0x20, 0x7f), *range(0xa0, 0x250), *range(0x2b0, 0x370), *range(0x370, 0x400), *range(0x1e00, 0x2000), *range(0x2010, 0x2070), *range(0x2070, 0x20c0), *range(0x2100, 0x2300), 0x25a0, 0x25cf, 0x2660, 0x2767, *range(0xfb00, 0xfb07)]
info = {}
for key, folder in [('r', '400Regular'), ('i', '400Regular_Italic'), ('b', '600SemiBold')]:
    f = TTFont(os.path.join(SRC, 'package', folder, f'Literata_{folder}.ttf'))
    o = subset.Options(); o.layout_features = []; o.hinting = False; o.notdef_outline = True; o.name_IDs = [0, 1, 2, 13, 14]
    s = subset.Subsetter(o); s.populate(unicodes=CHARS); s.subset(f); f.save(os.path.join(OUT, f'literata-{key}.ttf'))
    cmap, hm, k = f.getBestCmap(), f['hmtx'], 1000 / f['head'].unitsPerEm
    info[key] = {'asc': round(f['hhea'].ascent * k), 'desc': round(f['hhea'].descent * k), 'box': [round(getattr(f['head'], a) * k) for a in ('xMin', 'yMin', 'xMax', 'yMax')],
        'g': {c: [f.getGlyphID(g), round(hm[g][0] * k)] for c, g in cmap.items()}, 'n': round(hm['.notdef'][0] * k)}
json.dump(info, open(os.path.join(OUT, 'literata.json'), 'w'), separators=(',', ':'))
