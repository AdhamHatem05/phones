#!/usr/bin/env python3
"""يولّد صفحات الأقسام: /year/<سنة>/ و /family/<عيلة>/ من data/families.json."""
import json, os, re, shutil
from urllib.parse import quote
from xml.sax.saxutils import escape

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TITLE = "{t} | موبايلك"
SITE = "https://adhamhatem05.github.io/phones"
ICON = SITE + "/og.png"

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
<link rel="icon" type="image/png" sizes="32x32" href="favicon-32.png">
<link rel="icon" type="image/png" sizes="16x16" href="favicon-16.png">
<link rel="apple-touch-icon" sizes="180x180" href="apple-touch-icon-180.png">
</head><body>
<script>window.SECTION={section};</script>
<header class="top"><div class="wrap">
  <a class="logo" href="index.html" aria-label="موبايلك"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 490.54 101.40" style="display:block;height:var(--logo-h,24px);width:auto" aria-hidden="true" focusable="false"><rect x="411.50" y="-1.52" width="79.04" height="79.04" rx="18.18" fill="var(--red,#e8402f)"/><g transform="translate(411.50,-1.52) scale(79.04)"><path d="M0.4150,0.1400H0.5850A0.1250,0.1250 0 0 1 0.7100,0.2650V0.7350A0.1250,0.1250 0 0 1 0.5850,0.8600H0.4150A0.1250,0.1250 0 0 1 0.2900,0.7350V0.2650A0.1250,0.1250 0 0 1 0.4150,0.1400Z" fill="#ffffff"/><path d="M0.4140,0.6150H0.5860A0.0340,0.0340 0 0 1 0.6200,0.6490V0.6490A0.0340,0.0340 0 0 1 0.5860,0.6830H0.4140A0.0340,0.0340 0 0 1 0.3800,0.6490V0.6490A0.0340,0.0340 0 0 1 0.4140,0.6150Z" fill="var(--red,#e8402f)"/></g><g transform="translate(-6.50,76.00)"><path d="M27.20 0.00Q17.90 0.00 12.20 -5.80Q6.50 -11.60 6.50 -21.60Q6.50 -24.30 7.00 -27.45Q7.50 -30.60 8.35 -33.45Q9.20 -36.30 10.20 -38.10H27.20Q25.70 -32.00 25.70 -24.80Q25.70 -20.50 28.25 -17.65Q30.80 -14.80 34.70 -14.80H65.00V-76.00H84.10V-14.80H96.90Q97.40 -14.80 97.40 -14.40V-0.50Q97.40 0.00 96.90 0.00ZM34.80 -36.40 41.10 -37.40Q38.90 -38.30 37.45 -40.15Q36.00 -42.00 36.00 -44.50Q36.00 -48.70 39.05 -51.40Q42.10 -54.10 47.50 -54.10Q50.30 -54.10 52.60 -53.40Q54.90 -52.70 56.80 -51.70L54.40 -46.20Q51.30 -47.60 48.80 -47.60Q46.60 -47.60 45.40 -46.15Q44.20 -44.70 44.20 -43.00Q44.20 -40.20 47.20 -38.60L49.10 -38.90Q52.30 -39.40 53.75 -39.60Q55.20 -39.80 57.10 -39.90V-33.00Q54.50 -32.80 52.45 -32.60Q50.40 -32.40 46.40 -31.90Q45.30 -31.80 42.45 -31.40Q39.60 -31.00 34.80 -30.30ZM95.30 0.00Q94.80 0.00 94.80 -0.50V-14.40Q94.80 -14.80 95.30 -14.80H107.30V-76.00H126.20V-14.80H139.20Q139.70 -14.80 139.70 -14.40V-0.50Q139.70 0.00 139.20 0.00ZM137.60 0.00Q137.10 0.00 137.10 -0.50V-14.40Q137.10 -14.80 137.60 -14.80H154.00V-50.20H172.90V0.00ZM146.90 25.30Q143.30 25.30 141.40 23.00Q139.50 20.70 139.50 17.30Q139.50 13.80 141.40 11.55Q143.30 9.30 146.90 9.30Q150.40 9.30 152.30 11.45Q154.20 13.60 154.20 17.30Q154.20 21.00 152.20 23.15Q150.20 25.30 146.90 25.30ZM166.70 25.30Q163.30 25.30 161.30 23.10Q159.30 20.90 159.30 17.30Q159.30 13.60 161.30 11.45Q163.30 9.30 166.70 9.30Q170.10 9.30 172.05 11.40Q174.00 13.50 174.00 17.30Q174.00 21.00 171.95 23.15Q169.90 25.30 166.70 25.30ZM220.80 -14.80Q221.30 -14.80 221.30 -14.40V-0.50Q221.30 0.00 220.80 0.00H189.90V-76.00H208.80V-14.80ZM219.20 0.00Q218.70 0.00 218.70 -0.50V-14.40Q218.70 -14.80 219.20 -14.80H231.20V-50.20H250.10V0.00ZM239.50 25.40Q236.10 25.40 234.10 23.20Q232.10 21.00 232.10 17.30Q232.10 13.70 233.95 11.45Q235.80 9.20 239.50 9.20Q243.00 9.20 244.90 11.30Q246.80 13.40 246.80 17.30Q246.80 21.10 244.80 23.25Q242.80 25.40 239.50 25.40ZM286.90 25.20Q280.80 25.20 274.90 23.60Q269.00 22.00 264.50 19.40L271.30 6.20Q275.40 8.70 279.35 9.55Q283.30 10.40 286.30 10.40Q292.80 10.40 295.85 7.80Q298.90 5.20 298.90 2.10V0.00H293.90Q284.60 0.00 278.10 -3.00Q271.60 -6.00 268.25 -11.35Q264.90 -16.70 264.90 -23.60Q264.90 -31.40 269.05 -37.40Q273.20 -43.40 281.30 -46.80Q289.40 -50.20 301.00 -50.20H317.60V-14.80H332.00Q332.50 -14.80 332.50 -14.40V-0.50Q332.50 0.00 332.00 0.00H317.60V2.10Q317.60 8.50 314.05 13.75Q310.50 19.00 303.65 22.10Q296.80 25.20 286.90 25.20ZM298.70 -14.80V-35.40H296.00Q290.70 -35.40 287.30 -32.50Q283.90 -29.60 283.90 -24.30Q283.90 -20.30 286.75 -17.55Q289.60 -14.80 294.50 -14.80ZM330.40 0.00Q329.90 0.00 329.90 -0.50V-14.40Q329.90 -14.80 330.40 -14.80H342.40Q341.00 -17.10 339.85 -20.25Q338.70 -23.40 338.70 -27.40Q338.70 -31.50 339.85 -36.40Q341.00 -41.30 344.10 -45.60Q349.30 -48.50 354.50 -50.10Q359.70 -51.70 365.00 -51.70Q372.80 -51.70 378.90 -48.70Q385.10 -45.70 388.55 -39.95Q392.00 -34.20 392.00 -27.10Q392.00 -23.10 390.90 -19.35Q389.80 -15.60 387.30 -11.80Q383.90 -6.60 376.90 -3.30Q369.90 0.00 360.70 0.00ZM357.40 -25.80Q357.40 -22.80 358.05 -19.95Q358.70 -17.10 359.70 -14.80H362.70Q366.60 -14.80 369.80 -17.55Q373.00 -20.30 373.00 -26.10Q373.00 -30.80 370.55 -33.40Q368.10 -36.00 364.70 -36.00Q363.20 -36.00 361.65 -35.55Q360.10 -35.10 358.70 -34.00Q358.00 -32.00 357.70 -29.75Q357.40 -27.50 357.40 -25.80Z" fill="currentColor"/></g></svg></a>
  <nav><a href="index.html">الرئيسية</a><a href="index.html#years">السنوات</a><a href="index.html#fams">الموديلات</a><a href="cheapest/">أرخص</a><a href="coming.html">قادم</a><a href="compare.html">مقارنة</a><a href="poll.html">استفتاء</a><a href="about.html">عن الموقع</a></nav>
  <form class="sbox" id="sform" role="search"><input id="q" type="search" enterkeyhint="search" placeholder="ابحث داخل القسم…" autocomplete="off" aria-label="بحث"></form>
  <span class="meta" id="topMeta"></span>
  <div class="tswitch" id="themeSwitch" role="group" aria-label="وضع العرض"><button type="button" data-theme-set="light" aria-pressed="false" title="الوضع الفاتح"><svg class="ic-sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.1"/><path d="M12 2.6v2.2M12 19.2v2.2M2.6 12h2.2M19.2 12h2.2M5.4 5.4l1.6 1.6M17 17l1.6 1.6M18.6 5.4L17 7M7 17l-1.6 1.6"/></svg><span>فاتح</span></button><button type="button" data-theme-set="dark" aria-pressed="true" title="الوضع الغامق"><svg class="ic-moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20.4 14.7A8.6 8.6 0 1 1 9.3 3.6a6.9 6.9 0 0 0 11.1 11.1z"/></svg><span>غامق</span></button></div>
</div></header>
<div class="wrap">
  <div class="crumb" id="crumb"></div>
  <div id="page"></div>
  <footer>
    المواصفات والأسعار من صفحات الموبايلات على <a href="https://mobizil.com/" rel="nofollow noopener" target="_blank">موبيزل</a>، منقولة زي ما هي بنفس العملة والرقم.
    التقييمات تقييم تحريري من نفس المواصفات دي، مش تقييمات مستخدمين. · <a href="about.html">من نحن</a>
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
    urls = [SITE + "/", SITE + "/poll.html", SITE + "/compare.html", SITE + "/coming.html", SITE + "/about.html"]
    urls += [SITE + "/year/%s/" % y for y in years]
    urls += [SITE + "/family/%s/" % f["slug"] for f in families]
    # صفحات «أرخص X» بتتولد في build/cheapest.py وقايمتها في data/cheapest.json
    try:
        ch = json.load(open(os.path.join(ROOT, "data", "cheapest.json"), encoding="utf-8"))
        urls.append(SITE + "/cheapest/")
        urls += [SITE + "/cheapest/%s/" % q["slug"] for q in ch.get("pages", [])]
    except Exception:
        pass
    urls += [SITE + "/p/" + quote(p["slug"], safe="") + "/" for p in idx if not p.get("coming")]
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
    # «قادم» مش في صفحات السنين ولا في الـ sitemap بتاع الأسعار
    live = [p for p in idx if not p.get("coming")]
    years = sorted({p["announced"][:4] for p in live if p["announced"]}, reverse=True)
    made = []

    # نضّف صفحات الأقسام القديمة
    for d in ("year", "family"):
        p = os.path.join(ROOT, d)
        if os.path.isdir(p):
            shutil.rmtree(p)

    for y in years:
        phones = [p for p in live if p["announced"][:4] == y]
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
