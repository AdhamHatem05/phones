#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
يبني data/reviews.json: تقييم تحريري لكل موبايل من المواصفات اللي في data/phones/*.json،
والكتالوج بيقراه من data/reviews.json عشان يعرض التقييم على كل بلاطة.

مفيش أي رقم أو مواصفة بتتألف هنا: كل جملة في المميزات والعيوب مبنية على خانة
موجودة فعلاً في بيانات الموبايل (المعالج، الرام، التخزين، الكاميرا، البطارية،
الشحن، الشاشة، 5G، السعر).

التقييم من 10 = نصه جودة المواصفات نفسها، ونصه قيمتها مقابل فئة سعر الموبايل:
موبايل قوي وسعره عالي في فئته ينزل، وموبايل متوسط بسعر أقل من فئته يطلع.
الموبايلات اللي ملهاش سعر مصري منشور بتتقيّم على مواصفاتها لوحدها وده مكتوب
في صفحتها.

التشغيل:  python3 build/reviews.py
"""
import json, glob, math, os, re, hashlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# ---------------------------------------------------------------- المعالجات
# درجة المعالج من 1 (أضعف) لـ 6 (أقوى)، من اسم الشيبسِت نفسه.
CHIP = {
    'Apple A20 Pro': 5.8, 'Apple A19 Pro': 5.5, 'Apple A19': 5.4, 'Apple A18': 5.0,
    'Snapdragon 8 Elite Gen 5': 5.7, 'Snapdragon 8 Elite': 5.5,
    'Snapdragon 8 Gen 5': 5.4, 'Snapdragon 8 Gen 3': 5.0,
    'Snapdragon 7 Gen 4': 4.2, 'Snapdragon 7s Gen 4': 4.0,
    'Snapdragon 7 Gen 3': 3.9, 'Snapdragon 7s Gen 3': 3.8,
    'Snapdragon 6 Gen 5': 3.2, 'Snapdragon 6 Gen 4': 3.1, 'Snapdragon 6 Gen 3': 3.0,
    'Snapdragon 6s Gen 4': 2.9, 'Snapdragon 6 Gen 1': 2.8, 'Snapdragon 6s Gen 3': 2.7,
    'Snapdragon 6s Gen1': 2.5, 'Snapdragon 6s 4G Gen 2': 2.3, 'Snapdragon 6s 4G Gen1': 2.2,
    'Snapdragon 685': 2.0, 'Snapdragon 4 Gen 5': 2.2, 'Snapdragon 4 Gen 4': 2.1,
    'Snapdragon 4 Gen 2': 1.9,
    'Dimensity 9500': 5.5, 'Dimensity 9400': 5.2, 'Dimensity 9400e': 5.0,
    'Dimensity 8550 Super': 4.2, 'Dimensity 8500 Ultra': 4.1, 'Dimensity 8450': 4.0,
    'Dimensity 8400 Ultra': 3.9, 'Dimensity 8400 Ultimate': 3.9,
    'Dimensity 8350 Ultimate': 3.7, 'Dimensity 8350': 3.7,
    'Dimensity 7400 Ultra': 3.2, 'Dimensity 7400 Turbo': 3.2,
    'Dimensity 7360 Turbo': 3.1, 'Dimensity 7300 Ultra': 3.0,
    'Dimensity 7300 Max': 2.9, 'Dimensity 7300 Energy': 2.9, 'Dimensity 7300 Ultimate': 2.9,
    'Dimensity 7300': 2.8, 'Dimensity 7100 Elite': 2.9, 'Dimensity 7100': 2.8,
    'Dimensity 7060': 2.7, 'Dimensity 7025 Ultra': 2.6,
    'Dimensity 6400 Max': 2.3, 'Dimensity 6400 Turbo': 2.3,
    'Dimensity 6360 Max': 2.2, 'Dimensity 6300': 2.1,
    'Exynos 2600': 5.0, 'Exynos 2500': 4.8, 'Exynos 2400': 4.6,
    'Exynos 1680': 3.8, 'Exynos 1580': 3.6, 'Exynos 1480': 3.4,
    'Exynos 1380': 3.2, 'Exynos 1330': 2.2,
    'Kirin 9010S': 3.6, 'Kirin 8020': 3.2, 'Kirin 8000': 3.0, 'Kirin 710': 1.8,
    'Tensor G5': 4.4, 'Tensor G4': 4.0,
    'Helio G200': 2.9, 'Helio G100 Ultra': 2.7, 'Helio G100 Ultimate': 2.7,
    'Helio G100': 2.6, 'Helio G99 Ultra': 2.6, 'Helio G99': 2.5,
    'Helio G92 Max': 2.3, 'Helio G91 Ultra': 2.2,
    'Helio G81 Ultimate': 2.2, 'Helio G81 Ultra': 2.1, 'Helio G81': 2.0,
    'Unisoc T7300': 2.0, 'Unisoc T7250': 1.7, 'Unisoc T7225': 1.6,
    'Unisoc T615': 1.3, 'Unisoc Tiger T612': 1.2, 'Unisoc T603': 1.1,
}


# ------------------------------------------------------------------ أدوات
def sec(p, name):
    for s in p.get('sections', []):
        if s.get('name') == name:
            return {f.get('label'): f.get('value', '') for f in s.get('fields', [])}
    return {}


def num(v):
    if v is None or v == '':
        return None
    if isinstance(v, (int, float)):
        return float(v)
    m = re.search(r'(\d+(?:\.\d+)?)', str(v).replace(',', ''))
    return float(m.group(1)) if m else None


def fmt(n):
    return str(int(round(n)))


def dec(n):
    v = round(float(n), 1)
    return str(int(v)) if v == int(v) else ('%.1f' % v)


def chip_name(p):
    """اسم المعالج من الحقل المختصر، ولو فاضي من جدول المواصفات."""
    n = (p.get('chipset_short') or '').replace('بتكنولوجيا', '').strip()
    if n:
        return n
    v = sec(p, 'الأداء والذاكرة').get('المعالج', '')
    v = re.sub(r'^(ثماني|سداسي|رباعي|ثنائي)\s+النواة\s*', '', v)
    v = re.sub(r'\s*بتكنولوجيا.*$', '', v).strip()
    return v


def chip_score(name):
    if not name:
        return None
    if name in CHIP:
        return CHIP[name]
    if 'Snapdragon 8' in name or name.startswith('Apple A2') or name.startswith('Apple A1'):
        return 5.0
    if 'Snapdragon 7' in name or 'Dimensity 8' in name:
        return 3.8
    if 'Snapdragon 6' in name or 'Dimensity 7' in name or 'Helio G9' in name:
        return 2.8
    if 'Snapdragon 4' in name or 'Helio G8' in name or 'Unisoc T7' in name:
        return 2.0
    return 1.6


def hz_of(p):
    t = json.dumps(sec(p, 'الشاشة'), ensure_ascii=False)
    hs = [int(x) for x in re.findall(r'(\d{2,3})\s*Hz', t)]
    hs = [h for h in hs if h >= 60]
    return max(hs) if hs else None


def is_amoled(p):
    t = (p.get('screen_type') or '').upper()
    return ('AMOLED' in t) or ('OLED' in t)


def has_ois(p):
    return 'مثبت' in json.dumps(sec(p, 'الكاميرا'), ensure_ascii=False)


def has_tele(p):
    t = json.dumps(sec(p, 'الكاميرا'), ensure_ascii=False)
    return ('زوم' in t and 'بصري' in t) or 'telephoto' in t.lower()


def sd_slot(p):
    v = sec(p, 'الأداء والذاكرة').get('كارت الميموري', '')
    if 'لا يدعم' in v:
        return False
    if 'يدعم' in v:
        return True
    return None


def jack(p):
    v = sec(p, 'الصوت').get('مدخل سماعات', '')
    if 'لا يدعم' in v:
        return False
    if 'يدعم' in v:
        return True
    return None


def stereo(p):
    v = sec(p, 'الصوت').get('السماعات', '')
    return ('ستيريو' in v) or ('Stereo' in v) or ('سماعتين' in v)


def weight_g(p):
    return num(p.get('weight'))


# ------------------------------------------------------------- قوة المواصفات
def strength(p):
    """درجة بتمثل جودة المواصفات نفسها، مش سعرها."""
    s = 0.0
    c = chip_score(chip_name(p))
    if c is not None:
        s += (c - 1) * 9.0
    ram = num(p.get('ram_gb')) or 0
    s += min(ram, 16) / 16 * 12
    sto = num(p.get('storage_gb')) or 0
    s += min(sto, 512) / 512 * 8
    cam = num(p.get('main_cam_mp')) or 0
    s += 10 if cam >= 50 else 7 if cam >= 32 else 4 if cam >= 13 else 2
    if has_ois(p):
        s += 3
    if has_tele(p):
        s += 2
    selfie = num(p.get('selfie_mp')) or 0
    s += 5 if selfie >= 32 else 4 if selfie >= 16 else 2.5 if selfie >= 10 else 1
    bat = num(p.get('battery_mah')) or 0
    s += (10 if bat >= 6000 else 9 if bat >= 5500 else 7.5 if bat >= 5000
          else 6 if bat >= 4500 else 4 if bat >= 4000 else 2.5)
    w = num(p.get('charge_w')) or 0
    s += (8 if w >= 100 else 7 if w >= 67 else 5.5 if w >= 45
          else 4 if w >= 33 else 3 if w >= 25 else 2 if w >= 18 else 1)
    hz = hz_of(p)
    if is_amoled(p):
        s += 12 if (hz or 0) >= 120 else 10 if (hz or 0) >= 90 else 7.5
    else:
        s += 6 if (hz or 0) >= 120 else 5 if (hz or 0) >= 90 else 3.5
    if p.get('fiveg'):
        s += 4
    wg = weight_g(p)
    if wg:
        s += -3 if wg >= 230 else -2 if wg >= 210 else 1 if wg <= 180 else 0
    return s


# ----------------------------------------------------------------- الفئات
BRACKETS = [
    (10000, 'أقل من 10 آلاف جنيه'),
    (20000, '10 – 20 ألف جنيه'),
    (35000, '20 – 35 ألف جنيه'),
    (60000, '35 – 60 ألف جنيه'),
    (100000, '60 – 100 ألف جنيه'),
    (10 ** 9, 'أكتر من 100 ألف جنيه'),
]


def bracket(price):
    for lim, name in BRACKETS:
        if price < lim:
            return name
    return BRACKETS[-1][1]


def pick(seq, key):
    """اختيار ثابت حسب الموبايل، عشان الصياغة تتغيّر من موبايل لموبايل."""
    h = int(hashlib.md5(key.encode('utf-8')).hexdigest(), 16)
    return seq[h % len(seq)]


def item(w, text, short):
    return {'w': w, 'text': text, 'short': short}


# ------------------------------------------------------------------- النصوص
def pros_and_cons(p, z, price, hz, amoled, ois, sd, jk):
    pros, cons = [], []
    c = chip_score(chip_name(p))
    chip = chip_name(p)
    ram = num(p.get('ram_gb'))
    sto = num(p.get('storage_gb'))
    cam = num(p.get('main_cam_mp'))
    selfie = num(p.get('selfie_mp'))
    bat = num(p.get('battery_mah'))
    chg = num(p.get('charge_w'))
    inch = num(p.get('screen_inch'))
    stype = p.get('screen_type') or ''
    wg = weight_g(p)

    # ---- مميزات
    if c is not None and c >= 4.6:
        pros.append(item(100,
                         pick(['%s من أقوى المعالجات اللي في السوق',
                               'معالج %s من فئة الفلاجشيب'], p['slug'] + 'p1').replace('%s', chip),
                         'أداء %s' % chip))
    elif c is not None and c >= 3.4:
        pros.append(item(70,
                         pick(['%s أداؤه عالي ويشيل الألعاب والتطبيقات التقيلة',
                               '%s من الفئة العالية، مش هيتعب في الألعاب'], p['slug'] + 'p2').replace('%s', chip),
                         'أداء %s' % chip))
    if bat:
        if bat >= 6000:
            pros.append(item(95,
                             pick(['بطارية %s مللي أمبير، من أكبر البطاريات في فئته',
                                   'بطارية %s مللي أمبير تكفي يومين استخدام عادي'], p['slug'] + 'p3').replace('%s', fmt(bat)),
                             'بطارية %s مللي أمبير' % fmt(bat)))
        elif bat >= 5500:
            pros.append(item(72, 'بطارية %s مللي أمبير' % fmt(bat), 'بطارية %s مللي أمبير' % fmt(bat)))
        elif bat >= 5000:
            pros.append(item(55, 'بطارية %s مللي أمبير، كافية ليوم شغل عادي' % fmt(bat),
                             'بطارية %s مللي أمبير' % fmt(bat)))
    if ram:
        if ram >= 12:
            pros.append(item(80,
                             pick(['رام %s جيجا، تفتح كام تطبيق من غير ما يقفلهم',
                                   '%s جيجا رام، مريحة لو بتشتغل على كذا حاجة في نفس الوقت'], p['slug'] + 'p4').replace('%s', fmt(ram)),
                             'رام %s جيجا' % fmt(ram)))
        elif ram >= 8:
            pros.append(item(42, 'رام 8 جيجا، مريحة للاستخدام اليومي', 'رام 8 جيجا'))
    if sto:
        if sto >= 512:
            pros.append(item(78, 'تخزين %s جيجا في النسخة الأساسية' % fmt(sto), 'تخزين %s جيجا' % fmt(sto)))
        elif sto >= 256:
            pros.append(item(62,
                             pick(['أقل نسخة بتجيلك بـ%s جيجا تخزين',
                                   'النسخة الأساسية %s جيجا، مساحة مريحة'], p['slug'] + 'p5').replace('%s', fmt(sto)),
                             'تخزين %s جيجا' % fmt(sto)))
    if chg:
        if chg >= 100:
            pros.append(item(82, 'شحن سريع %s واط' % fmt(chg), 'شحن %s واط' % fmt(chg)))
        elif chg >= 67:
            pros.append(item(66, 'شحن %s واط، أسرع من أغلب اللي في فئته' % fmt(chg), 'شحن %s واط' % fmt(chg)))
        elif chg >= 45:
            pros.append(item(46, 'شحن %s واط' % fmt(chg), 'شحن %s واط' % fmt(chg)))
    if cam:
        if cam >= 100:
            pros.append(item(80, 'كاميرا %s ميجا' % fmt(cam), 'كاميرا %s ميجا' % fmt(cam)))
        elif cam >= 50 and ois:
            pros.append(item(76, 'كاميرا %s ميجا بمثبت بصري' % fmt(cam), 'كاميرا %s ميجا بمثبت بصري' % fmt(cam)))
        elif cam >= 50:
            pros.append(item(52, 'كاميرا أساسية %s ميجا' % fmt(cam), 'كاميرا %s ميجا' % fmt(cam)))
        elif cam >= 32:
            pros.append(item(30, 'كاميرا %s ميجا' % fmt(cam), 'كاميرا %s ميجا' % fmt(cam)))
    if selfie and selfie >= 32:
        pros.append(item(40, 'كاميرا أمامية %s ميجا' % fmt(selfie), 'سيلفي %s ميجا' % fmt(selfie)))
    if inch and amoled and (hz or 0) >= 120:
        pros.append(item(86, 'شاشة %s %s بوصة بـ%sHz' % (stype, dec(inch), fmt(hz)),
                         'شاشة %s %s بوصة بـ%sHz' % (stype, dec(inch), fmt(hz))))
    elif inch and amoled:
        pros.append(item(60, 'شاشة %s %s بوصة' % (stype, dec(inch)),
                         'شاشة %s %s بوصة' % (stype, dec(inch))))
    elif inch and not amoled and (hz or 0) >= 120:
        pros.append(item(38, 'شاشة %sHz في الفئة دي' % fmt(hz), 'شاشة %sHz' % fmt(hz)))
    if p.get('fiveg'):
        pros.append(item(28, 'بيدعم 5G', 'دعم 5G'))
    if price and z is not None and z >= 1.0:
        pros.append(item(90,
                         pick(['سعره %s جنيه، أقل من اللي فئته بتقدمه عادة',
                               '%s جنيه مقابل المواصفات دي سعر كويس'], p['slug'] + 'p6').replace('%s', fmt(price)),
                         'سعره %s جنيه' % fmt(price)))
    if wg and wg <= 180:
        pros.append(item(34, 'وزن %s جرام بس، خفيف في الإيد' % fmt(wg), 'الوزن %s جرام' % fmt(wg)))
    if sd:
        pros.append(item(24, 'بياخد كارت ميموري', 'كارت ميموري'))
    if jk:
        pros.append(item(18, 'فيه مدخل سماعات 3.5', 'مدخل سماعات 3.5'))
    if stereo(p):
        pros.append(item(16, 'سماعتين ستيريو', 'سماعتين ستيريو'))

    # ---- عيوب
    if c is not None and c <= 1.9:
        cons.append(item(96,
                         pick(['%s أضعف بكتير من اللي المفروض في فئته',
                               'المعالج %s هو أضعف حاجة فيه'], p['slug'] + 'c1').replace('%s', chip),
                         'المعالج %s' % chip))
    elif c is not None and c <= 2.4:
        cons.append(item(62, '%s مش هيشيل ألعاب تقيلة' % chip, 'المعالج %s' % chip))
    if not p.get('fiveg'):
        cons.append(item(68, 'مفيش 5G', 'إنه من غير 5G'))
    if bat:
        if bat < 4500:
            cons.append(item(70, 'بطارية %s مللي أمبير بس' % fmt(bat), 'البطارية %s مللي أمبير بس' % fmt(bat)))
        elif bat < 4900:
            cons.append(item(38, 'بطارية %s مللي أمبير مش كبيرة' % fmt(bat), 'البطارية %s مللي أمبير' % fmt(bat)))
    if chg:
        if chg <= 25:
            cons.append(item(64, 'شحن %s واط بس' % fmt(chg), 'الشحن %s واط بس' % fmt(chg)))
        elif chg < 45:
            cons.append(item(30, 'شحن %s واط، مش سريع' % fmt(chg), 'الشحن %s واط' % fmt(chg)))
    if not amoled:
        cons.append(item(56, ('شاشة %s مش AMOLED' % stype) if stype else 'شاشة LCD مش AMOLED',
                         'شاشة LCD مش AMOLED'))
    if hz and hz <= 60:
        cons.append(item(44, 'الشاشة 60Hz', 'الشاشة 60Hz'))
    if ram and ram <= 6:
        cons.append(item(58, 'رام %s جيجا بس' % fmt(ram), 'الرام %s جيجا' % fmt(ram)))
    if sto and sto <= 128:
        cons.append(item(42, 'أقل نسخة %s جيجا' % fmt(sto), 'التخزين %s جيجا' % fmt(sto)))
    if sto and sto <= 128 and sd is False:
        cons.append(item(50, 'مفيش كارت ميموري والتخزين محدود', 'مفيش كارت ميموري'))
    if wg and wg >= 210:
        cons.append(item(40, 'وزن %s جرام، تقيل في الإيد' % fmt(wg), 'الوزن %s جرام' % fmt(wg)))
    if cam and cam < 50:
        cons.append(item(48, 'كاميرا %s ميجا بس' % fmt(cam), 'الكاميرا %s ميجا' % fmt(cam)))
    if selfie and selfie < 10:
        cons.append(item(34, 'سيلفي %s ميجا' % fmt(selfie), 'السيلفي %s ميجا' % fmt(selfie)))
    if price and z is not None and z <= -0.8:
        cons.append(item(88,
                         pick(['سعره %s جنيه أعلى من اللي بيقدمه',
                               'في نفس الفئة فيه موبايلات بتقدم أكتر من كده'], p['slug'] + 'c2').replace('%s', fmt(price)),
                         'إن سعره %s جنيه عالي على اللي بيقدمه' % fmt(price)))
    if jk is False:
        cons.append(item(20, 'مفيش مدخل سماعات', 'مفيش مدخل سماعات'))
    if cam and cam >= 50 and not ois:
        cons.append(item(34, 'الكاميرا من غير مثبت بصري', 'الكاميرا من غير مثبت'))
    if price and price >= 35000 and sd is False:
        cons.append(item(38, 'مفيش كارت ميموري في الفئة السعرية دي', 'مفيش كارت ميموري'))
    if price and price >= 50000 and chg and chg < 67:
        cons.append(item(44, 'شحن %s واط بس بالنسبة لفئة سعره' % fmt(chg), 'الشحن %s واط' % fmt(chg)))
    if price and price >= 25000 and selfie and selfie < 16:
        cons.append(item(28, 'سيلفي %s ميجا بس' % fmt(selfie), 'السيلفي %s ميجا' % fmt(selfie)))

    def dedupe(items, n):
        out, seen = [], set()
        for it in sorted(items, key=lambda x: -x['w']):
            k = it['text'].split()[0]
            if k in seen:
                continue
            seen.add(k)
            out.append(it)
            if len(out) >= n:
                break
        return out

    return dedupe(pros, 4), dedupe(cons, 3)


def verdict(p, price, z, br, pros, cons):
    name = p['name']
    non_value = [x for x in pros if not x['short'].startswith('سعره')]
    good = (non_value or pros)[0]['short'] if pros else 'التوازن في المواصفات'
    real_cons = [x for x in cons if x['short'] and 'سماعات' not in x['short']]
    bad = real_cons[0]['short'] if real_cons else None

    if price:
        head = 'مقابل %s جنيه في فئة %s، ' % (fmt(price), br)
        if z >= 1.2:
            val = head + 'اللي بيقدمه أكتر من المتوقع.'
        elif z >= 0.4:
            val = head + 'قيمته أحسن من متوسط الفئة.'
        elif z > -0.4:
            val = head + 'قيمته في المتوسط الطبيعي.'
        elif z > -0.8:
            val = head + 'نفس الفلوس في الفئة دي بتجيب مواصفات أكتر.'
        else:
            val = head + 'بيدفعك أكتر من اللي بياخده منه.'
    else:
        val = 'المصدر مش ناشر سعر مصري للموبايل ده، فالتقييم على مواصفاته لوحده.'

    if bad is None:
        frame = pick([
            'أقوى حاجة في {name} هي {good}، ومفيش فيه عيب واضح في المواصفات المنشورة. {val}',
            '{name}: {good}، ومفيش فيه حاجة ضعيفة تستاهل تتحسب عليه. {val}',
        ], p['slug'] + 'vp')
        return frame.format(good=good, name=name, val=val)
    frame = pick([
        'أقوى حاجة في {name} هي {good}، وأضعف حاجة {bad}. {val}',
        '{name} بياخد على {good}، بس {bad}. {val}',
        '{name}: {good}، وأكبر عيب {bad}. {val}',
        'أهم حاجة في {name} هي {good}، وأضعف نقطة {bad}. {val}',
    ], p['slug'] + 'v')
    return frame.format(good=good, bad=bad, name=name, br=br or 'سعره', val=val)


def who(p, price):
    """مناسب لمين: من الخصائص اللي فعلاً في البيانات."""
    out = []
    c = chip_score(chip_name(p))
    bat = num(p.get('battery_mah')) or 0
    cam = num(p.get('main_cam_mp')) or 0
    inch = num(p.get('screen_inch')) or 0
    wg = weight_g(p) or 0
    ram = num(p.get('ram_gb')) or 0
    sto = num(p.get('storage_gb')) or 0
    if c is not None and c >= 4.6:
        out.append('الألعاب والاستخدام التقيل')
    if bat >= 5500:
        out.append('اللي بيقعد بره البيت كتير')
    if cam >= 50 and has_ois(p):
        out.append('التصوير')
    if inch >= 6.7:
        out.append('الفيديو والسوشيال ميديا')
    if 0 < inch <= 6.3 and wg and wg <= 190:
        out.append('اللي بيحب موبايل صغير وخفيف')
    if ram >= 12 and sto >= 256:
        out.append('اللي بيفتح تطبيقات كتير وبيخزن كتير')
    if price and price < 12000:
        out.append('موبايل أول أو موبايل احتياطي')
    if p.get('fiveg') and price and price >= 15000:
        out.append('اللي عايز موبايل يعيش معاه سنتين تلاتة')
    if not out:
        out.append('الاستخدام اليومي العادي')
    out = out[:2]
    return out[0] + ' و' + out[1] if len(out) == 2 else out[0]


def fit(phones):
    """منحنى من الدرجة التانية بين لوغاريتم السعر وقوة المواصفات."""
    priced = [p for p in phones if p.get('price_egp_min')]
    rows = []
    for p in priced:
        x = math.log10(p['price_egp_min'])
        rows.append(([1.0, x, x * x], p['_s']))
    n = 3
    A = [[sum(r[0][i] * r[0][j] for r in rows) for j in range(n)] for i in range(n)]
    B = [sum(r[0][i] * r[1] for r in rows) for i in range(n)]
    M = [A[i][:] + [B[i]] for i in range(n)]
    for i in range(n):
        piv = max(range(i, n), key=lambda r: abs(M[r][i]))
        M[i], M[piv] = M[piv], M[i]
        for r in range(i + 1, n):
            f = M[r][i] / M[i][i]
            for c in range(i, n + 1):
                M[r][c] -= f * M[i][c]
    coef = [0.0] * n
    for i in reversed(range(n)):
        coef[i] = (M[i][n] - sum(coef[j] * M[i][j] for j in range(i + 1, n))) / M[i][i]

    def predict(x):
        return coef[0] + coef[1] * x + coef[2] * x * x

    resid = [r[1] - predict(r[0][1]) for r in rows]
    sd = (sum(r * r for r in resid) / (len(resid) - 1)) ** 0.5
    return predict, sd, len(rows)


def main():
    files = sorted(glob.glob(os.path.join(ROOT, 'data', 'phones', '*.json')))
    phones = [json.load(open(f, encoding='utf-8')) for f in files]
    # مفيش تقييم لموبايل لسه ما نزلش: مفيش مواصفات رسمية يتقيّم عليها
    phones = [p for p in phones if not p.get('coming')]
    for p in phones:
        p['_s'] = strength(p)

    predict, sd, npriced = fit(phones)
    strengths = sorted(p['_s'] for p in phones)

    def pct(v):
        return sum(1 for s in strengths if s <= v) / len(strengths)

    reviews, scores = {}, {}
    for p in phones:
        price = p.get('price_egp_min')
        if price:
            z = (p['_s'] - predict(math.log10(price))) / sd
            value = max(2.0, min(10.0, 6.3 + 1.55 * z))
            basis, br = 'value', bracket(price)
        else:
            z = None
            value = 6.3          # مفيش سعر، فمفيش حكم على القيمة
            basis, br = 'specs', None
        quality = 3.9 + 5.2 * pct(p['_s'])
        score = round(max(3.6, min(9.4, 0.5 * value + 0.5 * quality)), 1)

        hz = hz_of(p)
        pro, con = pros_and_cons(p, z, price, hz, is_amoled(p), has_ois(p), sd_slot(p), jack(p))
        reviews[p['slug']] = {
            'score': score,
            'basis': basis,
            'bracket': br,
            'verdict': verdict(p, price, z, br, pro, con),
            'pros': [x['text'] for x in pro],
            'cons': [x['text'] for x in con],
            'cons_note': 'مالقناش عيوب تانية واضحة في المواصفات المنشورة' if len(con) < 2 else '',
            'who': who(p, price),
        }
        scores[p['slug']] = score

    out = {
        'note': 'تقييم تحريري من مواصفات المصدر، مش تقييمات مستخدمين ولا قياسات.',
        'count': len(reviews),
        'reviews': reviews,
    }
    with open(os.path.join(ROOT, 'data', 'reviews.json'), 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, separators=(',', ':'))

    print('fit sd=%.2f on %d priced phones' % (sd, npriced))
    print('reviews:', len(reviews))
    vals = sorted(scores.values())
    print('score range %.1f .. %.1f  median %.1f' % (vals[0], vals[-1], vals[len(vals) // 2]))


if __name__ == '__main__':
    main()
