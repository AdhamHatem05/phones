/* مشترك: تحميل البيانات + كارت الموبايل + أدوات صغيرة */
(function(){
  var M=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
  var DL={data:[],families:[],famBySlug:{},photos:{},scores:{},reviews:{},meta:{}};
  DL.M=M;
  DL.esc=function(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});};
  DL.fd=function(s){if(!s) return '';var p=String(s).split('-');return (+p[2])+' '+M[+p[1]-1]+' '+p[0];};
  DL.ym=function(s){if(!s) return '';var p=String(s).split('-');return M[+p[1]-1]+' '+p[0];};
  /* أرقام الأسعار بفاصل آلاف: 14200 ← 14,200 */
  DL.n=function(v){if(v==null||v===''||isNaN(v)) return '';return String(Math.round(+v)).replace(/\B(?=(\d{3})+(?!\d))/g,',');};
  DL.money=function(v){return v.price==null?'':(DL.n(v.price)+' '+(v.currency||''));};
  /* العملة: الجنيه هو الافتراضي، والدولار بيتعرض لوحده ومتعلّم إنه مش مصري */
  DL.isEGP=function(c){return !c||c==='جنية'||c==='جنيه';};
  DL.usd=function(p){var u=p&&p.price_usd;return (u&&u.amount!=null)?u:null;};
  DL.usdStr=function(p){var u=DL.usd(p);return u?('$'+DL.n(u.amount)):'';};
  /* نوع السعر: جنيه / دولار / غير معروف / مفيش */
  DL.priceKind=function(p){
    if(DL.priced(p).length) return 'egp';
    if(DL.usd(p)) return 'usd';
    if(p.price_unknown) return 'unknown';
    return 'none';
  };
  DL.label=function(v){var s='';if(v.storage) s+=(v.storage>=1024?(v.storage/1024)+' تيرا':v.storage+' جيجا');if(v.ram) s+=(s?' / ':'')+v.ram+' رام';return s||'النسخة';};
  DL.variants=function(p){return (p.variants||[]).slice().sort(function(a,b){
      if(a.storage==null&&b.storage==null) return 0;
      if(a.storage==null) return 1; if(b.storage==null) return -1;
      return a.storage-b.storage;});};
  DL.priced=function(p){return (p.variants||[]).filter(function(v){return v.price!=null;});};
  DL.startPrice=function(p){var v=DL.priced(p);return v.length?Math.min.apply(null,v.map(function(x){return x.price;})):null;};
  DL.priceStr=function(p){var v=DL.priced(p);if(!v.length) return '';var min=v[0];v.forEach(function(x){if(x.price<min.price) min=x;});return DL.n(min.price)+' '+(min.currency||'');};
  /* الوضع الفاتح: البديل المرسوم يبقى فاتح كمان، مش مربع غامق في صفحة فاتحة */
  DL.light=function(){return document.documentElement.getAttribute('data-theme')==='light';};
  DL.fallback=function(slug){return 'data/img/'+(DL.light()?'light':'dark')+'/'+slug+'.svg';};
  DL.img=function(p){return DL.photos[p.slug]||p.img||DL.fallback(p.slug);};
  DL.score=function(p){var s=DL.scores[p.slug];return s==null?null:s;};
  DL.stats=function(list){
    var prices=list.map(DL.startPrice).filter(function(x){return x!=null;});
    var fams={};
    list.forEach(function(p){if(p.fam) fams[p.fam]=1;});
    return {n:list.length,
      min:prices.length?Math.min.apply(null,prices):null,
      max:prices.length?Math.max.apply(null,prices):null,
      g5:list.filter(function(p){return p.fiveg;}).length,
      fams:Object.keys(fams).length,
      years:Array.from(new Set(list.map(function(p){return p.announced.slice(0,4);}))).sort()};
  };

  /* سطر مواصفة مختصر تحت اسم الموبايل */
  DL.specLine=function(p){
    var out=[];
    if(p.screen_inch) out.push(p.screen_inch+'″');
    if(p.chipset_short) out.push(p.chipset_short);
    if(p.battery_mah) out.push(p.battery_mah+' مللي');
    return out.join(' · ');
  };

  /* لوحة المواصفات اللي بتظهر على الصورة وقت المرور بالماوس.
     بتتبني من نفس بيانات الكارت، مفيش أي طلب شبكة زيادة. */
  DL.rows=function(p,opt){
    opt=opt||{};
    var sc=DL.score(p), ps=DL.priceStr(p);
    var screen=(p.screen_type||'')+(p.screen_inch?(' '+p.screen_inch+'\u2033'):'');
    var mem=[p.ram_gb?p.ram_gb+' \u062c\u064a\u062c\u0627 \u0631\u0627\u0645':'',p.storage_gb?(p.storage_gb>=1024?(p.storage_gb/1024)+' \u062a\u064a\u0631\u0627':p.storage_gb+' \u062c\u064a\u062c\u0627'):''].filter(Boolean).join(' / ');
    var bat=[p.battery_mah?p.battery_mah+' \u0645\u0644\u0644\u064a':'',p.charge_w?p.charge_w+' \u0648\u0627\u0637':''].filter(Boolean).join(' \u00b7 ');
    var state=(p.status||'')+(p.fiveg?' \u00b7 5G':'');
    function row(k,v,cls){return v?'<span class="br'+(cls?' '+cls:'')+'"><i>'+k+'</i><b>'+DL.esc(v)+'</b></span>':'';}
    var kind=DL.priceKind(p);
    var priceTxt = kind==='egp' ? ('\u0645\u0646 '+ps)
      : kind==='usd' ? ('\u0627\u0644\u0633\u0639\u0631 \u0627\u0644\u0623\u0645\u0631\u064a\u0643\u064a '+DL.usdStr(p))
      : kind==='unknown' ? '\u063a\u064a\u0631 \u0645\u0639\u0631\u0648\u0641'
      : '\u0645\u0641\u064a\u0634 \u0633\u0639\u0631 \u0645\u0646\u0634\u0648\u0631';
    return row('\u0627\u0644\u0634\u0627\u0634\u0629',screen)
      +row('\u0627\u0644\u0645\u0639\u0627\u0644\u062c',p.chipset_short)
      +row('\u0627\u0644\u0630\u0627\u0643\u0631\u0629',mem)
      +row('\u0627\u0644\u0643\u0627\u0645\u064a\u0631\u0627',p.main_cam_mp?p.main_cam_mp+' \u0645.\u0628':'')
      +row('\u0627\u0644\u0628\u0637\u0627\u0631\u064a\u0629',bat)
      +row('\u0627\u0644\u0633\u0639\u0631',priceTxt,'pr'+(kind==='egp'?'':' na')+(kind==='usd'?' usd':''))
      +row('\u0627\u0644\u062a\u0642\u064a\u064a\u0645',sc!=null?sc.toFixed(1)+'/10':'')
      +row('\u0627\u0644\u062d\u0627\u0644\u0629',state);
  };

  /* \u0627\u0644\u0646\u0638\u0631\u0629 \u0627\u0644\u0633\u0631\u064a\u0639\u0629: \u0644\u0648\u062d\u0629 \u0643\u0628\u064a\u0631\u0629 \u0628\u062a\u0627\u062e\u062f \u0645\u0639\u0638\u0645 \u0627\u0644\u0634\u0627\u0634\u0629 */
  DL.peek=function(p){
    var sc=DL.score(p), ps=DL.priceStr(p);
    var href='p/'+encodeURIComponent(p.slug)+'/';
    var kick=[p.brand,(p.announced||'').slice(0,4),p.fiveg?'5G':''].filter(Boolean).map(function(x){return DL.esc(x);}).join(' \u00b7 ');
    var allv=DL.variants(p);
    var vs=allv.slice(0,5).map(function(v){
      return '<div class="v"><span>'+DL.esc(DL.label(v))+'</span>'+(v.price!=null?'<b class="num">'+DL.money(v)+'</b>':'<b class="na">\u2014</b>')+'</div>';}).join('');
    if(allv.length>5) vs+='<div class="v more">+ '+(allv.length-5)+' \u0646\u0633\u062e\u0629 \u062a\u0627\u0646\u064a\u0629</div>';
    return '<div class="pk-media"><img src="'+DL.img(p)+'" alt="'+DL.esc(p.name)+'"></div>'
      +'<div class="pk-body">'
      +'<div class="pk-kick">'+kick+'</div>'
      +'<div class="pk-name">'+DL.esc(p.name)+'</div>'
      +'<div class="pk-sub">'+DL.esc(DL.specLine(p))+'</div>'
      +'<div class="pk-specs">'+DL.rows(p,{noPrice:1})+'</div>'
      +((DL.reviews[p.slug]&&DL.reviews[p.slug].verdict)?'<div class="pk-verdict">'+DL.esc(DL.reviews[p.slug].verdict)+'</div>':'')
      +((ps&&vs)?'<div class="pk-vers"><div class="pk-vh">\u0627\u0644\u0646\u0633\u062e \u0648\u0627\u0644\u0623\u0633\u0639\u0627\u0631</div>'+vs+'</div>':'')
      +'<div class="pk-meta">'
      +(function(){var k=DL.priceKind(p);
        if(k==='egp') return '<span class="pk-price"><i>\u0645\u0646</i>'+DL.esc(ps)+'</span>';
        if(k==='usd') return '<span class="pk-price usd">\u0627\u0644\u0633\u0639\u0631 \u0627\u0644\u0623\u0645\u0631\u064a\u0643\u064a '+DL.esc(DL.usdStr(p))+' <i>\u062f\u0648\u0644\u0627\u0631</i></span>';
        if(k==='unknown') return '<span class="pk-price na">\u0627\u0644\u0633\u0639\u0631 \u063a\u064a\u0631 \u0645\u0639\u0631\u0648\u0641</span>';
        return '<span class="pk-price na">\u0645\u0641\u064a\u0634 \u0633\u0639\u0631 \u0645\u0646\u0634\u0648\u0631</span>';})()
      +(sc!=null?'<span class="pk-sc num">'+sc.toFixed(1)+'<i>/10</i></span>':'')
      +'<a class="pk-go" href="'+href+'">\u0627\u0641\u062a\u062d \u0635\u0641\u062d\u0629 \u0627\u0644\u0645\u0648\u0628\u0627\u064a\u0644 \u2190</a>'
      +'</div>'
      +'<div class="pk-hint">\u062d\u0631\u0651\u0643 \u0627\u0644\u0645\u0627\u0648\u0633 \u0628\u0631\u0629 \u0627\u0644\u0644\u0648\u062d\u0629 \u0623\u0648 \u0627\u0636\u063a\u0637 Esc \u062a\u0642\u0641\u0644\u0647\u0627</div>'
      +'</div>';
  };

  DL.card=function(p,opt){
    opt=opt||{};
    var vs=DL.variants(p), rows=vs.slice(0,3).map(function(v){
      return '<div class="v"><span>'+DL.esc(DL.label(v))+'</span>'+(v.price!=null?'<b class="num">'+DL.money(v)+'</b>':'<b class="na">—</b>')+'</div>';}).join('');
    if(vs.length>3) rows+='<div class="v more">+ '+(vs.length-3)+' نسخة تانية</div>';
    var sc=DL.score(p);
    var kind=DL.priceKind(p);
    if(!rows && kind==='usd'){
      rows='<div class="v"><span>\u0627\u0644\u0633\u0639\u0631 \u0627\u0644\u0623\u0645\u0631\u064a\u0643\u064a</span><b class="num">'+DL.esc(DL.usdStr(p))+'</b></div>'
        +'<div class="v usdnote"><span>\u062f\u0648\u0644\u0627\u0631 \u2014 \u0645\u0634 \u0633\u0639\u0631 \u0645\u0635\u0631\u064a</span></div>';
    } else if(!rows && kind==='unknown'){
      rows='<div class="v"><span>\u0627\u0644\u0633\u0639\u0631</span><b class="na">\u063a\u064a\u0631 \u0645\u0639\u0631\u0648\u0641</b></div>';
    }
    var href='p/'+encodeURIComponent(p.slug)+'/';
    return '<article class="item'+(opt.cls?' '+opt.cls:'')+'">'
      +'<a class="cover" href="'+href+'" tabindex="-1" aria-hidden="true"><img src="'+DL.img(p)+'" alt="" loading="lazy"></a>'
      +'<a class="title" href="'+href+'">'+DL.esc(p.name)+'</a>'
      +'<div class="sub">'+DL.esc(DL.specLine(p))+'</div>'
      +'<div class="vers">'+(rows||'<div class="v"><span>النسخة</span><b class="na">مفيش سعر</b></div>')+'</div>'
      +'<div class="foot"><span>'+DL.esc(p.brand)+'</span>'+(p.fiveg?'<span class="g5">5G</span>':'')
      +(sc!=null?'<span class="sc num" title="تقييم الموقع">'+sc.toFixed(1)+'<i>/10</i></span>':'')+'<span class="yr">'+DL.fd(p.announced)+'</span></div>'
      +'</article>';
  };
  /* كارت «قادم»: بادج واضح، سعر غير معروف، آخر تحديث، والمصدر */
  DL.comingCard=function(p){
    var href='p/'+encodeURIComponent(p.slug)+'/';
    var src=(p.sources&&p.sources[0])?p.sources[0]:null;
    return '<article class="item coming">'
      +'<a class="cover" href="'+href+'" tabindex="-1" aria-hidden="true">'
        +'<img src="'+DL.esc(DL.img(p))+'" alt="" loading="lazy">'
        +'<span class="cbadge">'+DL.esc(p.badge||'\u063a\u064a\u0631 \u0645\u0639\u0644\u0646 \u0631\u0633\u0645\u064a\u064b\u0627')+'</span>'
      +'</a>'
      +'<a class="title" href="'+href+'">'+DL.esc(p.name)+'</a>'
      +'<div class="sub">'+DL.esc(p.rumor_line||DL.specLine(p))+'</div>'
      +'<div class="vers">'
        +'<div class="v"><span>\u0627\u0644\u0633\u0639\u0631</span><b class="na">\u063a\u064a\u0631 \u0645\u0639\u0631\u0648\u0641</b></div>'
        +(p.rumor_updated?'<div class="v"><span>\u0622\u062e\u0631 \u062a\u062d\u062f\u064a\u062b</span><b class="dt">'+DL.esc(DL.fd(p.rumor_updated))+'</b></div>':'')
      +'</div>'
      +'<div class="foot"><span>'+DL.esc(p.brand)+'</span><span class="ctag">\u0642\u0627\u062f\u0645</span>'
        +(src?'<span class="yr">'+DL.esc(src.name)+'</span>':'')+'</div>'
      +'</article>';
  };

  DL.load=function(){
    if(DL._p) return DL._p;
    DL._p=fetch('data/index.json',{cache:'no-cache'}).then(function(r){return r.json();}).then(function(d){
      /* سكشن «قادم» منفصل تمامًا: مش في القايمة ولا الترتيب ولا الفلاتر ولا الإحصائيات */
      DL.all=d;
      DL.coming=d.filter(function(p){return p.coming;});
      DL.data=d.filter(function(p){return !p.coming;});
      return Promise.all([
        fetch('data/photos.json?v=3',{cache:'no-cache'}).then(function(r){return r.json();}).catch(function(){return {};}),
        fetch('data/reviews.json',{cache:'no-cache'}).then(function(r){return r.json();}).catch(function(){return {};}),
        fetch('data/families.json',{cache:'no-cache'}).then(function(r){return r.json();}).catch(function(){return {};}),
        fetch('data/meta.json',{cache:'no-cache'}).then(function(r){return r.json();}).catch(function(){return {};})
      ]);
    }).then(function(a){
      DL.photos=a[0]||{};
      var rv=(a[1]&&a[1].reviews)||{};
      DL.reviews=rv;
      Object.keys(rv).forEach(function(k){DL.scores[k]=rv[k].score;});
      DL.families=(a[2]&&a[2].families)||[];
      DL.families.forEach(function(f){DL.famBySlug[f.slug]=f;});
      DL.meta=a[3]||{};
      return DL;
    });
    return DL._p;
  };
  window.DL=DL;
})();

/* ---------- حركة: عدّاد أرقام خفيف في شريط الأرقام وKPI ---------- */
(function(){
  try{
    if(!window.requestAnimationFrame) return;
    if(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    function run(el){
      var t=(el.textContent||'').trim();
      if(!/^\d{2,6}$/.test(t)) return;
      var n=+t,start=null,dur=460;
      el.textContent='0';
      function step(ts){
        if(start===null) start=ts;
        var k=(ts-start)/dur; if(k>1) k=1;
        var e=1-Math.pow(1-k,3);
        el.textContent=String(Math.round(n*e));
        if(k<1) requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    }
    function scan(node){
      if(!node||node.nodeType!==1) return;
      var els=[];
      if(node.matches&&node.matches('.statbar b,.kpi b,.mast b')) els.push(node);
      if(node.querySelectorAll) els=els.concat([].slice.call(node.querySelectorAll('.statbar b,.kpi b,.mast b')));
      els.forEach(function(el){ if(el.getAttribute('data-ncnt')) return; el.setAttribute('data-ncnt','1'); run(el); });
    }
    var mo=new MutationObserver(function(ms){
      ms.forEach(function(m){ [].slice.call(m.addedNodes).forEach(scan); });
    });
    mo.observe(document.documentElement,{childList:true,subtree:true});
  }catch(e){}
})();
