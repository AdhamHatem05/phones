#!/usr/bin/env python3
"""يولّد صفحات الأقسام: /year/<سنة>/ و /family/<عيلة>/ من data/families.json."""
import json, os, re, shutil
from urllib.parse import quote
from xml.sax.saxutils import escape

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TITLE = "{t} | موبايلك"
SITE = "https://adhamhatem05.github.io/phones"
ICON = SITE + "/icon.svg"

HEAD = ("<script>try{if(localStorage.getItem('phones-theme')==='light')"
        "document.documentElement.setAttribute('data-theme','light')}catch(e){}</script>")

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
<base href="../../">
<link rel="stylesheet" href="style.css"><link rel="icon" href="icon.svg" type="image/svg+xml">
</head><body>
<script>window.SECTION={section};</script>
<header class="top"><div class="wrap">
  <a class="logo" href="index.html">موبايلك</a>
  <nav><a href="index.html">الرئيسية</a><a href="index.html#years">السنوات</a><a href="index.html#fams">الموديلات</a><a href="compare.html">مقارنة</a></nav>
  <form class="sbox" id="sform" role="search"><input id="q" type="search" enterkeyhint="search" placeholder="ابحث داخل القسم…" autocomplete="off" aria-label="بحث"></form>
  <span class="meta" id="topMeta"></span>
  <div class="tswitch" id="themeSwitch" role="group" aria-label="وضع العرض"><button type="button" data-theme-set="light" aria-pressed="false" title="الوضع الفاتح"><svg class="ic-sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.1"/><path d="M12 2.6v2.2M12 19.2v2.2M2.6 12h2.2M19.2 12h2.2M5.4 5.4l1.6 1.6M17 17l1.6 1.6M18.6 5.4L17 7M7 17l-1.6 1.6"/></svg><span>فاتح</span></button><button type="button" data-theme-set="dark" aria-pressed="true" title="الوضع الغامق"><svg class="ic-moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20.4 14.7A8.6 8.6 0 1 1 9.3 3.6a6.9 6.9 0 0 0 11.1 11.1z"/></svg><span>غامق</span></button></div>
</div></header>
<div class="wrap">
  <div class="crumb" id="crumb"></div>
  <div id="page"></div>
  <footer>
    المواصفات والأسعار من صفحات الموبايلات على <a href="https://mobizil.com/" rel="nofollow noopener" target="_blank">موبيزل</a>، منقولة زي ما هي بنفس العملة والرقم.
    التقييمات تقييم تحريري من نفس المواصفات دي، مش تقييمات مستخدمين.
  </footer>
</div>
<script src="core.js"></script><script src="section.js"></script>
<script src="theme.js"></script></body></html>
"""

def write(path, html):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        f.write(html)

def write_sitemap(idx, years, families):
    """sitemap.xml: كل صفحات الموقع المعلنة، من غير admin."""
    urls = [SITE + "/", SITE + "/compare.html"]
    urls += [SITE + "/year/%s/" % y for y in years]
    urls += [SITE + "/family/%s/" % f["slug"] for f in families]
    urls += [SITE + "/phone.html?p=" + quote(p["slug"], safe="") for p in idx]
    out = ['<?xml version="1.0" encoding="UTF-8"?>',
           '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    for u in urls:
        out.append("<url><loc>%s</loc></url>" % escape(u))
    out.append("</urlset>")
    with open(os.path.join(ROOT, "sitemap.xml"), "w", encoding="utf-8") as f:
        f.write("\n".join(out) + "\n")
    return len(urls)

def main():
    idx = json.load(open(os.path.join(ROOT, "data", "index.json"), encoding="utf-8"))
    fam = json.load(open(os.path.join(ROOT, "data", "families.json"), encoding="utf-8"))
    years = sorted({p["announced"][:4] for p in idx}, reverse=True)
    made = []

    # نضّف صفحات الأقسام القديمة
    for d in ("year", "family"):
        p = os.path.join(ROOT, d)
        if os.path.isdir(p):
            shutil.rmtree(p)

    for y in years:
        phones = [p for p in idx if p["announced"][:4] == y]
        prices = [p["price_egp_min"] for p in phones if p.get("price_egp_min")]
        desc = ("كل موبايلات %s في مكان واحد: %d موبايل بصورهم ونسخ التخزين والرام بسعر كل نسخة، "
                "ومواصفات كاملة وتقييم تحريري لكل واحد." % (y, len(phones)))
        if prices:
            desc += " أقل سعر منشور %d جنية." % min(prices)
        html = TPL.format(title=TITLE.format(t="موبايلات " + y + " — أسعار ومواصفات"), desc=desc, head=HEAD,
                          canon=SITE + "/year/%s/" % y, icon=ICON,
                          section='{kind:"year",value:"%s"}' % y)
        write(os.path.join(ROOT, "year", y, "index.html"), html)
        made.append("year/%s/" % y)

    for f in fam["families"]:
        phones = [p for p in idx if p.get("fam") == f["slug"]]
        desc = ("عيلة %s من %s: %d موبايل (%s) بأسعارهم ومواصفاتهم وتقييم كل واحد."
                % (f["name"], f["brand"], len(phones), " / ".join(f["years"])))
        html = TPL.format(title=TITLE.format(t=f["name"] + " — " + f["brand"] + " — أسعار ومواصفات"), desc=desc, head=HEAD,
                          canon=SITE + "/family/%s/" % f["slug"], icon=ICON,
                          section='{kind:"family",value:"%s"}' % f["slug"])
        write(os.path.join(ROOT, "family", f["slug"], "index.html"), html)
        made.append("family/%s/" % f["slug"])

    n = write_sitemap(idx, years, fam["families"])
    print("اتعملت %d صفحة: %d سنة + %d عيلة" % (len(made), len(years), len(fam["families"])))
    print("اتكتب sitemap.xml بـ %d رابط" % n)

if __name__ == "__main__":
    main()
