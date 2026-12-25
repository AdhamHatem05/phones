(function(){
  var PHOTOS={},REVIEWS=null,CURRENT=null,PNAME='',FAM={},P=null;
  fetch('data/families.json',{cache:'no-cache'}).then(function(r){return r.json();}).then(function(d){
    ((d&&d.families)||[]).forEach(function(f){(f.slugs||[]).forEach(function(s){FAM[s]=f;});});
    if(CURRENT) setCrumb();
    if(CURRENT&&P) seo(P);
  }).catch(function(){});
  /* البديل المرسوم بيتبع الوضع: فاتح في الفاتح، غامق في الغامق */
  function fbImg(slug){return 'data/img/'+(document.documentElement.getAttribute('data-theme')==='light'?'light':'dark')+'/'+slug+'.svg';}
  function setCrumb(){
    var host=document.querySelector('.crumb'); if(!host) return;
    var f=FAM[CURRENT];
    host.innerHTML='<a href="index.html">كل الموبايلات</a> ← '
      +(f?'<a href="family/'+f.slug+'/">'+esc(f.name)+'</a> ← ':'')
      +'<span>'+esc(PNAME)+'</span>';
  }

  // ===== بيانات الصفحة لمحركات البحث: canonical وog/twitter وJSON-LD =====
  var SITE='https://adhamhatem05.github.io/phones/';
  function setTag(tag,attr,key,val){
    var sel=tag+'['+attr+'="'+key+'"]';
    var el=document.head.querySelector(sel);
    if(!el){ el=document.createElement(tag); el.setAttribute(attr,key); document.head.appendChild(el); }
    if(tag==='link'){ el.setAttribute('href',val); } else { el.setAttribute('content',val); }
  }
  function seo(p){
    var url=SITE+'p/'+encodeURIComponent(p.slug)+'/';
    var title=document.title;
    var desc=p.summary||'';
    setTag('link','rel','canonical',url);
    setTag('meta','name','description',desc);
    setTag('meta','property','og:title',title);
    setTag('meta','property','og:description',desc);
    setTag('meta','property','og:url',url);
    setTag('meta','name','twitter:title',title);
    setTag('meta','name','twitter:description',desc);

    var product={'@type':'Product','name':p.name,'url':url};
    if(p.brand) product.brand={'@type':'Brand','name':p.brand};
    if(desc) product.description=desc;
    if(p.announced) product.releaseDate=p.announced;
    var ph=PHOTOS[p.slug]||fbImg(p.slug);
    /* صورة المشاركة بتتكتب في الصفحة الثابتة نفسها (jpg)، فمش بنستبدلها بالـ webp هنا */
    try{ product.image=[new URL(ph,SITE).href]; }catch(e){}
    if(p.price_egp_min!=null){
      var offer={'@type':'Offer','price':String(p.price_egp_min),'priceCurrency':'EGP','url':url};
      if(p.status==='متاح للبيع'){ offer.availability='https://schema.org/InStock'; }
      else if(p.status&&p.status.indexOf('قريب')===0){ offer.availability='https://schema.org/PreOrder'; }
      product.offers=offer;
    } else if(p.price_usd&&p.price_usd.amount!=null){
      /* السعر الأمريكي بيتعلن كدولار صريح، مش جنيه */
      product.offers={'@type':'Offer','price':String(p.price_usd.amount),'priceCurrency':'USD',
        'url':p.price_usd.source||url};
    }

    var crumbs=[{'@type':'ListItem','position':1,'name':'موبايلك','item':SITE}];
    var f=FAM[p.slug];
    if(f) crumbs.push({'@type':'ListItem','position':crumbs.length+1,'name':f.name,'item':SITE+'family/'+f.slug+'/'});
    crumbs.push({'@type':'ListItem','position':crumbs.length+1,'name':p.name,'item':url});

    var ld={'@context':'https://schema.org','@graph':[product,{'@type':'BreadcrumbList','itemListElement':crumbs}]};
    var s=document.getElementById('ld-json');
    if(!s){ s=document.createElement('script'); s.type='application/ld+json'; s.id='ld-json'; document.head.appendChild(s); }
    s.textContent=JSON.stringify(ld);
  }
  fetch('data/photos.json?v=3',{cache:'no-cache'}).then(function(r){return r.json();}).then(function(m){PHOTOS=m||{};var h=document.getElementById('hero');if(h&&CURRENT&&PHOTOS[CURRENT]){h.src=PHOTOS[CURRENT];}if(CURRENT&&P) seo(P);}).catch(function(){});
  fetch('data/reviews.json',{cache:'no-cache'}).then(function(r){return r.json();}).then(function(d){REVIEWS=(d&&d.reviews)||{};renderReview();}).catch(function(){});
  var MONTHS=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
  function fmtDate(s){ if(!s) return ''; var p=s.split('-'); return (+p[2])+' '+MONTHS[+p[1]-1]+' '+p[0]; }
  function dmy(s){ if(!s) return ''; var p=s.split('-'); return p[2]+'-'+p[1]+'-'+p[0]; }
  function esc(s){ return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];}); }
  // بعض القيم عند المصدر جواها صورة ماركداون base64 بدل نص، بنشيلها من العرض
  function clean(s){ return String(s==null?'':s).replace(/!\[[^\]]*\]\([^)]*\)/g,'').replace(/\s+/g,' ').trim(); }
  function cmpGet(){ try{ return JSON.parse(localStorage.getItem('cmp')||'[]'); }catch(e){ return []; } }
  function cmpSet(v){ localStorage.setItem('cmp',JSON.stringify(v)); }

  /* الصفحات الثابتة /p/<slug>/ بتحط الـ slug في window.PHONE_SLUG، والروابط القديمة بتيجي ?p= */
  var slug=window.PHONE_SLUG||new URLSearchParams(location.search).get('p');
  var box=document.getElementById('page');

  fetch('data/meta.json',{cache:'no-cache'}).then(function(r){return r.json();}).then(function(m){
    document.getElementById('topMeta').textContent=m.count+' موبايل · الأسعار مقروءة في '+fmtDate(m.read_date);
  });

  if(!slug){ box.innerHTML='<div class="empty">مفيش موبايل محدد. <a href="index.html">ارجع للقايمة</a>.</div>'; return; }

  fetch('data/phones/'+encodeURIComponent(slug)+'.json',{cache:'no-cache'}).then(function(r){ if(!r.ok) throw 0; return r.json(); }).then(paint).catch(function(){
    box.innerHTML='<div class="empty">الموبايل ده مش موجود. <a href="index.html">ارجع للقايمة</a>.</div>';
  });

  function paint(p){
    if(!window.PHONE_SLUG) document.title=p.name+' — المواصفات والسعر | موبايلك';
    PNAME=p.name; CURRENT=p.slug; setCrumb();
    P=p; seo(p);
    var src=document.getElementById('srcLink');
    if(p.url){ src.href=p.url; }
    else{ var sl=document.getElementById('srcLine'); if(sl) sl.textContent='المواصفات والسعر مدخّلة يدويًا في الدليل، من غير صفحة مصدر.'; }

    var vs=(p.variants||[]).slice().sort(function(a,b){ if(a.storage==null) return 1; if(b.storage==null) return -1; return a.storage-b.storage; });
    var priced=vs.filter(function(v){return v.price!=null;});
    var usd=p.price_usd&&p.price_usd.amount!=null?p.price_usd:null;
    var priceHTML='';
    if(p.coming){
      priceHTML='<div class="ph">السعر</div>'
        +'<div class="usdbox"><div class="lbl">السعر الرسمي</div><div class="amt">غير معروف</div>'
        +'<div class="note">الشركة ما أعلنتش سعر رسمي للموبايل ده لحد دلوقتي، ومفيش رقم متوقع مكتوب هنا عشان مفيش سعر يتقري كأنه حقيقي.</div>'
        +(p.rumor_updated?'<div class="note">آخر تحديث للتسريبات: '+esc(fmtDate(p.rumor_updated))+'</div>':'')
        +'</div>'
        +'<div class="dates">المواصفات فوق من تسريبات منشورة بمصادرها، مش من إعلان رسمي من الشركة.</div>';
    } else if(usd&&!priced.length){
      priceHTML='<div class="ph">السعر</div>'
        +'<div class="usdbox"><div class="lbl">السعر الأمريكي</div>'
        +'<div class="amt">'+esc('$'+String(usd.amount).replace(/\B(?=(\d{3})+(?!\d))/g,','))+' <i style="font-size:11px;font-weight:400">دولار أمريكي</i></div>'
        +'<div class="note">ده سعر أمريكي — مش سعر مصري. الموبايل مش متاح رسميًا في مصر، فمفيش سعر جنيه منشور ليه.</div>'
        +'<div class="note"><a href="'+esc(usd.source||'')+'" target="_blank" rel="nofollow noopener">صفحة السعر عند '+esc(usd.source_label||'المصدر')+'</a>'
        +(usd.read_date?' · قرأناه في '+esc(fmtDate(usd.read_date)):'')+'</div></div>'
        +'<div class="dates">'+(p.url?'<a href="'+esc(p.url)+'" target="_blank" rel="nofollow noopener">صفحة المواصفات عند المصدر</a>':'')+'</div>';
    } else {
    priceHTML='<div class="ph">نسخ التخزين والرام</div>';
    if(vs.length){
      priceHTML+='<table class="vtable"><thead><tr><th>التخزين</th><th>الرام</th><th>السعر</th></tr></thead><tbody>'
        +vs.map(function(v){
          var st=v.storage?(v.storage>=1024?(v.storage/1024)+' تيرا':v.storage+' جيجا'):'—';
          return '<tr><td>'+st+'</td><td>'+(v.ram?v.ram+' جيجا':'—')+'</td><td class="'+(v.price!=null?'p':'na')+'">'
            +(v.price!=null?v.price+' '+esc(v.currency||''):'مفيش سعر منشور')+'</td></tr>';}).join('')
        +'</tbody></table>';
    } else { priceHTML+='<div class="nop">مفيش نسخ منشورة للموبايل ده.</div>'; }
    var dates = priced.length
      ? 'آخر تحديث للسعر عند المصدر: '+(p.price_updated?esc(dmy(p.price_updated)):'غير مذكور')+'<br>قرأناه في: '+esc(dmy(p.read_date))
      : 'المصدر مش ناشر سعر للموبايل ده، واتأكدنا من صفحته في '+esc(dmy(p.read_date));
    if(p.price_source&&p.price_source.url) dates+='<br>السعر ده من <a href="'+esc(p.price_source.url)+'" target="_blank" rel="nofollow noopener">'+esc(p.price_source.name||'متجر')+'</a>'+(p.price_source.read_date?' · قرأناه في '+esc(dmy(p.price_source.read_date)):'');
    if(p.variant_note) dates+='<br>'+esc(p.variant_note);
    if(p.edited_at) dates+='<br>فيه تعديلات من إدارة الموقع بتاريخ '+esc(dmy(p.edited_at))+'، مش منقولة من المصدر.';
    priceHTML+='<div class="dates">'+dates+(p.url?'<br><a href="'+esc(p.url)+'" target="_blank" rel="nofollow noopener">صفحة الموبايل عند المصدر</a>':'')+'</div>';
    }

    /* قسم «المتوقع من التسريبات» بيتعرض في «قادم» بس. البيانات بتفضل في السجل، بس مش بتتعرض
       على صفحة موبايل نزل فعلاً. */
    var shownSections=(p.sections||[]).filter(function(s){
      if(p.coming) return true;
      return String(s.name||'').indexOf('المتوقع من التسريبات')!==0;
    });
    var specsHTML=shownSections.map(function(s){
      return '<section class="sec"><h3>'+esc(s.name)+'</h3><dl>'+s.fields.map(function(f){
        return '<dt>'+esc(f.label)+'</dt><dd>'+esc(clean(f.value))+'</dd>';
      }).join('')+'</dl></section>';
    }).join('');

    var empt=p.empty_fields&&p.empty_fields.length
      ? '<section class="sec" style="margin-top:12px"><h3>خصائص سايبها المصدر من غير قيمة</h3><div style="padding:8px 10px" class="empties">'+p.empty_fields.filter(function(x){return !/^\s*!\[/.test(String(x)) && String(x).indexOf('data:image')<0;}).map(function(x){return '<span>'+esc(clean(x))+'</span>';}).join('')+'<div style="margin-top:6px">المصدر سايب الخانات دي فاضية، فمفيش هنا أي تأكيد إن الموبايل بيدعمها أو لأ.</div></div></section>'
      : '';

    CURRENT=p.slug;
    var subLine = p.coming
      ? ('<span>'+esc(p.brand)+'</span><span>·</span><span class="cbadge big">'+esc(p.badge||'غير معلن رسميًا')+'</span>'
         +(p.rumor_updated?'<span>آخر تحديث للتسريبات '+fmtDate(p.rumor_updated)+'</span>':'')
         +(p.status?'<span>·</span><span>'+esc(p.status)+'</span>':''))
      : ('<span>'+esc(p.brand)+'</span>'
         +(p.announced?'<span>·</span><span>أعلن عنه '+fmtDate(p.announced)+'</span>':'')
         +(p.on_sale?'<span>·</span><span>نزل السوق '+fmtDate(p.on_sale)+'</span>':'')
         +(p.status?'<span>·</span><span>'+esc(p.status)+'</span>':'')
         +(p.fiveg?'<span class="tag g5">5G</span>':''));
    var banner = p.coming
      ? ('<div class="cbanner"><h2>الصفحة دي مش إعلان رسمي</h2><p>'+esc(p.name)+' لسه ما اتعلهنش رسميًا من الشركة. كل اللي في الصفحة من تسريبات منشورة، ومكتوب مصدرها. المواصفات دي مش مواصفات نهائية، والسعر «غير معروف» لأن الشركة ما نشرتش سعر.</p>'
         +((p.sources&&p.sources.length)?'<div class="srcs">'+p.sources.map(function(x){return '<a href="'+esc(x.url)+'" target="_blank" rel="nofollow noopener">'+esc(x.name)+'</a>';}).join('')+'</div>':'')
         +'</div>')
      : '';
    box.innerHTML=
      banner
      +'<div class="phead"><img id="hero" src="'+(p.img||PHOTOS[p.slug]||fbImg(p.slug))+'" onerror="this.onerror=null;this.src=\''+fbImg(p.slug)+'\'"><div><h1>'+esc(p.name)+'</h1><div class="sub">'
      +subLine
      +'</div></div></div>'
      +'<div id="rv"></div>'
      +'<div class="pgrid">'
      +'<div><div class="box"><h2>باختصار</h2><p class="summary">'+esc(p.summary||'')+'</p></div>'
      +'<div class="specs" style="margin-top:12px">'+specsHTML+'</div>'+empt+'</div>'
      +'<div><div class="price">'+priceHTML+'</div>'
      +'<div class="actions">'+(p.coming?'':'<button class="btn sm" id="addCmp">ضيفه للمقارنة</button>')+'<a class="btn ghost sm" href="index.html">كل الموبايلات</a>'
      +(p.coming?'<a class="btn ghost sm" href="coming.html">كل اللي في «قادم»</a>':'')+'</div>'
      +((!p.coming&&(p.announcement_url||p.official_url))
        ?'<div class="box" style="margin-top:12px"><h2>إعلان الشركة الرسمي</h2><div class="official">'
          +'<a href="'+esc(p.announcement_url||p.official_url)+'" target="_blank" rel="nofollow noopener">'
          +esc(p.announcement_source||'صفحة الإعلان الرسمي')+' ↗</a>'
          +(p.announced?'<i>الإعلان: '+esc(fmtDate(p.announced))+'</i>':'')
          +'</div></div>':'')
      +((p.coming&&p.sources&&p.sources.length)
        ?'<div class="box" style="margin-top:12px"><h2>مصادر التسريبات</h2><div class="srclist" style="grid-template-columns:1fr">'
          +p.sources.map(function(x){return '<a class="src" href="'+esc(x.url)+'" target="_blank" rel="nofollow noopener"><b>'+esc(x.name)+'</b><span>'+esc(x.title||'')+'</span><i>'+esc(x.date||'')+'</i></a>';}).join('')
          +'</div></div>':'')
      +'<div class="box" style="margin-top:12px"><h2>ملاحظة</h2><div style="font-size:12px;color:var(--muted)">السعر بيتغيّر في السوق، والصفحة دي بتعرض آخر رقم نشره المصدر بالتاريخ اللي فوق. لو الرقم قديم، اتأكد من الصفحة الأصلية قبل الشراء.</div></div>'
      +'</div></div>';

    renderReview();

    var btn=document.getElementById('addCmp');
    if(!btn){ paintCmp(); return; }
    var cur=cmpGet();
    if(cur.indexOf(p.slug)>=0){ btn.textContent='موجود في المقارنة'; }
    btn.onclick=function(){
      var c=cmpGet();
      if(c.indexOf(p.slug)<0){ if(c.length>=3){ alert('المقارنة بتشيل 3 موبايلات بالكتير.'); return; } c.push(p.slug); cmpSet(c); }
      location.href='compare.html?p='+c.join(',');
    };
    paintCmp();
  }

  function renderReview(){
    var host=document.getElementById('rv'); if(!host) return;
    var r=REVIEWS&&REVIEWS[CURRENT];
    if(!r){ host.innerHTML=''; return; }
    var pct=Math.max(3,Math.min(100,(+r.score||0)*10));
    var basis=r.basis==='value';
    function list(a){ return (a||[]).map(function(t){return '<li><span>'+esc(t)+'</span></li>';}).join(''); }
    host.innerHTML='<section class="rv">'
      +'<div class="rvh"><h2>تقييم موبايلك</h2>'
      +'<span class="rvbr">'+(basis?('فئة السعر: '+esc(r.bracket)):'مفيش سعر منشور')+'</span>'
      +'<span class="rvnote">'+(basis?'نسبة لفئة السعر':'على المواصفات لوحدها')+'</span></div>'
      +'<div class="rvb">'
      +'<div class="rvs"><div class="rvn"><b>'+(+r.score||0).toFixed(1)+'</b><span>/10</span></div>'
      +'<div class="rvbar"><i style="width:'+pct+'%"></i></div>'
      +'<div class="rvcap">'+(basis?'قيمة مقابل السعر':'مواصفات')+'</div></div>'
      +'<div class="rvt"><p class="rvv">'+esc(r.verdict)+'</p>'
      +'<div class="rvpc"><div class="rvcol pro"><h4>مميزات</h4><ul>'+list(r.pros)+'</ul></div>'
      +'<div class="rvcol con"><h4>عيوب</h4><ul>'+list(r.cons)+(r.cons_note?'<li class="nt">'+esc(r.cons_note)+'</li>':'')+'</ul></div></div>'
      +'<p class="rvwho"><b>مناسب لمين:</b>'+esc(r.who)+'</p></div></div>'
      +'<div class="rvf">تقييم تحريري مبني على المواصفات اللي المصدر ناشرها، من غير تجربة استخدام ولا قياسات من عندنا. مفيش تقييمات مستخدمين ولا أرقام نجيمات.</div>'
      +'</section>';
  }

  function paintCmp(){
    var cur=cmpGet(), bar=document.getElementById('cmpbar');
    if(!cur.length){ bar.hidden=true; return; }
    bar.hidden=false;
    document.getElementById('cmpNames').innerHTML='في المقارنة: '+cur.length+' موبايل';
    document.getElementById('cmpGo').onclick=function(){ location.href='compare.html?p='+cur.join(','); };
    document.getElementById('cmpClear').onclick=function(){ cmpSet([]); paintCmp(); };
  }
})();
