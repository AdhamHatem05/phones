(function(){
  var MONTHS=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
  function fmtDate(s){ if(!s) return ''; var p=s.split('-'); return (+p[2])+' '+MONTHS[+p[1]-1]+' '+p[0]; }
  function money(a,c){ return a==null?'':(a+' '+(c||'')); }
  function esc(s){ return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];}); }
  function cmpGet(){ try{ return JSON.parse(localStorage.getItem('cmp')||'[]'); }catch(e){ return []; } }
  function cmpSet(v){ localStorage.setItem('cmp',JSON.stringify(v)); }

  var data=[], meta={};
  var state={q:'',brands:{},years:{},g5:false,min:null,max:null,nop:false,ram:{},stor:{},sort:'new',brand:null};

  function passes(p){
    if(state.q){ var q=state.q.toLowerCase(); if((p.name+' '+p.brand).toLowerCase().indexOf(q)<0) return false; }
    if(state.brand && p.brand!==state.brand) return false;
    var bs=Object.keys(state.brands).filter(function(k){return state.brands[k];});
    if(bs.length && bs.indexOf(p.brand)<0) return false;
    var ys=Object.keys(state.years).filter(function(k){return state.years[k];});
    if(ys.length && ys.indexOf(p.announced.slice(0,4))<0) return false;
    if(state.g5 && !p.fiveg) return false;
    if(state.min!=null||state.max!=null){
      if(p.price==null) return false;
      if(state.min!=null && p.price<state.min) return false;
      if(state.max!=null && p.price>state.max) return false;
    }
    if(state.nop && p.price!=null) return false;
    var rs=Object.keys(state.ram).filter(function(k){return state.ram[k];});
    if(rs.length && rs.indexOf(String(p.ram_gb))<0) return false;
    var ss=Object.keys(state.stor).filter(function(k){return state.stor[k];});
    if(ss.length && ss.indexOf(String(p.storage_gb))<0) return false;
    return true;
  }

  function sortList(a){
    var s=state.sort;
    a.sort(function(x,y){
      if(s==='cheap'||s==='exp'){
        if(x.price==null&&y.price==null) return x.name.localeCompare(y.name,'ar');
        if(x.price==null) return 1; if(y.price==null) return -1;
        return s==='cheap'? x.price-y.price : y.price-x.price;
      }
      if(s==='az') return x.name.localeCompare(y.name,'ar');
      return (y.announced||'').localeCompare(x.announced||'') || x.name.localeCompare(y.name,'ar');
    });
    return a;
  }

  function rowHTML(p){
    var ck = cmpGet().indexOf(p.slug)>=0?' checked':'';
    var screen=(p.screen_inch? p.screen_inch+' بوصة':'—');
    var mob=[];
    if(p.chipset_short) mob.push(p.chipset_short);
    if(p.ram_gb) mob.push(p.ram_gb+'/'+(p.storage_gb||'?')+' جيجا');
    if(p.battery_mah) mob.push(p.battery_mah+' مللي');
    return '<div class="row" data-slug="'+p.slug+'">'
      +'<div class="pickcell"><input type="checkbox" class="pickbox" data-slug="'+p.slug+'"'+ck+' aria-label="ضيف '+esc(p.name)+' للمقارنة"></div>'
      +'<div><a class="nm" href="phone.html?p='+encodeURIComponent(p.slug)+'">'+esc(p.name)+'</a>'
      +'<span class="br">'+esc(p.brand)+' · '+fmtDate(p.announced)+' '+(p.fiveg?'<span class="tag g5">5G</span>':'')+'</span>'
      +'<span class="mobspec">'+esc(mob.join(' · '))+'</span></div>'
      +'<div class="c2"><span class="num">'+screen+'</span><span class="sub2">'+esc(p.screen_type||'')+'</span></div>'
      +'<div class="c3">'+esc(p.chipset_short||'—')+'</div>'
      +'<div class="c4 num">'+(p.ram_gb? p.ram_gb+'/'+(p.storage_gb||'?')+' جيجا':'—')+'</div>'
      +'<div class="c5 num">'+(p.battery_mah? p.battery_mah+' مللي'+(p.charge_w?' · '+p.charge_w+' واط':''):'—')+'</div>'
      +'<div class="c6 num">'+(p.main_cam_mp? p.main_cam_mp+' ميجا':'—')+'</div>'
      +(p.price!=null ? '<div class="pr num">'+money(p.price,p.cur)+'</div>' : '<div class="pr none">مفيش سعر مصري</div>')
      +'</div>';
  }

  function render(){
    var list=document.getElementById('list');
    var rows=sortList(data.filter(passes));
    document.getElementById('cnt').textContent=rows.length+' من '+data.length+' موبايل';
    var head='<div class="row head"><div></div><div>الموبايل</div><div class="c2">الشاشة</div><div class="c3">المعالج</div><div class="c4">الذاكرة</div><div class="c5">البطارية</div><div class="c6">الكاميرا</div><div>السعر</div></div>';
    list.innerHTML = rows.length? head + rows.map(rowHTML).join('') : '';
    document.getElementById('empty').hidden = rows.length>0;
    list.style.display = rows.length? 'block':'none';
    var i=0;
    Array.prototype.forEach.call(list.querySelectorAll('.row'),function(r){
      if(r.classList.contains('head')) return;
      r.style.animationDelay=Math.min(i,14)*9+'ms'; i++;
    });
    bindPick(); bindRowNav();
  }

  function bindRowNav(){
    Array.prototype.forEach.call(document.querySelectorAll('.row:not(.head)'),function(r){
      r.style.cursor='pointer';
      r.addEventListener('click',function(e){
        if(e.target.closest('input')||e.target.closest('a')) return;
        var s=r.getAttribute('data-slug'); if(s) location.href='phone.html?p='+encodeURIComponent(s);
      });
    });
  }

  function bindPick(){
    Array.prototype.forEach.call(document.querySelectorAll('.pickbox'),function(b){
      b.addEventListener('change',function(){
        var cur=cmpGet(), s=b.getAttribute('data-slug'), i=cur.indexOf(s);
        if(b.checked){ if(i<0){ if(cur.length>=3){ b.checked=false; alert('المقارنة بتشيل 3 موبايلات بالكتير.'); return; } cur.push(s);} }
        else if(i>=0) cur.splice(i,1);
        cmpSet(cur); paintCmp();
      });
    });
  }

  function paintCmp(){
    var cur=cmpGet(), bar=document.getElementById('cmpbar');
    if(!cur.length){ bar.hidden=true; return; }
    bar.hidden=false;
    var names=cur.map(function(s){ var p=data.filter(function(x){return x.slug===s;})[0]; return p?('<b>'+esc(p.name)+'</b>'):''; }).join(' · ');
    document.getElementById('cmpNames').innerHTML='في المقارنة: '+names;
    document.getElementById('cmpGo').onclick=function(){ location.href='compare.html?p='+cur.join(','); };
    document.getElementById('cmpClear').onclick=function(){ cmpSet([]); paintCmp(); Array.prototype.forEach.call(document.querySelectorAll('.pickbox'),function(b){b.checked=false;}); };
  }

  function fillBrandFilter(){
    var counts={}; data.forEach(function(p){ counts[p.brand]=(counts[p.brand]||0)+1; });
    var keys=Object.keys(counts).sort(function(a,b){return counts[b]-counts[a];});
    document.getElementById('brandFilter').innerHTML=keys.map(function(k){
      return '<label class="frow"><input type="checkbox" data-brand="'+esc(k)+'"> '+esc(k)+'<span class="n">'+counts[k]+'</span></label>';
    }).join('');
    Array.prototype.forEach.call(document.querySelectorAll('[data-brand]'),function(cb){
      cb.addEventListener('change',function(){ state.brands[cb.getAttribute('data-brand')]=cb.checked; state.brand=null; paintStrip(); render(); });
    });
    var strip=document.getElementById('brandStrip');
    strip.innerHTML=keys.map(function(k){ return '<a href="#" data-b="'+esc(k)+'"><b>'+esc(k)+'</b><span>'+counts[k]+'</span></a>'; }).join('');
    Array.prototype.forEach.call(strip.querySelectorAll('a'),function(a){
      a.addEventListener('click',function(e){ e.preventDefault(); var b=a.getAttribute('data-b');
        state.brand = (state.brand!==b)? b : null; paintStrip(); render();
      });
    });
    paintStrip();
  }
  function paintStrip(){
    Array.prototype.forEach.call(document.querySelectorAll('#brandStrip a'),function(a){
      a.classList.toggle('on', a.getAttribute('data-b')===state.brand);
    });
  }

  function fillSimple(id,key,store){
    var counts={}; data.forEach(function(p){ var v=p[key]; if(v!=null) counts[v]=(counts[v]||0)+1; });
    var keys=Object.keys(counts).map(Number).sort(function(a,b){return a-b;});
    document.getElementById(id).innerHTML=keys.map(function(k){
      var lab = key==='ram_gb'? k+' جيجا' : (k>=1024? (k/1024)+' تيرا' : k+' جيجا');
      return '<label class="frow"><input type="checkbox" data-'+key+'="'+k+'"> '+lab+'<span class="n">'+counts[k]+'</span></label>';
    }).join('');
    Array.prototype.forEach.call(document.querySelectorAll('[data-'+key+']'),function(cb){
      cb.addEventListener('change',function(){ state[store][cb.getAttribute('data-'+key)]=cb.checked; render(); });
    });
  }

  function initFilters(){
    document.getElementById('q').addEventListener('input',function(e){ state.q=e.target.value.trim(); render(); });
    document.getElementById('f5g').addEventListener('change',function(e){ state.g5=e.target.checked; render(); });
    document.getElementById('fnop').addEventListener('change',function(e){ state.nop=e.target.checked; render(); });
    document.getElementById('pmin').addEventListener('input',function(e){ state.min=e.target.value?+e.target.value:null; render(); });
    document.getElementById('pmax').addEventListener('input',function(e){ state.max=e.target.value?+e.target.value:null; render(); });
    document.getElementById('sort').addEventListener('change',function(e){ state.sort=e.target.value; render(); });
    var qp=document.getElementById('quickPrice');
    [[null,10000,'أقل من 10 آلاف'],[10000,20000,'من 10 لـ 20 ألف'],[20000,40000,'من 20 لـ 40 ألف'],[40000,null,'فوق 40 ألف']].forEach(function(t){
      var b=document.createElement('button'); b.textContent=t[2];
      b.onclick=function(){ state.min=t[0]; state.max=t[1]; document.getElementById('pmin').value=t[0]||''; document.getElementById('pmax').value=t[1]||''; render(); };
      qp.appendChild(b);
    });
    document.getElementById('reset').onclick=function(){
      state={q:'',brands:{},years:{},g5:false,min:null,max:null,nop:false,ram:{},stor:{},sort:'new',brand:null};
      Array.prototype.forEach.call(document.querySelectorAll('input[type=checkbox]'),function(c){ if(c.id!=='f5g'&&c.id!=='fnop') c.checked=false; });
      document.getElementById('f5g').checked=false; document.getElementById('fnop').checked=false;
      document.getElementById('q').value=''; document.getElementById('pmin').value=''; document.getElementById('pmax').value='';
      document.getElementById('sort').value='new'; paintStrip(); render();
    };
    var tf=document.getElementById('toggleFilters');
    var panel=document.getElementById('filters');
    if(tf) tf.onclick=function(){
      var hidden=panel.classList.toggle('hide');
      tf.textContent=hidden?'الفلاتر':'اقفل الفلاتر';
      if(!hidden) panel.scrollIntoView({block:'start',behavior:'smooth'});
    };
  }

  function years(){
    var c={}; data.forEach(function(p){ var y=p.announced.slice(0,4); c[y]=(c[y]||0)+1; });
    document.getElementById('yearFilter').innerHTML=Object.keys(c).sort().map(function(y){
      return '<label class="frow"><input type="checkbox" data-year="'+y+'"> '+y+'<span class="n">'+c[y]+'</span></label>';
    }).join('');
    Array.prototype.forEach.call(document.querySelectorAll('[data-year]'),function(cb){
      cb.addEventListener('change',function(){ state.years[cb.getAttribute('data-year')]=cb.checked; render(); });
    });
  }

  function newRow(){
    var dates=data.map(function(p){return p.announced;}).sort();
    var last=dates[dates.length-1], month=last.slice(0,7);
    var thisMonth=data.filter(function(p){return p.announced.slice(0,7)===month;});
    var items,title,sub;
    if(thisMonth.length>=3){
      items=thisMonth.sort(function(a,b){return b.announced.localeCompare(a.announced);}).slice(0,8);
      title='جديد '+MONTHS[+month.slice(5,7)-1]+' '+month.slice(0,4);
      sub=thisMonth.length+' موبايل أعلنوا الشهر ده';
    } else {
      items=data.slice().sort(function(a,b){return b.announced.localeCompare(a.announced);}).slice(0,8);
      title='أحدث الإضافات';
      sub='آخر 8 موبايلات أضافهم المصدر (آخرهم '+MONTHS[+month.slice(5,7)-1]+' '+month.slice(0,4)+')';
    }
    document.getElementById('newTitle').textContent=title;
    document.getElementById('newSub').textContent=sub;
    document.getElementById('newRow').innerHTML=items.map(function(p){
      return '<div class="ncard"><a class="nm" href="phone.html?p='+encodeURIComponent(p.slug)+'">'+esc(p.name)+'</a>'
        +'<span class="sp">'+esc(p.chipset_short||'')+(p.ram_gb?' · '+p.ram_gb+'/'+p.storage_gb+' جيجا':'')+'</span>'
        +'<div class="pr num">'+(p.price!=null? money(p.price,p.cur) : '<span style="color:var(--warn);font-weight:400;font-size:11.5px">مفيش سعر مصري</span>')
        +'<small style="display:block;font-weight:400;color:var(--muted);font-size:11px">'+fmtDate(p.announced)+'</small></div></div>';
    }).join('');
  }

  initFilters();

  fetch('data/meta.json').then(function(r){return r.json();}).then(function(m){
    meta=m;
    document.getElementById('topMeta').textContent=m.count+' موبايل · الأسعار مقروءة في '+fmtDate(m.read_date);
    document.getElementById('readDate').textContent=fmtDate(m.read_date);
    return fetch('data/index.json');
  }).then(function(r){return r.json();}).then(function(d){
    data=d;
    fillBrandFilter(); years(); fillSimple('ramFilter','ram_gb','ram'); fillSimple('storFilter','storage_gb','stor');
    newRow(); render(); paintCmp();
    if(window.innerWidth<900){ document.getElementById('filters').classList.add('hide'); }
  });
})();
