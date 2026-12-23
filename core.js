/* مشترك: تحميل البيانات + كارت الموبايل + أدوات صغيرة */
(function(){
  var M=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
  var DL={data:[],families:[],famBySlug:{},photos:{},scores:{},meta:{}};
  DL.M=M;
  DL.esc=function(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});};
  DL.fd=function(s){if(!s) return '';var p=String(s).split('-');return (+p[2])+' '+M[+p[1]-1]+' '+p[0];};
  DL.ym=function(s){if(!s) return '';var p=String(s).split('-');return M[+p[1]-1]+' '+p[0];};
  DL.money=function(v){return v.price==null?'':(v.price+' '+(v.currency||''));};
  DL.label=function(v){var s='';if(v.storage) s+=(v.storage>=1024?(v.storage/1024)+' تيرا':v.storage+' جيجا');if(v.ram) s+=(s?' / ':'')+v.ram+' رام';return s||'النسخة';};
  DL.variants=function(p){return (p.variants||[]).slice().sort(function(a,b){
      if(a.storage==null&&b.storage==null) return 0;
      if(a.storage==null) return 1; if(b.storage==null) return -1;
      return a.storage-b.storage;});};
  DL.priced=function(p){return (p.variants||[]).filter(function(v){return v.price!=null;});};
  DL.startPrice=function(p){var v=DL.priced(p);return v.length?Math.min.apply(null,v.map(function(x){return x.price;})):null;};
  DL.priceStr=function(p){var v=DL.priced(p);if(!v.length) return '';var min=v[0];v.forEach(function(x){if(x.price<min.price) min=x;});return min.price+' '+(min.currency||'');};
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
  DL.card=function(p){
    var vs=DL.variants(p), rows=vs.slice(0,3).map(function(v){
      return '<div class="v"><span>'+DL.esc(DL.label(v))+'</span>'+(v.price!=null?'<b class="num">'+DL.money(v)+'</b>':'<b class="na">—</b>')+'</div>';}).join('');
    if(vs.length>3) rows+='<div class="v more">+ '+(vs.length-3)+' نسخة تانية</div>';
    var meta=[];
    if(p.screen_inch) meta.push(p.screen_inch+' بوصة');
    if(p.chipset_short) meta.push(p.chipset_short);
    if(p.battery_mah) meta.push(p.battery_mah+' مللي');
    var sc=DL.score(p);
    var href='phone.html?p='+encodeURIComponent(p.slug);
    return '<article class="item">'
      +'<a class="cover" href="'+href+'"><img src="'+DL.img(p)+'" alt="'+DL.esc(p.name)+'" loading="lazy"></a>'
      +'<a class="title" href="'+href+'">'+DL.esc(p.name)+'</a>'
      +'<div class="meta">'+DL.esc(meta.join(' · '))+'</div>'
      +'<div class="vers">'+(rows||'<div class="v"><span>النسخة</span><b class="na">مفيش سعر</b></div>')+'</div>'
      +'<div class="foot"><span>'+DL.esc(p.brand)+'</span>'+(p.fiveg?'<span class="g5">5G</span>':'')
      +(sc!=null?'<span class="sc num" title="تقييم الموقع">'+sc.toFixed(1)+'<i>/10</i></span>':'')+'<span class="yr">'+DL.fd(p.announced)+'</span></div>'
      +'</article>';
  };
  DL.load=function(){
    if(DL._p) return DL._p;
    DL._p=fetch('data/index.json').then(function(r){return r.json();}).then(function(d){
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
