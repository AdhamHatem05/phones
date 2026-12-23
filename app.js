(function(){
  var M=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
  function fd(s){var p=s.split('-');return (+p[2])+' '+M[+p[1]-1]+' '+p[0];}
  function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
  function money(v){return v.price==null?'':(v.price+' '+(v.currency||''));}
  var data=[],photos={},scores={},st={q:'',brand:null,year:null,g5:false,maxp:null,ram:null,stor:null,sort:'new'};
  function img(p){return photos[p.slug]||('data/img/dark/'+p.slug+'.svg');}
  function variants(p){return (p.variants||[]).slice().sort(function(a,b){
      if(a.storage==null&&b.storage==null) return 0;
      if(a.storage==null) return 1; if(b.storage==null) return -1;
      return a.storage-b.storage;});}
  function priced(p){return (p.variants||[]).filter(function(v){return v.price!=null;});}
  function startPrice(p){var v=priced(p); return v.length?Math.min.apply(null,v.map(function(x){return x.price;})):null;}
  function label(v){var s='';if(v.storage) s+=(v.storage>=1024?(v.storage/1024)+' تيرا':v.storage+' جيجا');if(v.ram) s+=(s?' / ':'')+v.ram+' رام';return s||'النسخة';}
  function match(p){
    if(st.q && (p.name+' '+p.brand).toLowerCase().indexOf(st.q.toLowerCase())<0) return false;
    if(st.brand && p.brand!==st.brand) return false;
    if(st.year && p.announced.slice(0,4)!==st.year) return false;
    if(st.g5 && !p.fiveg) return false;
    if(st.maxp!=null && (startPrice(p)==null || startPrice(p)>st.maxp)) return false;
    var vs=p.variants||[];
    if(st.ram && !vs.some(function(v){return v.ram===st.ram;})) return false;
    if(st.stor && !vs.some(function(v){return v.storage===st.stor;})) return false;
    return true;
  }
  function card(p){
    var vs=variants(p), rows=vs.slice(0,3).map(function(v){
      return '<div class="v"><span>'+esc(label(v))+'</span>'+(v.price!=null?'<b class="num">'+money(v)+'</b>':'<b class="na">—</b>')+'</div>';}).join('');
    if(vs.length>3) rows+='<div class="v more">+ '+(vs.length-3)+' نسخة تانية</div>';
    var meta=[];
    if(p.screen_inch) meta.push(p.screen_inch+' بوصة');
    if(p.chipset_short) meta.push(p.chipset_short);
    if(p.battery_mah) meta.push(p.battery_mah+' مللي');
    var sc=scores[p.slug];
    return '<article class="item">'
      +'<a class="cover" href="phone.html?p='+encodeURIComponent(p.slug)+'"><img src="'+img(p)+'" alt="'+esc(p.name)+'" loading="lazy"></a>'
      +'<a class="title" href="phone.html?p='+encodeURIComponent(p.slug)+'">'+esc(p.name)+'</a>'
      +'<div class="meta">'+esc(meta.join(' · '))+'</div>'
      +'<div class="vers">'+(rows||'<div class="v"><span>النسخة</span><b class="na">مفيش سعر</b></div>')+'</div>'
      +'<div class="foot"><span>'+esc(p.brand)+'</span>'+(p.fiveg?'<span class="g5">5G</span>':'')
      +(sc!=null?'<span class="sc num" title="تقييم الموقع">'+sc.toFixed(1)+'<i>/10</i></span>':'')+'<span class="yr">'+fd(p.announced)+'</span></div>'
      +'</article>';
  }
  var newestSlugs=[];
  function render(){
    var rows=data.filter(match);
    if(st.sort==='new' && !st.q && !st.brand && !st.year && !st.g5 && st.maxp==null && !st.ram && !st.stor){
      rows=rows.filter(function(p){return newestSlugs.indexOf(p.slug)<0;});
    }
    rows.sort(function(x,y){
      if(st.sort==='cheap'){var a=startPrice(x),b=startPrice(y);if(a==null)return 1;if(b==null)return -1;return a-b;}
      if(st.sort==='exp'){var c=startPrice(x),d=startPrice(y);if(c==null)return 1;if(d==null)return -1;return d-c;}
      if(st.sort==='score'){var e=scores[x.slug]||0,f=scores[y.slug]||0;return f-e;}
      if(st.sort==='az') return x.name.localeCompare(y.name,'ar');
      return (y.announced||'').localeCompare(x.announced||'');
    });
    document.getElementById('cnt').textContent=rows.length+' من '+data.length;
    var filtering=!!(st.q||st.brand||st.year||st.g5||st.maxp!=null||st.ram||st.stor);
    var nw=document.querySelector('.sec-new');
    if(nw) nw.style.display=filtering?'none':'';
    document.getElementById('list').innerHTML=rows.map(card).join('');
  }
  function sideList(id,items,key){
    var host=document.getElementById(id);
    host.innerHTML=items.map(function(it){
      return '<a href="#" data-k="'+esc(it.k)+'">'+esc(it.t)+'<span>'+it.n+'</span></a>';
    }).join('');
    Array.prototype.forEach.call(host.querySelectorAll('a'),function(a){
      a.onclick=function(e){e.preventDefault();var k=a.getAttribute('data-k');
        st[key]=(st[key]===k)?null:k; sync(); render();};
    });
  }
  function sync(){
    Array.prototype.forEach.call(document.querySelectorAll('.side a'),function(a){
      var k=a.getAttribute('data-k');
      a.classList.toggle('on', st.brand===k||st.year===k||String(st.ram)===k||String(st.stor)===k||k==='g5'&&st.g5||k==='p10'&&st.maxp===10000||k==='p20'&&st.maxp===20000||k==='p40'&&st.maxp===40000);
    });
  }
  function buildSide(){
    var bc={},yc={},rc={},sc={};
    data.forEach(function(p){
      bc[p.brand]=(bc[p.brand]||0)+1; yc[p.announced.slice(0,4)]=(yc[p.announced.slice(0,4)]||0)+1;
      (p.variants||[]).forEach(function(v){ if(v.ram) rc[v.ram]=(rc[v.ram]||0)+1; if(v.storage) sc[v.storage]=(sc[v.storage]||0)+1; });
    });
    sideList('brandList',Object.keys(bc).sort(function(a,b){return bc[b]-bc[a];}).map(function(k){return {k:k,t:k,n:bc[k]};}),'brand');
    sideList('yearList',Object.keys(yc).sort().map(function(k){return {k:k,t:k,n:yc[k]};}),'year');
    sideList('ramList',Object.keys(rc).map(Number).sort(function(a,b){return a-b;}).map(function(k){return {k:String(k),t:k+' جيجا',n:rc[k]};}),'ram');
    sideList('storList',Object.keys(sc).map(Number).sort(function(a,b){return a-b;}).map(function(k){return {k:String(k),t:(k>=1024?(k/1024)+' تيرا':k+' جيجا'),n:sc[k]};}),'stor');
    var net=document.getElementById('netList');
    net.innerHTML='<a href="#" data-k="g5">يدعم 5G<span>'+data.filter(function(p){return p.fiveg;}).length+'</span></a>';
    net.querySelector('a').onclick=function(e){e.preventDefault();st.g5=!st.g5;sync();render();};
    var pr=document.getElementById('priceList');
    pr.innerHTML=[[10000,'أقل من 10 آلاف','p10'],[20000,'أقل من 20 ألف','p20'],[40000,'أقل من 40 ألف','p40']].map(function(t){
      return '<a href="#" data-k="'+t[2]+'">'+t[1]+'</a>';}).join('');
    Array.prototype.forEach.call(pr.querySelectorAll('a'),function(a){
      a.onclick=function(e){e.preventDefault();var k=a.getAttribute('data-k');var v={p10:10000,p20:20000,p40:40000}[k];
        st.maxp=(st.maxp===v)?null:v; sync(); render();};
    });
  }
  fetch('data/meta.json').then(function(r){return r.json();}).then(function(m){
    document.getElementById('topMeta').textContent=m.count+' موبايل · أسعار '+fd(m.read_date);
    var rd=document.getElementById('readDate'); if(rd) rd.textContent=fd(m.read_date);
    return fetch('data/index.json');
  }).then(function(r){return r.json();}).then(function(d){
    data=d;
    return fetch('data/photos.json').then(function(r){return r.json();}).catch(function(){return {};});
  }).then(function(ph){
    photos=ph||{};
    return fetch('data/reviews.json').then(function(r){return r.json();}).then(function(rv){
      var rs=(rv&&rv.reviews)||{};
      Object.keys(rs).forEach(function(k){ scores[k]=rs[k].score; });
    }).catch(function(){});
  }).then(function(){
    buildSide(); render();
    var fb=document.getElementById('fbtn');
    if(fb) fb.onclick=function(){document.querySelector('.side').classList.toggle('open');};
    var qEl=document.getElementById('q'), sForm=document.getElementById('sform');
    function setUrl(){
      try{
        var u=new URL(location.href);
        if(st.q) u.searchParams.set('q',st.q); else u.searchParams.delete('q');
        history.replaceState(null,'',u.pathname+(u.search||''));
      }catch(e){}
    }
    function runSearch(){
      st.q=(qEl.value||'').trim(); render(); setUrl();
      if(qEl.blur) qEl.blur();
    }
    var q0=new URLSearchParams(location.search).get('q');
    if(q0){ st.q=q0.trim(); qEl.value=st.q; }
    qEl.addEventListener('input',function(e){st.q=e.target.value.trim();render();setUrl();});
    qEl.addEventListener('keydown',function(e){ if(e.key==='Enter'||e.keyCode===13){ e.preventDefault(); runSearch(); } });
    if(sForm) sForm.addEventListener('submit',function(e){ e.preventDefault(); runSearch(); });
    document.getElementById('sort').addEventListener('change',function(e){st.sort=e.target.value;render();});
    document.getElementById('reset').onclick=function(){st={q:'',brand:null,year:null,g5:false,maxp:null,ram:null,stor:null,sort:'new'};
      document.getElementById('q').value=''; document.getElementById('sort').value='new'; setUrl(); sync(); render();};
    var last=data.map(function(p){return p.announced;}).sort().pop().slice(0,7);
    var newest=data.filter(function(p){return p.announced.slice(0,7)===last;});
    document.getElementById('newSub').textContent=newest.length?('أعلنوا في '+M[+last.slice(5,7)-1]+' '+last.slice(0,4)):'';
    var nw=(newest.length>=3?newest:data.slice().sort(function(a,b){return b.announced.localeCompare(a.announced);})).slice(0,6);
    newestSlugs=nw.map(function(p){return p.slug;});
    document.getElementById('newGrid').innerHTML=nw.map(card).join('');
    render();
  });
})();
