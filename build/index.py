#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""يبني data/index.json من ملفات data/phones/*.json.

الفهرس هو اللي الموقع بيقراه في القايمة والفلترة والبحث: نسخة خفيفة من كل موبايل
(الأساسيات + نسخ الرام/التخزين بسعر كل نسخة). المصدر الوحيد للحقيقة هو ملفات
data/phones/*.json، فلو اتغيّر ملف موبايل الفهرا بيتبني منه تاني.

التشغيل:  python3 build/index.py
"""
import json, glob, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
EGP = ('جنية', 'جنيه')


def egp_prices(p):
    return sorted({v['price'] for v in (p.get('variants') or [])
                   if v.get('price') is not None and v.get('currency') in EGP})


def entry(p):
    vs = p.get('variants') or []
    prices = egp_prices(p)
    return {
        'slug': p['slug'], 'name': p['name'], 'brand': p['brand'],
        'announced': p.get('announced') or '', 'on_sale': p.get('on_sale') or '',
        'status': p.get('status'),
        # الموبايلات اللي لسه ما نزلتش: سكشن «قادم» وبيتجاهلها باقي الموقع
        'coming': bool(p.get('coming')),
        'badge': p.get('badge'), 'price_note': p.get('price_note'),
        'price_unknown': bool(p.get('price_unknown')),
        'rumor_updated': p.get('rumor_updated'), 'img': p.get('img'),
        'rumor_line': p.get('rumor_line'),
        'announcement_url': p.get('announcement_url'), 'announcement_source': p.get('announcement_source'),
        'sources': p.get('sources') or [],
        'screen_type': p.get('screen_type'), 'screen_inch': p.get('screen_inch'),
        'chipset_short': p.get('chipset_short'), 'ram_gb': p.get('ram_gb'),
        'storage_gb': p.get('storage_gb'), 'main_cam_mp': p.get('main_cam_mp'),
        'battery_mah': p.get('battery_mah'), 'charge_w': p.get('charge_w'),
        'fiveg': bool(p.get('fiveg')),
        'price_egp_min': prices[0] if prices else None,
        'price_usd': p.get('price_usd'),
        'summary': p.get('summary'),
        'price': prices[0] if prices else None,
        'cur': 'جنية' if prices else None,
        'nvariants': len(vs),
        'variants': [{'ram': v.get('ram'), 'storage': v.get('storage'),
                      'price': v.get('price'), 'currency': v.get('currency')} for v in vs],
    }


def main():
    files = sorted(glob.glob(os.path.join(ROOT, 'data', 'phones', '*.json')))
    phones = [json.load(open(f, encoding='utf-8')) for f in files]
    rows = [entry(p) for p in phones]
    rows.sort(key=lambda r: ((r.get('announced') or ''), r['name']))
    out = os.path.join(ROOT, 'data', 'index.json')
    json.dump(rows, open(out, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print('index: %d موبايل' % len(rows))


if __name__ == '__main__':
    main()
