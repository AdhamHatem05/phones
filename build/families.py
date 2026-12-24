#!/usr/bin/env python3
"""يبني عائلات الموديلات من أسماء الموبايلات نفسها.

القاعدة (مبنية على شكل الاسم عند المصدر):
  - نشيل اسم الماركة من أول الاسم (Apple / Oppo / Samsung / Xiaomi ...).
  - نمشي على الكلمات لحد أول كلمة فيها رقم. الكلمات اللي قبلها هي خط الموديل.
  - الكلمة اللي فيها الرقم: الحروف اللي قبل الرقم هي حرف السلسلة (S25 -> S، A07s -> A،
    X5c -> X)، والحروف اللي بعد الرقم (16e، 15T، C100x) بتتشال لأنها نسخة مش سلسلة.
  - لو اللي بعد الرقم كلمة حرف واحد كبير (Reno 13 F) بتتحسب مع الخط (Reno F).
  - Fold / Flip بيشيلوا من آخر الخط (Galaxy Z Fold -> Galaxy Z).
  - مفيش رقم خالص في الاسم: أول كلمة بس هي الخط (iPhone Duo -> iPhone، Note Edge -> Note).
  - العيلة لازم يكون فيها موبايلين على الأقل، غير كده متتحسبش عيلة.
"""
import json, os, re, collections

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BRAND_WORDS = ["Apple", "Oppo", "Infinix", "Google", "Realme", "Samsung", "Xiaomi",
               "Vivo", "Nothing", "HONOR", "Honor", "Huawei"]
SELF_NAMING = {"Galaxy", "Redmi", "Reno", "Pixel", "Poco", "Find", "iPhone",
               "Xiaomi", "Realme", "Nothing"}
FOLD = {"Fold", "Flip"}
MIN_SIZE = 2

def line_of(name):
    toks = name.split()
    if toks and toks[0] in BRAND_WORDS:
        toks = toks[1:]
    out = []
    hit = False
    for i, tok in enumerate(toks):
        if re.search(r"\d", tok):
            hit = True
            pre = re.match(r"[A-Za-z]*", tok).group(0)
            if pre:
                out.append(pre)
            if i + 1 < len(toks) and re.fullmatch(r"[A-Z]", toks[i + 1]):
                out.append(toks[i + 1])
            break
        out.append(tok)
    if not hit:
        out = out[:1]
    while out and out[-1] in FOLD:
        out = out[:-1]
    return " ".join(out).strip()

def latin_brand(name):
    toks = name.split()
    tok = toks[0] if toks else ""
    return tok if re.fullmatch(r"[A-Za-z][A-Za-z-]+", tok) else ""

def slugify(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-") or "line"

def main():
    idx = json.load(open(os.path.join(ROOT, "data", "index.json"), encoding="utf-8"))
    # موبايلات «قادم» مش داخلة العائلات ولا صفحات الأقسام، بس بتفضل في الفهرس
    full = idx
    idx = [p for p in idx if not p.get("coming")]
    for p in idx:
        p.pop("fam", None)
    groups = collections.OrderedDict()
    for p in idx:
        groups.setdefault((p["brand"], line_of(p["name"])), []).append(p)

    fams, seen = [], set()
    for (brand, line), phones in groups.items():
        if len(phones) < MIN_SIZE:
            continue
        latin = latin_brand(phones[0]["name"]) or brand
        first = line.split()[0] if line else ""
        if not line:
            name = latin
            slug_src = latin
        elif first in SELF_NAMING:
            name = line
            slug_src = line
        else:
            name = (latin + " " + line).strip() if first == "Phone" else (brand + " " + line).strip()
            slug_src = (latin + " " + line).strip()
        slug, n = slugify(slug_src), 2
        base = slug
        while slug in seen:
            slug = "%s-%d" % (base, n); n += 1
        seen.add(slug)
        prices = [p["price_egp_min"] for p in phones if p.get("price_egp_min")]
        fams.append({
            "slug": slug, "name": name, "line": line, "brand": brand,
            "count": len(phones), "years": sorted({p["announced"][:4] for p in phones}),
            "min_price": min(prices) if prices else None,
            "max_price": max(prices) if prices else None,
            "fiveg": sum(1 for p in phones if p.get("fiveg")),
            "slugs": [p["slug"] for p in phones],
        })
    fams.sort(key=lambda f: (-f["count"], f["name"]))

    by_slug = {s: f["slug"] for f in fams for s in f["slugs"]}
    for p in full:
        p["fam"] = by_slug.get(p["slug"])
    singles = sorted(p["name"] for p in idx if not p["fam"])

    meta = json.load(open(os.path.join(ROOT, "data", "meta.json"), encoding="utf-8"))
    out = {"generated": meta["read_date"], "count": len(fams), "min_size": MIN_SIZE,
           "families": fams, "not_in_family": len(singles)}
    json.dump(out, open(os.path.join(ROOT, "data", "families.json"), "w", encoding="utf-8"),
              ensure_ascii=False, separators=(",", ":"))
    json.dump(full, open(os.path.join(ROOT, "data", "index.json"), "w", encoding="utf-8"),
              ensure_ascii=False, separators=(",", ":"))
    print("%d عيلة، %d موبايل فيهم، %d بره العائلات" % (len(fams), sum(f["count"] for f in fams), len(singles)))
    for f in fams:
        print("%3d  %-16s %-9s %-10s %s" % (f["count"], f["name"], f["brand"], "/".join(f["years"]),
                                           f["min_price"]))
    if singles:
        print("\nبره العائلات (%d):" % len(singles))
        print(" · ".join(singles))

if __name__ == "__main__":
    main()
