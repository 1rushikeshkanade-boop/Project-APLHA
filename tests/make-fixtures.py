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
