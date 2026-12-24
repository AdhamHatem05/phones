(function(){
  var MONTHS=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
  function fmtDate(s){ if(!s) return ''; var p=s.split('-'); return (+p[2])+' '+MONTHS[+p[1]-1]+' '+p[0]; }
  function esc(s){ return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];}); }
  function cmpGet(){ try{ return JSON.parse(localStorage.getItem('cmp')||'[]'); }catch(e){ return []; } }
  function cmpSet(v){ localStorage.setItem('cmp',JSON.stringify(v)); }

  var params=new URLSearchParams(location.search);
  var slugs=params.get('p')? params.get('p').split(',').filter(Boolean).slice(0,3) : cmpGet();
  var index=[], phones={};
  var onlyDiff=false;

  fetch('data/index.json',{cache:'no-cache'}).then(function(r){return r.json();}).then(function(d){
    index=d;
    document.getElementById('allphones').innerHTML=d.map(function(p){return '<option value="'+esc(p.name)+'">';}).join('');
    var add=document.getElementById('add');
    add.addEventListener('change',function(){
      var v=add.value.trim().toLowerCase(); if(!v) return;
      var hit=d.filter(function(p){return p.name.toLowerCase()===v;})[0] || d.filter(function(p){return p.name.toLowerCase().indexOf(v)>=0;})[0];
      if(!hit){ add.value=''; return; }
      if(slugs.indexOf(hit.slug)<0){ if(slugs.length>=3){ alert('3 موبايلات بالكتير.'); } else slugs.push(hit.slug); }
      add.value=''; cmpSet(slugs); load();
    });
    load();
  });

  function load(){
    var need=slugs.filter(function(s){return !phones[s];});
    if(!need.length){ render(); return; }
    Promise.all(need.map(function(s){
      return fetch('data/phones/'+encodeURIComponent(s)+'.json',{cache:'no-cache'}).then(function(r){return r.ok?r.json():null;}).then(function(j){ if(j) phones[s]=j; });
    })).then(function(){
      slugs=slugs.filter(function(s){return phones[s];});
      render();
    });
  }

  function paintSlots(){
    var box=document.getElementById('slots');
    if(!slugs.length){ box.innerHTML='<div style="color:var(--muted);font-size:12.5px">لسه مفيش موبايلات. اختار من اللينك تحت أو من صفحة أي موبايل.</div>'; return; }
    box.innerHTML=slugs.map(function(s){
      var p=phones[s];
      return '<div class="slot"><b>'+esc(p?p.name:s)+'</b><button data-rm="'+esc(s)+'">شيل من المقارنة</button></div>';
    }).join('');
    box.querySelectorAll('[data-rm]').forEach(function(b){
      b.onclick=function(){ var s=b.getAttribute('data-rm'); slugs=slugs.filter(function(x){return x!==s;}); cmpSet(slugs); paintSlots(); render(); };
    });
  }

  function rowsFor(){
    var order=[], map={};
    map['S:السعر']={type:'group',name:'السعر',rows:[]}; order.push('S:السعر');
    map['السعر|السعر في مصر']={type:'row',label:'السعر في مصر',vals:{}}; map['S:السعر'].rows.push('السعر|السعر في مصر'); order.push('السعر|السعر في مصر');
    map['السعر|أسعار بره مصر']={type:'row',label:'أسعار بره مصر',vals:{}}; map['S:السعر'].rows.push('السعر|أسعار بره مصر'); order.push('السعر|أسعار بره مصر');
    map['السعر|آخر تحديث للسعر']={type:'row',label:'آخر تحديث للسعر',vals:{}}; map['S:السعر'].rows.push('السعر|آخر تحديث للسعر'); order.push('السعر|آخر تحديث للسعر');
    slugs.forEach(function(s){
      var p=phones[s]; if(!p) return;
      var eg=(p.price_egp||[]).map(function(e){ return (e.variant? e.variant+' — ':'')+e.amount+' '+e.currency; }).join(' · ');
      var ot=(p.price_other||[]).map(function(e){ return e.amount+' '+e.currency; }).join(' · ');
      map['السعر|السعر في مصر'].vals[s]= eg || 'مفيش سعر مصري منشور';
      map['السعر|أسعار بره مصر'].vals[s]= ot || '—';
      map['السعر|آخر تحديث للسعر'].vals[s]= p.price_updated? p.price_updated.split('-').reverse().join('-') : 'غير مذكور';
    });
    slugs.forEach(function(s){
      var p=phones[s]; if(!p) return;
      p.sections.forEach(function(sec){
        var k='S:'+sec.name;
        if(!map[k]){ map[k]={type:'group',name:sec.name,rows:[]}; order.push(k); }
        sec.fields.forEach(function(f){
          var rk=sec.name+'|'+f.label;
          if(!map[rk]){ map[rk]={type:'row',label:f.label,vals:{}}; map[k].rows.push(rk); order.push(rk); }
          map[rk].vals[s]=f.value;
        });
      });
    });
    return {order:order,map:map};
  }

  function render(){
    paintSlots();
    var area=document.getElementById('cmpArea');
    if(slugs.length<2){
      area.innerHTML='<div class="empty" style="margin-top:12px">اختار موبايلين على الأقل عشان تشوف المقارنة.</div>';
      return;
    }
    var R=rowsFor(), out=[];
    out.push('<div class="onlydiff"><input type="checkbox" id="od"'+(onlyDiff?' checked':'')+'><label for="od">اعرض الاختلافات بس</label></div>');
    out.push('<div class="tscroll"><table class="ctable"><thead><tr><th class="lab">الخاصية</th>');
    slugs.forEach(function(s){ var p=phones[s]; out.push('<th><a href="phone.html?p='+encodeURIComponent(s)+'">'+esc(p.name)+'</a><div style="font-weight:400;color:var(--muted);font-size:11px">'+fmtDate(p.announced)+'</div></th>'); });
    out.push('</tr></thead><tbody>');
    R.order.forEach(function(k){
      var it=R.map[k];
      if(it.type==='group'){ out.push('<tr class="grp"><td colspan="'+(slugs.length+1)+'">'+esc(it.name)+'</td></tr>'); return; }
      var vals=slugs.map(function(s){ return it.vals[s]==null?'—':it.vals[s]; });
      var uniq={}; vals.forEach(function(v){ uniq[v]=1; });
      var diff=Object.keys(uniq).length>1;
      if(onlyDiff && !diff) return;
      out.push('<tr class="'+(diff?'diff':'')+'"><td class="lab">'+esc(it.label)+(diff?'<span class="df">مختلف</span>':'')+'</td>');
      vals.forEach(function(v){ out.push('<td>'+esc(v)+'</td>'); });
      out.push('</tr>');
    });
    out.push('</tbody></table></div>');
    area.innerHTML=out.join('');
    var od=document.getElementById('od');
    od.onchange=function(){ onlyDiff=od.checked; render(); };
    area.classList.remove('fadein'); void area.offsetWidth; area.classList.add('fadein');
  }
})();
