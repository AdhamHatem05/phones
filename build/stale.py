#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""يبني data/stale.json: تاريخ آخر تحديث لسعر كل موبايل بسعر مصري.

لوحة الإدارة بتقرا الملف ده وتعرض كل موبايل عدّى على سعره أكتر من 90 يوم،
عشان يتعرف يراجعه. الملف بيتولد من data/phones/*.json، فمفيش تاريخ مكتوب بإيد.

التشغيل:  python3 build/stale.py
"""
import json, glob, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
EGP = ('جنية', 'جنيه')


def main():
    rows = []
    for f in sorted(glob.glob(os.path.join(ROOT, 'data', 'phones', '*.json'))):
        p = json.load(open(f, encoding='utf-8'))
        if p.get('coming'):
            continue
        prices = [v['price'] for v in (p.get('variants') or [])
                  if v.get('price') is not None and v.get('currency') in EGP]
        if not prices:
            continue          # الموبايلات بسعر دولار مش في اللستة: مفيش سعر مصري يتحدّث
        rows.append({
            'slug': p['slug'],
            'name': p['name'],
            'brand': p.get('brand') or '',
            'price': min(prices),
            'price_updated': p.get('price_updated') or '',
            'read_date': p.get('read_date') or '',
        })
    rows.sort(key=lambda r: r['name'])
    out = {
        'generated': max([r['read_date'] for r in rows] or ['']),
        'count': len(rows),
        'rows': rows,
    }
    json.dump(out, open(os.path.join(ROOT, 'data', 'stale.json'), 'w', encoding='utf-8'),
              ensure_ascii=False, indent=None, separators=(',', ':'))
    with_date = sum(1 for r in rows if r['price_updated'])
    print('stale: %d موبايل بسعر، %d منهم بتاريخ سعر' % (len(rows), with_date))


if __name__ == '__main__':
    main()
