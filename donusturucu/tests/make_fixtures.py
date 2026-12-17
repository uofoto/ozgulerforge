#!/usr/bin/env python3
"""Duman testi için örnek PDF/görsel dosyaları üretir.
Gereken paketler: pip install reportlab pillow pypdf
Kullanım: python3 tests/make_fixtures.py   (çıktı: tests/fixtures/)"""
import os
from reportlab import rl_config
rl_config.useA85 = 0                      # görseller düz DCTDecode olarak gömülsün
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from PIL import Image, ImageDraw, ImageFont
from pypdf import PdfReader, PdfWriter

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fixtures')
os.makedirs(OUT, exist_ok=True)
P = lambda n: os.path.join(OUT, n)
FONT = next(p for p in ['/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', '/Library/Fonts/Arial Unicode.ttf', 'C:/Windows/Fonts/arial.ttf'] if os.path.exists(p))
pdfmetrics.registerFont(TTFont('TR', FONT))

def table_page(c, n):
    c.setFont('TR', 16); c.drawString(72, 780, f'Türkçe Başlık Sayfa {n}: ığüşöç İĞÜŞÖÇ'); c.setFont('TR', 11); y = 740
    for _ in range(6): c.drawString(72, y, 'Bu bir paragraf satırıdır; şu çağdaş öğrenci güzel yazıyor ve okuyor.'); y -= 16
    y -= 20
    for r in [('Kalem', 'Adet', 'Birim Fiyat', 'Tutar'), ('Kalem A', '2', '1.250,50', '2.501,00'), ('Kalem B', '10', '1.500', '15.000'), ('Kalem C', '3', '0,75', '2,25'), ('Telefon', '1', '05551234567', '12345678901')]:
        for x, v in zip([72, 230, 330, 450], r): c.drawString(x, y, v)
        y -= 18

c = canvas.Canvas(P('text.pdf'), pagesize=A4)
for n in (1, 2, 3): table_page(c, n); c.showPage()
c.save()

c = canvas.Canvas(P('many.pdf'), pagesize=A4)
for i in range(40): c.setFont('TR', 12); c.drawString(72, 780, f'Sayfa {i+1} ' + 'çğıöşü ' * 20); c.showPage()
c.save()

c = canvas.Canvas(P('currency.pdf'), pagesize=A4); c.setFont('TR', 11); y = 780
for i in range(12): c.drawString(72, y, f'₺{100+i} • €{20+i} # = [{i}] ₺ € § ° × Toplam ₺{1000+i}'); y -= 18
c.save()

c = canvas.Canvas(P('rot.pdf'), pagesize=A4); c.setFont('TR', 14); c.drawString(72, 780, 'Sayfa bir dikey'); c.showPage()
c.setPageRotation(90); c.drawString(72, 780, 'Sayfa iki rotate 90'); c.showPage(); c.save()

# taranmış sayfa: yalnızca görsel (metin katmanı yok)
img = Image.new('RGB', (1240, 1754), 'white'); d = ImageDraw.Draw(img); f = ImageFont.truetype(FONT, 26); y = 120
d.text((100, 60), 'Türkçe Başlık Sayfa 1: ığüşöç İĞÜŞÖÇ', fill='black', font=ImageFont.truetype(FONT, 34))
for r in [('Kalem', 'Adet', 'Birim Fiyat', 'Tutar'), ('Kalem A', '2', '1.250,50', '2.501,00'), ('Kalem B', '10', '1.500', '15.000')]:
    for x, v in zip([100, 420, 620, 900], r): d.text((x, y + 100), v, fill='black', font=f)
    y += 50
img.save(P('scan.pdf'), resolution=150)

# fotoğraflı PDF (küçültme testi)
photo = Image.effect_noise((2400, 1600), 60).convert('RGB'); photo.save(P('photo.jpg'), quality=95)
c = canvas.Canvas(P('imgs.pdf'), pagesize=A4)
for i in range(2): c.setFont('TR', 14); c.drawString(72, 800, f'Fotoğraflı sayfa {i+1} — çağdaş şûrâ'); c.drawImage(P('photo.jpg'), 40, 300, width=515, height=343); c.showPage()
c.save()

w = PdfWriter()
for p in PdfReader(P('text.pdf')).pages: w.add_page(p)
w.encrypt('1234'); w.write(open(P('locked.pdf'), 'wb'))

im = Image.new('RGB', (400, 200), 'white'); ImageDraw.Draw(im).rectangle([0, 0, 100, 50], fill='red')
ex = im.getexif(); ex[0x0112] = 6; im.save(P('orient6.jpg'), exif=ex.tobytes(), quality=90); im.save(P('pic.webp'))
print('Hazır:', OUT)
