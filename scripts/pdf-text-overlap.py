"""Print-layout harness, step 3: flag text lines in a PDF whose boxes intersect (content that ran into the page tail). Needs poppler-utils (pdftotext).

    python3 scripts/pdf-text-overlap.py report.pdf
"""
import subprocess, sys, re, html
pdf = sys.argv[1]
xml = subprocess.run(['pdftotext', '-bbox-layout', pdf, '-'], capture_output=True, text=True).stdout
pages = re.findall(r'<page width="([\d.]+)" height="([\d.]+)">(.*?)</page>', xml, re.S)
total = 0
for pno, (w, h, body) in enumerate(pages, 1):
    lines = []
    for lm in re.finditer(r'<line xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">(.*?)</line>', body, re.S):
        x0, y0, x1, y1 = map(float, lm.groups()[:4])
        words = re.findall(r'<word[^>]*>(.*?)</word>', lm.group(5))
        text = html.unescape(' '.join(words))
        if y1 - y0 < 2 or not text.strip(): continue
        lines.append((x0, y0, x1, y1, text))
    hits = []
    for i in range(len(lines)):
        a = lines[i]
        for j in range(i + 1, len(lines)):
            b = lines[j]
            ox = min(a[2], b[2]) - max(a[0], b[0])
            oy = min(a[3], b[3]) - max(a[1], b[1])
            ha, hb = a[3] - a[1], b[3] - b[1]
            if ox > 4 and oy > 0.45 * min(ha, hb) and abs(a[1] - b[1]) >= 3:
                hits.append((a, b))
    if hits:
        total += len(hits)
        print(f'page {pno}: {len(hits)} overlapping line pairs')
        for a, b in hits[:4]:
            print(f'   y={a[1]:.0f} "{a[4][:50]}"  <->  y={b[1]:.0f} "{b[4][:50]}"')
print('TOTAL', total, 'overlaps in', len(pages), 'pages')
