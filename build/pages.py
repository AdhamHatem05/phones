#!/usr/bin/env python3
"""يولّد صفحات الأقسام: /year/<سنة>/ و /family/<عيلة>/ من data/families.json."""
import json, os, re, shutil

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TITLE = "{t} | دليل الموبايلات"

TPL = """<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{title}</title>
<meta name="description" content="{desc}">
<base href="../../">
<link rel="stylesheet" href="style.css"><link rel="icon" href="icon.svg" type="image/svg+xml">
</head><body>
<script>window.SECTION={section};</script>
<header class="top"><div class="wrap">
  <a class="logo" href="index.html">دليل الموبايلات</a>
  <nav><a href="index.html">الرئيسية</a><a href="index.html#years">السنوات</a><a href="index.html#fams">الموديلات</a><a href="compare.html">مقارنة</a></nav>
  <form class="sbox" id="sform" role="search"><input id="q" type="search" enterkeyhint="search" placeholder="ابحث داخل القسم…" autocomplete="off" aria-label="بحث"></form>
  <span class="meta" id="topMeta"></span>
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
</body></html>
"""

def write(path, html):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        f.write(html)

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
        html = TPL.format(title=TITLE.format(t="موبايلات " + y + " — أسعار ومواصفات"), desc=desc,
                          section='{kind:"year",value:"%s"}' % y)
        write(os.path.join(ROOT, "year", y, "index.html"), html)
        made.append("year/%s/" % y)

    for f in fam["families"]:
        phones = [p for p in idx if p.get("fam") == f["slug"]]
        desc = ("عيلة %s من %s: %d موبايل (%s) بأسعارهم ومواصفاتهم وتقييم كل واحد."
                % (f["name"], f["brand"], len(phones), " / ".join(f["years"])))
        html = TPL.format(title=TITLE.format(t=f["name"] + " — " + f["brand"] + " — أسعار ومواصفات"), desc=desc,
                          section='{kind:"family",value:"%s"}' % f["slug"])
        write(os.path.join(ROOT, "family", f["slug"], "index.html"), html)
        made.append("family/%s/" % f["slug"])

    print("اتعملت %d صفحة: %d سنة + %d عيلة" % (len(made), len(years), len(fam["families"])))

if __name__ == "__main__":
    main()
