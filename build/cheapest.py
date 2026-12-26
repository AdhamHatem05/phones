#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""يولّد صفحات «أرخص X في مصر» من بيانات الكتالوج نفسها: /cheapest/<slug>/

الصفحات ثابتة (مش بترندر في المتصفح) عشان العنوان والوصف والمحتوى يتقرأوا من
جوجل من غير JavaScript. كل رقم فيها جاي من data/index.json و data/photos.json
و data/reviews.json، فمفيش سعر مكتوب بإيد ولا نسخة احتياطية.

الصفحة بتتولد من تاني مع كل تعديل على البيانات (شغّال في وركفلو البناء).

التشغيل:  python3 build/cheapest.py
"""
import datetime, json, os, re, shutil
from urllib.parse import quote
from xml.sax.saxutils import escape

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = "https://adhatem05.github.io/phones"
SITE = "https://adhamhatem05.github.io/phones"
ICON = SITE + "/og.png"
BASE = "/phones"  # الموقع بيتنشر تحت /phones/ على GitHub Pages


def u(path=''):
    """لينك داخلي مطلق من جذر الموقع: بيشتغل من أي عمق ومن غير ما يعتمد على <base>."""
    return BASE + '/' + path.lstrip('/')
AR_MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
             'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر']

HEAD = ("<script>try{if(localStorage.getItem('phones-theme')==='light')"
        "document.documentElement.setAttribute('data-theme','light')}catch(e){}</script>")

NAV = ('<nav><a href="%s">كل الموبايلات</a>'
       '<a href="%s" class="on">أرخص الموبايلات</a>'
       '<a href="%s">قادم</a><a href="%s">مقارنة</a>'
       '<a href="%s">عن الموقع</a></nav>') % (
    u('index.html'), u('cheapest/'), u('coming.html'), u('compare.html'), u('about.html'))

FOOT = ('المواصفات والأسعار من صفحات الموبايلات على '
        '<a href="https://mobizil.com/" rel="nofollow noopener" target="_blank">موبيزل</a>، '
        'منقولة زي ما هي بنفس العملة والرقم. · <a href="%s">من نحن</a>') % u('about.html')

TPL = """<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
{head}
<title>{title}</title>
<meta name="description" content="{desc}">
<link rel="canonical" href="{canon}">
<meta property="og:site_name" content="موبايلك">
<meta property="og:type" content="website">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{desc}">
<meta property="og:url" content="{canon}">
<meta property="og:image" content="{icon}">
<meta name="twitter:card" content="summary">
<meta name="twitter:title" content="{title}">
<meta name="twitter:description" content="{desc}">
<meta name="twitter:image" content="{icon}">
{ld}
<base href="{base}">
<link rel="stylesheet" href="style.css"><link rel="icon" href="icon.svg" type="image/svg+xml">
<link rel="icon" type="image/png" sizes="32x32" href="favicon-32.png">
<link rel="icon" type="image/png" sizes="16x16" href="favicon-16.png">
<link rel="apple-touch-icon" sizes="180x180" href="apple-touch-icon-180.png">
</head><body>
{header}
<div class="wrap">
  <div class="crumb">{home} ← <a href="{hub}">أرخص الموبايلات</a> ← <span>{crumb}</span></div>
  <main>
{body}
    <footer>{foot}</footer>
  </main>
</div>
<script src="theme.js"></script></body></html>
"""


# ---------- أدوات صغيرة زي اللي في core.js ----------
def fd(s):
    """2026-12-24 ← 24 ديسمبر 2026"""
    if not s:
        return ''
    p = str(s).split('-')
    if len(p) != 3 or not p[2].isdigit():
        return str(s)
    return '%d %s %s' % (int(p[2]), AR_MONTHS[int(p[1]) - 1], p[0])


def n(v):
    return '{:,}'.format(int(round(float(v))))


def num_str(v):
    """6.3 ← 6.3 ، 6.0 ← 6"""
    if v is None:
        return ''
    f = float(v)
    return str(int(f)) if f == int(f) else str(f)


FRESH_DAYS = 120  # السعر الأقدم من كده مايدخلش ترتيب «أرخص»


def read_dt(p):
    """تاريخ قراءة السعر (YYYY-MM-DD) كـ date، أو None لو مش موجود أو مش مقروء."""
    try:
        return datetime.date.fromisoformat(str(p.get('_read') or p.get('read_date') or ''))
    except Exception:
        return None


def is_fresh(p, ref):
    d = read_dt(p)
    return bool(d) and (ref - d).days <= FRESH_DAYS


def variants(p):
    vs = [v for v in (p.get('variants') or [])]
    return sorted(vs, key=lambda v: (v.get('storage') is None, v.get('storage') or 0))


def vlabel(v):
    s = ''
    if v.get('storage'):
        s += ('%s تيرا' % num_str(float(v['storage']) / 1024)) if v['storage'] >= 1024 else ('%s جيجا' % num_str(v['storage']))
    if v.get('ram'):
        s += (' / ' if s else '') + '%s رام' % num_str(v['ram'])
    return s or 'النسخة'


def spec_line(p):
    out = []
    if p.get('screen_inch'):
        out.append(num_str(p['screen_inch']) + '″')
    if p.get('chipset_short'):
        out.append(p['chipset_short'])
    if p.get('battery_mah'):
        out.append(num_str(p['battery_mah']) + ' مللي')
    return ' · '.join(out)


def card(p, photos, scores):
    slug = p['slug']
    href = u('p/' + quote(slug, safe='') + '/')
    photo = photos.get(slug) or p.get('img') or ''
    vs = variants(p)
    rows = []
    for v in vs[:3]:
        price = v.get('price')
        cell = ('<b class="num">%s %s</b>' % (n(price), escape(v.get('currency') or ''))) if price is not None \
            else '<b class="na">—</b>'
        rows.append('<div class="v"><span>%s</span>%s</div>' % (escape(vlabel(v)), cell))
    if len(vs) > 3:
        rows.append('<div class="v more">+ %d نسخة تانية</div>' % (len(vs) - 3))
    if not rows:
        rows.append('<div class="v"><span>النسخة</span><b class="na">مفيش سعر</b></div>')
    sc = scores.get(slug)
    img = '<img src="%s" alt="" loading="lazy">' % escape(photo) if photo else ''
    base_v = next((v for v in vs if v.get('price') is not None), None)
    from_line = ''
    if base_v is not None:
        from_line = ('<div class="from" style="font-family:var(--sans);font-size:11px;color:var(--dim);'
                     'margin:1px 0 3px">يبدأ من <b class="num" style="font-size:12.5px;color:var(--ink)">'
                     '%s %s</b></div>') % (n(base_v.get('price')), escape(base_v.get('currency') or 'جنية'))
    return ('<article class="item">'
            '<a class="cover" href="%s" tabindex="-1" aria-hidden="true">%s</a>'
            '<a class="title" href="%s">%s</a>'
            '<div class="sub">%s</div>'
            '%s'
            '<div class="vers">%s</div>'
            '<div class="foot"><span>%s</span>%s%s<span class="yr">%s</span></div>'
            '</article>') % (
        href, img, href, escape(p['name']), escape(spec_line(p)), from_line, ''.join(rows),
        escape(p.get('brand') or ''),
        '<span class="g5">5G</span>' if p.get('fiveg') else '',
        ('<span class="sc num" title="تقييم الموقع">%.1f<i>/10</i></span>' % sc) if sc is not None else '',
        escape(fd(p.get('announced'))))


def price_of(p):
    return p.get('price_egp_min')


def line_names(pages, idx, fams):
    """أسماء خطوط الموديلات اللي بتيجي في المجموعة، الأكبر الأول."""
    slugs = {p['slug'] for p in pages}
    by_fam = {}
    for p in idx:
        if p['slug'] in slugs and p.get('fam'):
            by_fam[p['fam']] = by_fam.get(p['fam'], 0) + 1
    generic = {'xiaomi', 'samsung', 'oppo', 'realme', 'vivo', 'honor', 'infinix',
               'apple', 'google', 'huawei', 'nothing', 'galaxy', 'iphone'}
    names = []
    for slug, c in sorted(by_fam.items(), key=lambda kv: -kv[1]):
        f = fams.get(slug)
        name = (f or {}).get('name') or ''
        if name and c >= 2 and name.strip().lower() not in generic:
            names.append(name)
    return names


def chips(here, all_pages):
    out = ['<div class="chips"><span class="lbl">صفحات أرخص:</span>']
    for q in all_pages:
        if q['slug'] == here:
            continue
        out.append('<a href="%s">%s<span class="c">%d</span></a>'
                   % (u('cheapest/%s/' % q['slug']), escape(q['nav']), q['count']))
    out.append('<a href="%s" class="back">كل الصفحات ←</a></div>' % u('cheapest/'))
    return ''.join(out)


def head_block(h1, sub, kpis):
    return ('    <section class="mast about"><h1>%s</h1><p>%s</p></section>\n'
            '    <div class="sh"><div class="shtop"><div class="sht">%s</div>'
            '<div class="kpis">%s</div></div>%s</div>\n') % (escape(h1), sub, '', kpis[0], kpis[1])


def kpi(v, label, unit=True):
    return ('<div class="kpi"><b>%s</b><span>%s%s</span></div>'
            % (escape(str(v)), escape(label), '<i class="u"> · جنية</i>' if unit else ''))


def ld_list(title, items):
    els = []
    for i, (name, slug) in enumerate(items, 1):
        els.append('{"@type":"ListItem","position":%d,"url":"%s/p/%s/","name":%s}'
                   % (i, SITE, quote(slug, safe=''), json.dumps(name, ensure_ascii=False)))
    data = ('{"@context":"https://schema.org","@type":"ItemList","name":%s,"itemListElement":[%s]}'
            % (json.dumps(title, ensure_ascii=False), ','.join(els)))
    return '<script type="application/ld+json">%s</script>' % data


def write(path, html):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8') as f:
        f.write(html)


def main():
    idx = json.load(open(os.path.join(ROOT, 'data', 'index.json'), encoding='utf-8'))
    photos = json.load(open(os.path.join(ROOT, 'data', 'photos.json'), encoding='utf-8'))
    fams_doc = json.load(open(os.path.join(ROOT, 'data', 'families.json'), encoding='utf-8'))
    fams = {f['slug']: f for f in fams_doc.get('families', [])}
    try:
        rev = json.load(open(os.path.join(ROOT, 'data', 'reviews.json'), encoding='utf-8')).get('reviews') or {}
    except Exception:
        rev = {}
    scores = {k: v.get('score') for k, v in rev.items() if isinstance(v, dict) and v.get('score') is not None}

    # تاريخ قراءة السعر لكل موبايل: من data/stale.json (بيتولد في build/stale.py)
    reads = {}
    try:
        sj = json.load(open(os.path.join(ROOT, 'data', 'stale.json'), encoding='utf-8'))
        for r in (sj.get('rows') or []):
            if r.get('slug') and r.get('read_date'):
                reads[r['slug']] = r['read_date']
    except Exception:
        reads = {}
    for p in idx:
        if reads.get(p['slug']):
            p['_read'] = reads[p['slug']]

    today = datetime.date.today()
    priced = [p for p in idx if not p.get('coming') and price_of(p)]
    live = [p for p in priced if is_fresh(p, today)]
    stale_dropped = len(priced) - len(live)
    read_date = max([p.get('read_date') or '' for p in idx] or [''])
    if not read_date:
        meta = json.load(open(os.path.join(ROOT, 'data', 'meta.json'), encoding='utf-8'))
        read_date = meta.get('read_date') or ''

    PAGES = [
        dict(slug='under-10000', nav='تحت 10 آلاف', kind='band', hi=10000,
             h1='أرخص موبايلات في مصر — تحت 10,000 جنيه',
             t='أرخص موبايلات تحت 10,000 جنيه في مصر — أسعار ومواصفات | موبايلك'),
        dict(slug='10000-15000', nav='10–15 ألف', kind='band', lo=10000, hi=15000,
             h1='موبايلات من 10,000 لـ 15,000 جنيه في مصر',
             t='موبايلات من 10,000 لـ 15,000 جنيه في مصر — أسعار ومواصفات | موبايلك'),
        dict(slug='15000-20000', nav='15–20 ألف', kind='band', lo=15000, hi=20000,
             h1='موبايلات من 15,000 لـ 20,000 جنيه في مصر',
             t='موبايلات من 15,000 لـ 20,000 جنيه في مصر — أسعار ومواصفات | موبايلك'),
        dict(slug='xiaomi', nav='شاومي', kind='brand', brand='شاومي',
             h1='أرخص موبايلات شاومي في مصر',
             t='أرخص موبايلات شاومي في مصر — أسعار Redmi وPoco وXiaomi | موبايلك'),
        dict(slug='samsung', nav='سامسونج', kind='brand', brand='سامسونج',
             h1='أرخص موبايلات سامسونج في مصر',
             t='أرخص موبايلات سامسونج في مصر — أسعار Galaxy | موبايلك'),
        dict(slug='oppo', nav='أوبو', kind='brand', brand='أوبو',
             h1='أرخص موبايلات أوبو في مصر',
             t='أرخص موبايلات أوبو في مصر — أسعار Reno وA | موبايلك'),
    ]

    # اختيار المجموعة لكل صفحة من البيانات نفسها
    for q in PAGES:
        if q['kind'] == 'band':
            lo, hi = q.get('lo'), q.get('hi')
            sel = [p for p in live if (lo is None or price_of(p) >= lo) and (hi is None or price_of(p) < hi)]
        else:
            sel = [p for p in live if p.get('brand') == q['brand']]
        sel.sort(key=lambda p: (price_of(p), p['name']))
        q['items'] = sel
        q['count'] = len(sel)
        q['min'] = price_of(sel[0]) if sel else None
        q['max'] = price_of(sel[-1]) if sel else None
        q['lines'] = line_names(sel, idx, fams) if q['kind'] == 'brand' else []

    # رأس الصفحة (لوجو + ناف) من صفحة موجودة، عشان يفضل نفس الهيدر بالحرف
    src = open(os.path.join(ROOT, 'compare.html'), encoding='utf-8').read()
    m = re.search(r'<header class="top">.*?</header>', src, re.S)
    header = re.sub(r'<nav>.*?</nav>', NAV, m.group(0), flags=re.S)
    # اللوجو كمان مطلق، عشان مايعتمدش على <base>
    header = header.replace('class="logo" href="index.html"',
                            'class="logo" href="%s"' % u('index.html'))

    made = []
    for q in PAGES:
        sel = q['items']
        if not sel:
            continue
        nmin, nmax = q['min'], q['max']
        if q['kind'] == 'band' and q['slug'] == 'under-10000':
            intro = ('دي أرخص %d موبايل في الكتالوج سعرهم أقل من 10,000 جنيه، مرتبين من الأرخص. '
                     'أرخصهم %s بـ%s جنيه، وأغلى واحد في الصفحة لسه تحت العشرة. '
                     'السعر اللي في الكارت هو أقل سعر للنسخة الأساسية، وكل نسخة رام أو تخزين ليها سعرها في صفحة الموبايل.'
                     % (q['count'], sel[0]['name'], n(nmin)))
            desc = ('أرخص %d موبايل تحت 10,000 جنيه في مصر بأسعارهم الحالية: من %s جنيه. '
                    'سعر كل نسخة رام وتخزين ومواصفات كاملة لكل موبايل.' % (q['count'], n(nmin)))
        elif q['kind'] == 'band':
            intro = ('%d موبايل بين %s و%s جنيه، مرتبين من الأرخص. '
                     'أول واحد في الصفحة بـ%s جنيه، وآخر واحد بـ%s جنيه. '
                     'الكارت بيوريك الشاشة والمعالج والبطارية في سطر، وتقدر تفتح أي موبايل تشوف مواصفاته كاملة وسعر كل نسخة.'
                     % (q['count'], n(q.get('lo')), n(q.get('hi')), n(nmin), n(nmax)))
            desc = ('%d موبايل في رينج %s–%s جنيه في مصر، من الأرخص للأغلى، بأسعارهم الحالية: '
                    'من %s جنيه. سعر كل نسخة رام وتخزين ومواصفات كاملة.'
                    % (q['count'], n(q.get('lo')), n(q.get('hi')), n(nmin)))
        else:
            lines = q['lines'][:3]
            extra = (' الخطوط اللي في الصفحة: %s.' % '، '.join(lines)) if lines else ''
            intro = ('%s عندها %d موبايل في الكتالوج، من %s لـ%s جنيه، ودي كلها مرتبة من الأرخص.%s '
                     'أرخصهم %s بـ%s جنيه.'
                     % (q['brand'], q['count'], n(nmin), n(nmax), extra, sel[0]['name'], n(nmin)))
            desc = ('أرخص %d موبايل %s في مصر بأسعارهم الحالية: من %s جنيه لـ%s جنيه. '
                    'سعر كل نسخة رام وتخزين ومواصفات كاملة لكل موبايل.'
                    % (q['count'], q['brand'], n(nmin), n(nmax)))

        kpis = ('<div class="kpis">%s%s%s</div>' % (
            kpi(q['count'], 'موديل', unit=False),
            kpi(n(nmin), 'أرخص سعر'),
            kpi(n(nmax), 'أغلى سعر')))
        page_oldest = min([p.get('_read') or p.get('read_date') or read_date for p in sel] or [read_date])
        q['oldest'] = page_oldest
        sh = ('<div class="sh"><div class="shtop"><div class="sht">'
              '<div class="bsub">أقدم قراءة سعر في الصفحة: %s · أحدث قراءة: %s · الأسعار بالجنيه المصري</div>'
              '</div>%s</div>%s</div>'
              % (fd(page_oldest), fd(read_date), kpis, chips(q['slug'], PAGES)))

        cards = ''.join(card(p, photos, scores) for p in sel)
        notes = ('<div class="about-body">'
                 '<h2>قبل ما تختار</h2>'
                 '<p>السعر المكتوب هو أقل سعر للنسخة الأساسية عندنا. لو الموبايل ليه أكتر من نسخة رام أو تخزين، '
                 'سعر كل نسخة مكتوب على الكارت وفي صفحة الموبايل نفسها.</p>'
                 '<h2>الأسعار دي منين</h2>'
                 '<p>الأسعار منقولة من صفحات مصرية منشورة زي ما هي. أحدث قراءة عندنا كانت %s، '
                 'وأقدم سعر في الصفحة دي اتقرأ في %s. السعر في السوق بيتغير، فاتأكد من المتجر قبل ما تشتري.</p>'
                 '<h2>ليه عدد الموبايلات هنا أقل من الكتالوج</h2>'
                 '<p>الموبايلات اللي بتتباع بره مصر بسعر دولار مش داخلة في الصفحات دي، لأن مفيش ليها سعر مصري. '
                 'هي موجودة في الكتالوج بس معلّم عليها إن سعرها أمريكي.</p>'
                 '</div>' % (fd(read_date), fd(page_oldest)))

        body = ('    <section class="mast about"><h1>%s</h1><p>%s</p></section>\n'
                '    %s\n'
                '    <div class="sechead2"><h2>الأرخص الأول</h2><span class="sub">%d موبايل</span>'
                '<a class="more" href="%s">كل الموبايلات ←</a></div>\n'
                '    <div class="grid">%s</div>\n'
                '    %s\n'
                '    <div class="backrow"><a class="btn ghost sm" href="%s">كل صفحات أرخص</a>'
                '<a class="btn ghost sm" href="%s">قارن بين موبايلين</a>'
                '<a class="btn ghost sm" href="%s">كل الموبايلات</a></div>\n'
                % (escape(q['h1']), intro, sh, q['count'], u('index.html'), cards, notes,
                   u('cheapest/'), u('compare.html'), u('index.html')))

        html = TPL.format(head=HEAD, title=escape(q['t']), desc=escape(desc),
                          canon=SITE + '/cheapest/%s/' % q['slug'], icon=ICON,
                          ld=ld_list(q['h1'], [(p['name'], p['slug']) for p in sel]),
                          base='../../', header=header, crumb=escape(q['h1']), body=body, foot=FOOT,
                          home='<a href="%s">كل الموبايلات</a>' % u('index.html'), hub=u('cheapest/'))
        write(os.path.join(ROOT, 'cheapest', q['slug'], 'index.html'), html)
        made.append(q)

    # صفحة الجامع
    if made:
        rows = ''.join(
            '<a class="item" href="%s" style="border:1px solid var(--line);border-radius:8px;'
            'background:var(--panel2);padding:11px 13px;gap:3px">'
            '<div class="title" style="height:auto;margin:0 0 3px">%s</div>'
            '<div class="sub" style="white-space:normal">%d موبايل · من %s جنيه</div>'
            '<div class="foot"><span>%s</span><span class="yr">%s ←</span></div></a>'
            % (u('cheapest/%s/' % q['slug']), escape(q['h1']), q['count'], n(q['min']),
               'رينج سعر' if q['kind'] == 'band' else q['brand'], 'شوف الصفحة')
            for q in made)
        total = sum(q['count'] for q in made)
        body = ('    <section class="mast about"><h1>أرخص الموبايلات في مصر</h1>'
                '<p>ست صفحات، كل واحدة بتجمع موبايلات الكتالوج في رينج سعر أو ماركة واحدة، مرتبة من الأرخص. '
                'الأرقام جاية من نفس بيانات الموقع، وآخر قراءة للأسعار كانت %s.</p></section>\n'
                '    <div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:12px;margin:14px 0 4px">%s</div>\n'
                '    <div class="about-body"><h2>الصفحات دي بتتحدث لوحدها</h2>'
                '<p>كل صفحة بتتبني من بيانات الكتالوج وقت ما الأسعار تتعدل، فمفيش رقم مكتوب بإيد هنا. '
                'ولو موبايل نزل سعره أو اتضاف جديد، مكانه في الصفحة بيتغير معاه.</p></div>\n'
                '    <div class="backrow"><a class="btn ghost sm" href="%s">كل الموبايلات</a>'
                '<a class="btn ghost sm" href="%s">مقارنة</a></div>\n'
                % (fd(read_date), rows, u('index.html'), u('compare.html')))
        html = TPL.format(head=HEAD,
                          title='أرخص الموبايلات في مصر — بالسعر والماركة | موبايلك',
                          desc=('أرخص الموبايلات في مصر مقسمة بالسعر والماركة: تحت 10 آلاف، 10–15 ألف، '
                                '15–20 ألف، وأرخص شاومي وسامسونج وأوبو. الأسعار الحالية من الكتالوج.'),
                          canon=SITE + '/cheapest/', icon=ICON,
                          ld='', base='../', header=header,
                          crumb='أرخص الموبايلات', body=body, foot=FOOT,
                          home='<a href="%s">كل الموبايلات</a>' % u('index.html'), hub=u('cheapest/'))
        write(os.path.join(ROOT, 'cheapest', 'index.html'), html)

    out = {'generated': read_date, 'pages': [
        {'slug': q['slug'], 'title': q['h1'], 'count': q['count'],
         'min': q['min'], 'max': q['max']} for q in made]}
    json.dump(out, open(os.path.join(ROOT, 'data', 'cheapest.json'), 'w', encoding='utf-8'),
              ensure_ascii=False, indent=1)
    print('cheapest: %d صفحة + الجامع (%s) — %d موبايل قديم اتشال من الترتيب'
          % (len(made), '، '.join('%s:%d' % (q['slug'], q['count']) for q in made), stale_dropped))


if __name__ == '__main__':
    main()
