(function(){
  var PHOTOS={},CURRENT=null;
  fetch('data/photos.json').then(function(r){return r.json();}).then(function(m){PHOTOS=m||{};var h=document.getElementById('hero');if(h&&CURRENT&&PHOTOS[CURRENT]){h.src=PHOTOS[CURRENT];}}).catch(function(){});
  var MONTHS=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
  function fmtDate(s){ if(!s) return ''; var p=s.split('-'); return (+p[2])+' '+MONTHS[+p[1]-1]+' '+p[0]; }
  function dmy(s){ if(!s) return ''; var p=s.split('-'); return p[2]+'-'+p[1]+'-'+p[0]; }
  function esc(s){ return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];}); }
  function cmpGet(){ try{ return JSON.parse(localStorage.getItem('cmp')||'[]'); }catch(e){ return []; } }
  function cmpSet(v){ localStorage.setItem('cmp',JSON.stringify(v)); }

  var slug=new URLSearchParams(location.search).get('p');
  var box=document.getElementById('page');

  fetch('data/meta.json').then(function(r){return r.json();}).then(function(m){
    document.getElementById('topMeta').textContent=m.count+' موبايل · الأسعار مقروءة في '+fmtDate(m.read_date);
  });

  if(!slug){ box.innerHTML='<div class="empty">مفيش موبايل محدد. <a href="index.html">ارجع للقايمة</a>.</div>'; return; }

  fetch('data/phones/'+encodeURIComponent(slug)+'.json').then(function(r){ if(!r.ok) throw 0; return r.json(); }).then(paint).catch(function(){
    box.innerHTML='<div class="empty">الموبايل ده مش موجود. <a href="index.html">ارجع للقايمة</a>.</div>';
  });

  function paint(p){
    document.title=p.name+' — المواصفات والسعر | دليل الموبايلات';
    document.getElementById('crumbName').textContent=p.name;
    var src=document.getElementById('srcLink'); src.href=p.url;

    var vs=(p.variants||[]).slice().sort(function(a,b){ if(a.storage==null) return 1; if(b.storage==null) return -1; return a.storage-b.storage; });
    var priced=vs.filter(function(v){return v.price!=null;});
    var priceHTML='<div class="ph">نسخ التخزين والرام</div>';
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
    priceHTML+='<div class="dates">'+dates+'<br><a href="'+esc(p.url)+'" target="_blank" rel="nofollow noopener">صفحة الموبايل عند المصدر</a></div>';

    var specsHTML=p.sections.map(function(s){
      return '<section class="sec"><h3>'+esc(s.name)+'</h3><dl>'+s.fields.map(function(f){
        return '<dt>'+esc(f.label)+'</dt><dd>'+esc(f.value)+'</dd>';
      }).join('')+'</dl></section>';
    }).join('');

    var empt=p.empty_fields&&p.empty_fields.length
      ? '<section class="sec" style="margin-top:12px"><h3>خصائص سايبها المصدر من غير قيمة</h3><div style="padding:8px 10px" class="empties">'+p.empty_fields.map(function(x){return '<span>'+esc(x)+'</span>';}).join('')+'<div style="margin-top:6px">المصدر سايب الخانات دي فاضية، فمفيش هنا أي تأكيد إن الموبايل بيدعمها أو لأ.</div></div></section>'
      : '';

    CURRENT=p.slug;
    box.innerHTML=
      '<div class="phead"><img id="hero" src="'+(PHOTOS[p.slug]||('data/img/dark/'+p.slug+'.svg'))+'" onerror="this.onerror=null;this.src=\'data/img/dark/'+p.slug+'.svg\'"><div><h1>'+esc(p.name)+'</h1><div class="sub">'
      +'<span>'+esc(p.brand)+'</span><span>·</span><span>أعلن عنه '+fmtDate(p.announced)+'</span>'
      +(p.status?'<span>·</span><span>'+esc(p.status)+'</span>':'')
      +(p.fiveg?'<span class="tag g5">5G</span>':'')
      +'</div></div></div>'
      +'<div class="pgrid">'
      +'<div><div class="box"><h2>باختصار</h2><p class="summary">'+esc(p.summary||'')+'</p></div>'
      +'<div class="specs" style="margin-top:12px">'+specsHTML+'</div>'+empt+'</div>'
      +'<div><div class="price">'+priceHTML+'</div>'
      +'<div class="actions"><button class="btn sm" id="addCmp">ضيفه للمقارنة</button><a class="btn ghost sm" href="index.html">كل الموبايلات</a></div>'
      +'<div class="box" style="margin-top:12px"><h2>ملاحظة</h2><div style="font-size:12px;color:var(--muted)">السعر بيتغيّر في السوق، والصفحة دي بتعرض آخر رقم نشره المصدر بالتاريخ اللي فوق. لو الرقم قديم، اتأكد من الصفحة الأصلية قبل الشراء.</div></div>'
      +'</div></div>';

    var btn=document.getElementById('addCmp');
    var cur=cmpGet();
    if(cur.indexOf(p.slug)>=0){ btn.textContent='موجود في المقارنة'; }
    btn.onclick=function(){
      var c=cmpGet();
      if(c.indexOf(p.slug)<0){ if(c.length>=3){ alert('المقارنة بتشيل 3 موبايلات بالكتير.'); return; } c.push(p.slug); cmpSet(c); }
      location.href='compare.html?p='+c.join(',');
    };
    paintCmp();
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
