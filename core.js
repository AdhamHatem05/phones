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
  DL.label=function(v){var s='';if(v.storage) s+=(v.storage>=1024?(v.storage/1024)+' تيرا':v.storage+' جيجا');if(v.ram) s+=(s?' / ':'')+v.ram+' رام';return s||'النسخة';};
  DL.variants=function(p){return (p.variants||[]).slice().sort(function(a,b){
      if(a.storage==null&&b.storage==null) return 0;
      if(a.storage==null) return 1; if(b.storage==null) return -1;
      return a.storage-b.storage;});};
  DL.priced=function(p){return (p.variants||[]).filter(function(v){return v.price!=null;});};
  DL.startPrice=function(p){var v=DL.priced(p);return v.length?Math.min.apply(null,v.map(function(x){return x.price;})):null;};
  DL.priceStr=function(p){var v=DL.priced(p);if(!v.length) return '';var min=v[0];v.forEach(function(x){if(x.price<min.price) min=x;});return DL.n(min.price)+' '+(min.currency||'');};
  DL.img=function(p){return DL.photos[p.slug]||('data/img/dark/'+p.slug+'.svg');};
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
  DL.board=function(p){
    var sc=DL.score(p), ps=DL.priceStr(p);
    var screen=(p.screen_type||'')+(p.screen_inch?(' '+p.screen_inch+'″'):'');
    var mem=[p.ram_gb?p.ram_gb+' جيجا رام':'',p.storage_gb?(p.storage_gb>=1024?(p.storage_gb/1024)+' تيرا':p.storage_gb+' جيجا'):''].filter(Boolean).join(' / ');
    var bat=[p.battery_mah?p.battery_mah+' مللي':'',p.charge_w?p.charge_w+' واط':''].filter(Boolean).join(' · ');
    var state=(p.status||'')+(p.fiveg?' · 5G':'');
    function row(k,v,cls){return v?'<span class="br'+(cls?' '+cls:'')+'"><i>'+k+'</i><b>'+DL.esc(v)+'</b></span>':'';}
    return '<span class="board" aria-hidden="true">'
      +row('الشاشة',screen)
      +row('المعالج',p.chipset_short)
      +row('الذاكرة',mem)
      +row('الكاميرا',p.main_cam_mp?p.main_cam_mp+' م.ب':'')
      +row('البطارية',bat)
      +row('السعر',ps?'من '+ps:'مفيش سعر منشور','pr'+(ps?'':' na'))
      +row('التقييم',sc!=null?sc.toFixed(1)+'/10':'')
      +row('الحالة',state)
      +'</span>';
  };

  DL.card=function(p,opt){
    opt=opt||{};
    var vs=DL.variants(p), rows=vs.slice(0,3).map(function(v){
      return '<div class="v"><span>'+DL.esc(DL.label(v))+'</span>'+(v.price!=null?'<b class="num">'+DL.money(v)+'</b>':'<b class="na">—</b>')+'</div>';}).join('');
    if(vs.length>3) rows+='<div class="v more">+ '+(vs.length-3)+' نسخة تانية</div>';
    var sc=DL.score(p);
    var href='phone.html?p='+encodeURIComponent(p.slug);
    return '<article class="item'+(opt.cls?' '+opt.cls:'')+'">'
      +'<a class="cover" href="'+href+'" tabindex="-1" aria-hidden="true"><img src="'+DL.img(p)+'" alt="" loading="lazy">'+DL.board(p)+'</a>'
      +'<a class="title" href="'+href+'">'+DL.esc(p.name)+'</a>'
      +'<div class="sub">'+DL.esc(DL.specLine(p))+'</div>'
      +'<div class="vers">'+(rows||'<div class="v"><span>النسخة</span><b class="na">مفيش سعر</b></div>')+'</div>'
      +'<div class="foot"><span>'+DL.esc(p.brand)+'</span>'+(p.fiveg?'<span class="g5">5G</span>':'')
      +(sc!=null?'<span class="sc num" title="تقييم الموقع">'+sc.toFixed(1)+'<i>/10</i></span>':'')+'<span class="yr">'+DL.fd(p.announced)+'</span></div>'
      +'</article>';
  };
  DL.load=function(){
    if(DL._p) return DL._p;
    DL._p=fetch('data/index.json',{cache:'no-cache'}).then(function(r){return r.json();}).then(function(d){
      DL.data=d;
      return Promise.all([
        fetch('data/photos.json').then(function(r){return r.json();}).catch(function(){return {};}),
        fetch('data/reviews.json').then(function(r){return r.json();}).catch(function(){return {};}),
        fetch('data/families.json').then(function(r){return r.json();}).catch(function(){return {};}),
        fetch('data/meta.json').then(function(r){return r.json();}).catch(function(){return {};})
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
