#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""يولّد صفحة ثابتة لكل موبايل على /p/<slug>/ من ملف data/phones/<slug>.json.

ليه؟ لأن كل صفحات الموبايلات كانت نفس الملف phone.html?p=<slug>، فالعنوان والوصف
وصورة المشاركة كانوا نسخة واحدة لكل الموبايلات. الصفحات دي بتاخد من بيانات كل
موبايل: عنوانه، وصفه، canonical، وog:image من صورته، وكمان JSON-LD للمنتج.

الشكل والتصميم بيتوارثوا من phone.html نفسه (نفس الهيدر والفوتر والستايل)، والباقي
بيترندر في المتصفح بـ phone.js زي الأول، بس هو بيعرف الـ slug من window.PHONE_SLUG.

التشغيل:  python3 build/phone_pages.py
"""
import json, os, glob, shutil, html

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = "https://adhamhatem05.github.io/phones"

OLD_TITLE = "<title>مواصفات وسعر الموبايل — موبايلك</title>"
OLD_OG_TITLE = '<meta property="og:title" content="مواصفات وسعر الموبايل — موبايلك">'
OLD_OG_DESC = ('<meta property="og:description" content="مواصفات وسعر الموبايل بالتفصيل: '
               'الشاشة والمعالج والكاميرا والبطارية، ونسخ التخزين والرام بسعر كل نسخة.">')
OLD_OG_URL = '<meta property="og:url" content="https://adhamhatem05.github.io/phones/phone.html">'
OLD_OG_IMG = '<meta property="og:image" content="https://adhamhatem05.github.io/phones/og.png">'
OLD_TW_TITLE = '<meta name="twitter:title" content="مواصفات وسعر الموبايل — موبايلك">'
OLD_TW_DESC = ('<meta name="twitter:description" content="مواصفات وسعر الموبايل بالتفصيل: '
               'الشاشة والمعالج والكاميرا والبطارية، ونسخ التخزين والرام بسعر كل نسخة.">')
OLD_TW_IMG = '<meta name="twitter:image" content="https://adhamhatem05.github.io/phones/og.png">'
OLD_PHONEJS = '<script src="phone.js"></script>'
VIEWPORT = '<meta name="viewport" content="width=device-width,initial-scale=1">'

AR_MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
             'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر']


def fd(s):
    """2026-12-24 ← 24 ديسمبر 2026"""
    if not s:
        return ''
    p = str(s).split('-')
    if len(p) != 3 or not p[2].isdigit():
        return str(s)
    return '%d %s %s' % (int(p[2]), AR_MONTHS[int(p[1]) - 1], p[0])


def price_text(p):
    if p.get('coming'):
        return 'لسه ما اتعلهنش رسميًا، والسعر غير معروف'
    if p.get('price_egp_min'):
        return 'يبدأ من %s جنيه' % format(int(p['price_egp_min']), ',')
    usd = p.get('price_usd') or {}
    if usd.get('amount'):
        return 'السعر الأمريكي $%s (مش سعر مصري)' % format(int(usd['amount']), ',')
    return 'مفيش سعر منشور'


def og_image(p):
    """صورة المشاركة: صورة الموبايل نفسها (jpg لو موجود، وبعده webp)، وإلا صورة الموقع."""
    slug = p['slug']
    for ext in ('.jpg', '.png', '.webp'):
        if os.path.exists(os.path.join(ROOT, 'img', 'photos', slug + ext)):
            return '%s/img/photos/%s%s' % (SITE, slug, ext)
    return SITE + '/og.png'


def title_of(p):
    if p.get('coming'):
        return '%s — قادم (غير معلن رسميًا) | موبايلك' % p['name']
    return '%s — السعر والمواصفات في مصر | موبايلك' % p['name']


def desc_of(p):
    name = p['name']
    if p.get('coming'):
        d = ('%s لسه ما اتعلهنش رسميًا من الشركة. المواصفات المتوقعة من التسريبات '
             'بمصادرها، والسعر غير معروف. آخر تحديث %s.' % (name, fd(p.get('rumor_updated'))))
    else:
        d = '%s: %s' % (name, (p.get('summary') or '').strip())
        d = d.rstrip(' .') + '. ' + price_text(p) + '.'
        if p.get('announced'):
            d += ' أعلن عنه %s.' % fd(p['announced'])
        if p.get('on_sale'):
            d += ' نزل السوق %s.' % fd(p['on_sale'])
    return ' '.join(d.split())


def jsonld(p, url, image, desc):
    product = {'@type': 'Product', 'name': p['name'], 'url': url, 'image': [image]}
    if p.get('brand'):
        product['brand'] = {'@type': 'Brand', 'name': p['brand']}
    if desc:
        product['description'] = desc
    if p.get('announced'):
        product['releaseDate'] = p['announced']
    if p.get('price_egp_min'):
        off = {'@type': 'Offer', 'price': str(int(p['price_egp_min'])), 'priceCurrency': 'EGP', 'url': url}
        if p.get('status') == 'متاح للبيع':
            off['availability'] = 'https://schema.org/InStock'
        product['offers'] = off
    elif (p.get('price_usd') or {}).get('amount'):
        product['offers'] = {'@type': 'Offer', 'price': str(int(p['price_usd']['amount'])),
                             'priceCurrency': 'USD', 'url': p['price_usd'].get('source') or url}
    ld = {'@context': 'https://schema.org', '@graph': [product]}
    return '<script type="application/ld+json" id="ld-json">%s</script>' % json.dumps(ld, ensure_ascii=False)


def page(tpl, p):
    slug = p['slug']
    url = '%s/p/%s/' % (SITE, slug)
    title = title_of(p)
    desc = desc_of(p)
    image = og_image(p)
    s = tpl
    for old in (OLD_TITLE, OLD_OG_TITLE, OLD_OG_DESC, OLD_OG_URL, OLD_OG_IMG,
                OLD_TW_TITLE, OLD_TW_DESC, OLD_TW_IMG, OLD_PHONEJS, VIEWPORT):
        if old not in s:
            raise SystemExit('قالب phone.html اتغيّر: مش لاقي ' + old[:60])
    s = s.replace(VIEWPORT, VIEWPORT + '\n<base href="../../">', 1)
    s = s.replace(OLD_TITLE, '<title>%s</title>\n<meta name="description" content="%s">\n<link rel="canonical" href="%s">'
                  % (html.escape(title), html.escape(desc, quote=True), url), 1)
    s = s.replace(OLD_OG_TITLE, '<meta property="og:title" content="%s">' % html.escape(title, quote=True), 1)
    s = s.replace(OLD_OG_DESC, '<meta property="og:description" content="%s">' % html.escape(desc, quote=True), 1)
    s = s.replace(OLD_OG_URL, '<meta property="og:url" content="%s">' % url, 1)
    s = s.replace(OLD_OG_IMG, '<meta property="og:image" content="%s">\n<meta property="og:image:width" content="420">\n<meta property="og:image:height" content="420">' % image, 1)
    s = s.replace(OLD_TW_TITLE, '<meta name="twitter:title" content="%s">' % html.escape(title, quote=True), 1)
    s = s.replace(OLD_TW_DESC, '<meta name="twitter:description" content="%s">' % html.escape(desc, quote=True), 1)
    s = s.replace(OLD_TW_IMG, '<meta name="twitter:image" content="%s">' % image, 1)
    s = s.replace('</head>', jsonld(p, url, image, desc) + '\n</head>', 1)
    s = s.replace(OLD_PHONEJS,
                  '<script>window.PHONE_SLUG=%s;</script>\n' % json.dumps(slug, ensure_ascii=False) + OLD_PHONEJS, 1)
    return s


def main():
    tpl = open(os.path.join(ROOT, 'phone.html'), encoding='utf-8').read()
    files = sorted(glob.glob(os.path.join(ROOT, 'data', 'phones', '*.json')))
    outdir = os.path.join(ROOT, 'p')
    if os.path.isdir(outdir):
        shutil.rmtree(outdir)
    n = 0
    for f in files:
        p = json.load(open(f, encoding='utf-8'))
        slug = p.get('slug')
        if not slug:
            continue
        d = os.path.join(outdir, slug)
        os.makedirs(d, exist_ok=True)
        with open(os.path.join(d, 'index.html'), 'w', encoding='utf-8') as fh:
            fh.write(page(tpl, p))
        n += 1
    print('اتعملت %d صفحة موبايل على /p/<slug>/' % n)


if __name__ == '__main__':
    main()
