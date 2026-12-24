#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""يبني data/meta.json (إحصائيات الموقع) من ملفات data/phones/*.json.

بيتستخدم في شريط الأرقام وفي سطر "آخر قراءة للأسعار" وفي عنوان صفحة كل موبايل.
التشغيل:  python3 build/meta.py
"""
import json, glob, os, collections

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def main():
    files = sorted(glob.glob(os.path.join(ROOT, 'data', 'phones', '*.json')))
    phones = [json.load(open(f, encoding='utf-8')) for f in files]
    coming = [p for p in phones if p.get('coming')]
    phones = [p for p in phones if not p.get('coming')]

    brands = collections.Counter(p.get('brand') for p in phones)
    months = collections.Counter((p.get('announced') or '')[:7] for p in phones)
    read = sorted(p.get('read_date') for p in phones if p.get('read_date'))
    dates = sorted(p.get('announced') for p in phones if p.get('announced'))
    priced = [p for p in phones if p.get('price_egp_min') is not None]

    out = {
        'count': len(phones),
        'read_date': read[-1] if read else None,
        'first': dates[0] if dates else None,
        'last': dates[-1] if dates else None,
        'with_egp': len(priced),
        'coming': len(coming),
        'without_egp': len(phones) - len(priced),
        'brands': [{'name': k, 'n': v} for k, v in
                   sorted(brands.items(), key=lambda kv: (-kv[1], kv[0]))],
        'months': [{'m': k, 'n': v} for k, v in
                   sorted(months.items(), key=lambda kv: (-kv[1], kv[0]))],
    }
    json.dump(out, open(os.path.join(ROOT, 'data', 'meta.json'), 'w', encoding='utf-8'),
              ensure_ascii=False, indent=None, separators=(', ', ': '))
    print('meta: %d موبايل، %d بسعر، %d ماركة' % (out['count'], out['with_egp'], len(out['brands'])))


if __name__ == '__main__':
    main()
