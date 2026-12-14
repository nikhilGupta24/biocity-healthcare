#!/usr/bin/env python3
"""Writes the watermarked dummy lab reports used by the account demo (assets/demo/reports/).

Standard library only: the PDF is assembled by hand (Helvetica, WinAnsi encoding, one page).
Every value is invented. Run from the repo root:  python3 docs/gen_demo_reports.py
"""
import os, zlib

OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'demo', 'reports')
DASH = '\x97'  # em dash in WinAnsiEncoding

REPORTS = {
    'sample-report-full-body.pdf': ('Full Body Checkup', [
        ('Haematology', [('Haemoglobin', '13.8', 'g/dL', '13.0 - 17.0'), ('Total Leucocyte Count', '6.9', '10^3/uL', '4.0 - 10.0'), ('Platelet Count', '242', '10^3/uL', '150 - 410')]),
        ('Diabetes', [('HbA1c (Glycated Haemoglobin)', '5.9', '%', '< 5.7'), ('Fasting Blood Glucose', '101', 'mg/dL', '70 - 100')]),
        ('Lipid Profile', [('Total Cholesterol', '212', 'mg/dL', '< 200'), ('HDL Cholesterol', '46', 'mg/dL', '> 40'), ('LDL Cholesterol', '134', 'mg/dL', '< 100'), ('Triglycerides', '158', 'mg/dL', '< 150')]),
        ('Vitamins', [('Vitamin D (25-OH)', '22.5', 'ng/mL', '30 - 100'), ('Vitamin B12', '386', 'pg/mL', '211 - 911')]),
    ]),
    'sample-report-diabetes-care.pdf': ('Diabetes Care', [
        ('Diabetes', [('HbA1c (Glycated Haemoglobin)', '6.5', '%', '< 5.7'), ('Estimated Average Glucose', '140', 'mg/dL', '< 117'), ('Fasting Blood Glucose', '128', 'mg/dL', '70 - 100')]),
        ('Kidney', [('Serum Creatinine', '0.9', 'mg/dL', '0.6 - 1.1'), ('Urine Microalbumin', '18', 'mg/L', '< 30')]),
        ('Lipid Profile', [('Total Cholesterol', '221', 'mg/dL', '< 200'), ('Triglycerides', '176', 'mg/dL', '< 150')]),
        ('Vitamins', [('Vitamin D (25-OH)', '24.1', 'ng/mL', '30 - 100')]),
    ]),
    'sample-report-advance-full-body.pdf': ('Advance Full Body Checkup', [
        ('Haematology', [('Haemoglobin', '14.2', 'g/dL', '13.0 - 17.0'), ('ESR', '9', 'mm/hr', '0 - 15')]),
        ('Diabetes', [('HbA1c (Glycated Haemoglobin)', '5.6', '%', '< 5.7'), ('Fasting Blood Glucose', '94', 'mg/dL', '70 - 100')]),
        ('Lipid Profile', [('Total Cholesterol', '189', 'mg/dL', '< 200'), ('LDL Cholesterol', '112', 'mg/dL', '< 100')]),
        ('Thyroid', [('TSH', '2.41', 'uIU/mL', '0.27 - 4.20'), ('Free T4', '1.21', 'ng/dL', '0.93 - 1.70')]),
        ('Vitamins', [('Vitamin D (25-OH)', '31.8', 'ng/mL', '30 - 100'), ('Vitamin B12', '452', 'pg/mL', '211 - 911')]),
    ]),
}


def esc(s):
    return s.replace('\\', '\\\\').replace('(', '\\(').replace(')', '\\)')


def text(x, y, s, size=10, font='F1', rgb=(0.12, 0.16, 0.14)):
    return f'BT {rgb[0]} {rgb[1]} {rgb[2]} rg /{font} {size} Tf {x} {y} Td ({esc(s)}) Tj ET\n'


def page(title, sections):
    g = (0.02, 0.59, 0.41)
    c = ''
    c += f'{g[0]} {g[1]} {g[2]} rg 0 792 612 -86 re f\n'
    c += text(40, 752, 'BIOCITY HEALTHCARE', 20, 'F2', (1, 1, 1))
    c += text(40, 732, 'NABL-accredited diagnostics ' + DASH + ' demonstration document', 10, 'F1', (0.9, 1, 0.95))
    c += text(420, 752, 'SAMPLE REPORT', 14, 'F2', (1, 1, 1))
    c += text(40, 676, title, 16, 'F2', g)
    meta = [('Patient', 'Demo Patient (fictional)'), ('Age / Sex', '00 / N.A.'), ('Booking', 'BC-DEMO-0000'), ('Sample', 'Not collected ' + DASH + ' sample document')]
    y = 654
    for i, (k, v) in enumerate(meta):
        x = 40 if i % 2 == 0 else 320
        c += text(x, y, k + ':', 9, 'F2') + text(x + 62, y, v, 9)
        if i % 2:
            y -= 16
    y -= 8
    c += f'0.85 0.9 0.87 RG 0.8 w 40 {y} m 572 {y} l S\n'
    y -= 22
    for name, rows in sections:
        c += f'0.93 0.97 0.95 rg 40 {y - 6} 532 20 re f\n'
        c += text(48, y, name.upper(), 9, 'F2', g)
        y -= 20
        c += text(48, y, 'Test', 8, 'F2', (0.4, 0.45, 0.42)) + text(300, y, 'Result', 8, 'F2', (0.4, 0.45, 0.42)) + text(380, y, 'Unit', 8, 'F2', (0.4, 0.45, 0.42)) + text(470, y, 'Reference', 8, 'F2', (0.4, 0.45, 0.42))
        y -= 15
        for t, v, u, r in rows:
            c += text(48, y, t, 9) + text(300, y, v, 9, 'F2') + text(380, y, u, 9) + text(470, y, r, 9)
            y -= 15
        y -= 10
    c += f'0.85 0.9 0.87 RG 0.8 w 40 90 m 572 90 l S\n'
    c += text(40, 74, 'This is a SAMPLE generated for website testing. It contains no real patient data and must not be', 8, 'F1', (0.4, 0.45, 0.42))
    c += text(40, 62, 'used for any medical decision. Real reports are issued only by Biocity Health Care LLP after pathologist review.', 8, 'F1', (0.4, 0.45, 0.42))
    c += 'q /GS1 gs\n'
    for (x, y0) in ((58, 110), (58, 380)):
        c += f'BT 0.86 0.15 0.15 rg /F2 36 Tf 0.819 0.574 -0.574 0.819 {x} {y0} Tm (SAMPLE {DASH} NOT A REAL REPORT) Tj ET\n'
    c += 'Q\n'
    return c


def pdf(content):
    stream = zlib.compress(content.encode('latin-1'))
    objs = [
        b'<< /Type /Catalog /Pages 2 0 R >>',
        b'<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
        b'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> /ExtGState << /GS1 7 0 R >> >> /Contents 6 0 R >>',
        b'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
        b'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
        b'<< /Length ' + str(len(stream)).encode() + b' /Filter /FlateDecode >>\nstream\n' + stream + b'\nendstream',
        b'<< /Type /ExtGState /ca 0.16 /CA 0.16 >>',
    ]
    out = bytearray(b'%PDF-1.4\n%\xe2\xe3\xcf\xd3\n')
    offsets = []
    for i, o in enumerate(objs, 1):
        offsets.append(len(out))
        out += f'{i} 0 obj\n'.encode() + o + b'\nendobj\n'
    xref = len(out)
    out += f'xref\n0 {len(objs) + 1}\n0000000000 65535 f \n'.encode()
    for off in offsets:
        out += f'{off:010d} 00000 n \n'.encode()
    out += f'trailer\n<< /Size {len(objs) + 1} /Root 1 0 R /Info << /Title (Biocity sample report {DASH} not a real report) /Producer (gen_demo_reports.py) >> >>\nstartxref\n{xref}\n%%EOF\n'.encode('latin-1')
    return bytes(out)


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for fn, (title, sections) in REPORTS.items():
        with open(os.path.join(OUT, fn), 'wb') as f:
            f.write(pdf(page(title, sections)))
        print('wrote', fn)
