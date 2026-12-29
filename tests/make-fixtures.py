"""Builds the small PDF books the tests read. Run: python3 tests/make-fixtures.py"""
import os
from reportlab.lib.pagesizes import A5
from reportlab.pdfgen import canvas
from reportlab.lib.utils import simpleSplit

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fixtures')
W, H = A5
PARA = ('The lamp maker of {t} kept a careful record of each night. He wrote down how long the oil lasted, how bright the flame stood, '
        'and what the weather did to it. After a year he could tell a visitor, before lighting it, how a lamp would behave. ')

def page(c, title, n, head):
    y = H - 50
    if head:
        c.setFont('Times-Bold', 20); c.drawString(40, y, title); y -= 34
    c.setFont('Times-Roman', 11)
    for i in range(5):
        for line in simpleSplit(f'MARK-{title.replace(" ", "")}-{n}. ' * (i == 0) + PARA.format(t=title), 'Times-Roman', 11, W - 80):
            c.drawString(40, y, line); y -= 15
        y -= 6
    c.showPage()

def book(name, outline):
    c = canvas.Canvas(os.path.join(OUT, name), pagesize=A5, invariant=1); c.setTitle(name[:-4].replace('-', ' ').title())
    for ch in range(1, 5):
        for n in range(3):
            if outline and n == 0:
                c.bookmarkPage(f'c{ch}'); c.addOutlineEntry(f'Law {ch}', f'c{ch}', 0)
            if outline and ch == 2 and n == 1:
                c.bookmarkPage('s'); c.addOutlineEntry('Keys to power', 's', 1)
            page(c, f'Law {ch}', n + 1, n == 0)
    c.save()

book('with-contents.pdf', True)
book('no-contents.pdf', False)
c = canvas.Canvas(os.path.join(OUT, 'scanned.pdf'), pagesize=A5, invariant=1); c.setTitle('Scanned')
for _ in range(4):
    c.setFillGray(.6); c.rect(60, 80, W - 120, H - 160, fill=1); c.showPage()
c.save()

# A small EPUB cut and marked the way Project Gutenberg does it, with things a book must not be able to do.
import zipfile, struct, zlib
def png(w, h):
    row = b'\0' + b'\x20\x60\xa0' * w; ch = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d))
    return b'\x89PNG\r\n\x1a\n' + ch(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)) + ch(b'IDAT', zlib.compress(row * h)) + ch(b'IEND', b'')
X = '<?xml version="1.0" encoding="utf-8"?><html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><head><title>x</title><style>p{color:red}</style></head><body>%s</body></html>'
LINE = ''.join('The keeper of the bridge counted every cart that crossed, and at dusk he wrote the number in a small green book. ' for _ in range(3))
F = {
    'META-INF/container.xml': '<container xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf"/></rootfiles></container>',
    'OEBPS/content.opf': '<package xmlns="http://www.idpf.org/2007/opf"><manifest>' + ''.join(f'<item id="{i}" href="{h}" media-type="{t}"{p}/>' for i, h, t, p in [
        ('w', 'wrap0000.xhtml', 'application/xhtml+xml', ''), ('a', 'a.xhtml', 'application/xhtml+xml', ''), ('b', 'b.xhtml', 'application/xhtml+xml', ''), ('c', 'c.xhtml', 'application/xhtml+xml', ''),
        ('f', 'f.xhtml', 'application/xhtml+xml', ''), ('p', 'pic.png', 'image/png', ''), ('m', 'm.svg', 'image/svg+xml', ''), ('n', 'toc.xhtml', 'application/xhtml+xml', ' properties="nav"')])
        + '</manifest><spine>' + ''.join(f'<itemref idref="{i}"/>' for i in 'wabcf') + '</spine></package>',
    'OEBPS/toc.xhtml': X % '<nav epub:type="toc"><ol><li><a href="a.xhtml#con">CONTENTS</a><ol><li><a href="a.xhtml#l1">Chapter I</a></li></ol></li><li><a href="a.xhtml#c1">Chapter I. The Bridge</a><ol><li><a href="b.xhtml#s">The green book</a></li></ol></li><li><a href="c.xhtml#c2">Chapter II. The Flood</a></li><li><a href="f.xhtml#pg-footer">THE FULL PROJECT GUTENBERG LICENSE</a></li></ol></nav>',
    'OEBPS/wrap0000.xhtml': X % '<p>WRAPPER</p>',
    'OEBPS/a.xhtml': X % ('<header id="pg-header"><p>LICENCE-TEXT</p></header><h1>The Bridge Keeper</h1><h3 id="con">CONTENTS</h3><p id="l1">Chapter I</p><h2 id="c1">Chapter I. The Bridge</h2><script>window.top.HACKED=1</script><img src="https://evil.example/x.png" onerror="window.top.HACKED=1" alt=""/>'
        + f'<p><span class="pagenum">[Pg 7]</span>MARK-A {LINE}</p><p onclick="window.top.HACKED=1">He was <i>never</i> wrong, naïve as he seemed. Ἀρετή. {LINE}</p>' + f'<p>{LINE}</p>' * 6 + '<p>MARK-END-A the river rose and'),
    'OEBPS/b.xhtml': X % f'<p>MARK-B fell again.</p><h3 id="s">The <em>green</em> book</h3><p><img src="pic.png" alt="A bridge" style="width: 60%"/></p><table><tr><td>Carts</td><td>41</td></tr></table>',
    'OEBPS/c.xhtml': X % f'<h2 id="c2">Chapter II. The Flood</h2><p>MARK-C so <img src="m.svg" alt="x" style="width: 4ex; height: 2ex; vertical-align: -0.2ex"/> is all. {LINE}</p>',
    'OEBPS/f.xhtml': X % '<footer id="pg-footer"><h2>THE FULL PROJECT GUTENBERG LICENSE</h2><p>LICENCE-TEXT</p></footer>',
    'OEBPS/pic.png': png(300, 200),
    'OEBPS/m.svg': '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 -800 2000 1000"><defs><path id="MJX-1" d="M100 0H700V600H100ZM200 100Q400 300 600 100T600 500Z"/></defs><g transform="scale(1,-1)"><g transform="translate(300,0)"><use xlink:href="#MJX-1"/><rect x="900" y="200" width="600" height="60"/></g></g></svg>'}
F['OEBPS/a.xhtml'] = F['OEBPS/a.xhtml'].replace('rose and</body>', 'rose and</p></body>')
with zipfile.ZipFile(os.path.join(OUT, 'gutenberg.epub'), 'w') as z:
    for i, (k, v) in enumerate(F.items()): z.writestr(zipfile.ZipInfo(k, (2026, 1, 1, 0, 0, 0)), v, zipfile.ZIP_DEFLATED if i % 3 else zipfile.ZIP_STORED)
