/* الصفحة الرئيسية: الواجهة + أحدث الإضافات + الكتالوج الكامل + أقسام السنين والموديلات */
(function(){
  var st={q:'',brand:null,g5:false,maxp:null,ram:null,stor:null,sort:'new'};
  function $(id){return document.getElementById(id);}
  function esc(s){return DL.esc(s);}
  function match(p){
    if(st.q && (p.name+' '+p.brand).toLowerCase().indexOf(st.q.toLowerCase())<0) return false;
    if(st.brand && p.brand!==st.brand) return false;
    if(st.g5 && !p.fiveg) return false;
    if(st.maxp!=null && (DL.startPrice(p)==null || DL.startPrice(p)>st.maxp)) return false;
    var vs=p.variants||[];
    if(st.ram && !vs.some(function(v){return v.ram===st.ram;})) return false;
    if(st.stor && !vs.some(function(v){return v.storage===st.stor;})) return false;
    return true;
  }
  function filtering(){return !!(st.q||st.brand||st.g5||st.maxp!=null||st.ram||st.stor);}
  function byNew(a,b){return (b.announced||'').localeCompare(a.announced||'');}
  function sortRows(rows){
    rows=rows.slice();
    rows.sort(function(x,y){
      if(st.sort==='cheap'){var a=DL.startPrice(x),b=DL.startPrice(y);if(a==null)return 1;if(b==null)return -1;return a-b;}
      if(st.sort==='exp'){var c=DL.startPrice(x),d=DL.startPrice(y);if(c==null)return 1;if(d==null)return -1;return d-c;}
      if(st.sort==='score'){var e=DL.score(x)||0,f=DL.score(y)||0;return f-e;}
      if(st.sort==='az') return x.name.localeCompare(y.name,'ar');
      return byNew(x,y);
    });
    return rows;
  }

  /* ---------- العنوان والفهرس السريع ---------- */
  function buildMast(){
    var brands={};DL.data.forEach(function(p){brands[p.brand]=1;});
    var priced=DL.data.filter(function(p){return DL.startPrice(p)!=null;}).length;
    var years=DL.stats(DL.data).years;
    var n=$('mastN'); if(n) n.textContent=DL.data.length;
    var b=$('mastB'); if(b) b.textContent=Object.keys(brands).length;
    var sub=$('mastSub');
    if(sub) sub.innerHTML='من '+esc(DL.ym(years[0]+'-01'))+' لآخر '+esc(DL.ym(years[years.length-1]+'-12'))
      +' · <b>'+priced+'</b> موبايل بسعر مصري منشور، والباقي بمواصفاته'
      +(DL.coming.length?' · <b>'+DL.coming.length+'</b> موبايلات في سكشن «قادم» لسه ما نزلتش':'')
      +' · الأسعار من موبيزل، آخر قراءة <b>'+DL.fd(DL.meta.read_date)+'</b>';
  }

  /* ---------- الواجهة: 3 مختارات مختلفة الحجم ---------- */
  function frontCard(x){
    var p=x.p, sc=DL.score(p), ps=DL.priceStr(p), rv=DL.reviews[p.slug]||{};
    var pro=(rv.pros&&rv.pros[0])||'';
    var specs=[];
    if(p.screen_type||p.screen_inch) specs.push(((p.screen_type||'')+(p.screen_inch?' '+p.screen_inch+'″':'')).trim());
    if(p.chipset_short) specs.push(p.chipset_short);
    if(p.battery_mah) specs.push(p.battery_mah+' مللي');
    var href='p/'+encodeURIComponent(p.slug)+'/';
    return '<article class="fcard'+(x.lead?' f-lead':'')+'">'
      +'<a class="fimg" href="'+href+'" tabindex="-1" aria-hidden="true"><img src="'+DL.img(p)+'" alt="" loading="lazy"></a>'
      +'<div class="fbody">'
        +'<span class="kick">'+esc(x.label)+'</span>'
        +'<a class="fname" href="'+href+'">'+esc(p.name)+'</a>'
        +'<div class="fspec">'+esc(specs.join(' · '))+'</div>'
        +(pro?'<div class="fpro">'+esc(pro)+'</div>':'')
        +'<div class="fmeta">'
          +(ps?'<span class="fprice"><i>من</i> '+esc(ps)+'</span>':'<span class="fprice na">مفيش سعر منشور</span>')
          +(sc!=null?'<span class="fsc num">'+sc.toFixed(1)+'<i>/10</i></span>':'')
          +(p.fiveg?'<span class="ftag">5G</span>':'')
        +'</div>'
      +'</div></article>';
  }
  function buildFront(){
    var all=DL.data.slice();
    var picks=[],used={};
    function add(p,label,lead){
      if(!p||used[p.slug]||picks.length>=3) return;
      used[p.slug]=1; picks.push({p:p,label:label,lead:!!lead});
    }
    var newest=all.slice().sort(byNew)[0];
    add(newest,'أحدث إضافة',true);
    var rated=all.filter(function(p){return DL.score(p)!=null;}).sort(function(a,b){return DL.score(b)-DL.score(a);});
    add(rated[0],'أعلى تقييم');
    var priced=all.filter(function(p){return DL.startPrice(p)!=null;}).sort(function(a,b){return DL.startPrice(a)-DL.startPrice(b);});
    add(priced[0],'أرخص سعر');
    /* لو حصل تكرار في المختارات، نكمّل من الأعلى تقييماً */
    for(var i=0;picks.length<3&&i<rated.length;i++) add(rated[i],'تقييم عالي');
    if(!picks.length){ if($('front')) $('front').style.display='none'; return; }
    $('frontGrid').innerHTML=picks.map(frontCard).join('');
    var sub=$('frontSub');
    if(sub) sub.textContent='3 موبايلات تبدأ بيهم: الأحدث، الأعلى تقييماً، والأرخص';
  }

  /* ---------- أقسام السنين ---------- */
  function buildYears(){
    var y={};
    DL.data.forEach(function(p){var k=p.announced.slice(0,4);(y[k]=y[k]||[]).push(p);});
    var keys=Object.keys(y).sort().reverse();
    var head='<div class="sechead"><h2>حسب سنة الإعلان</h2><span class="sub">'+keys.length+' سنة · '+DL.data.length+' موبايل</span></div>';
    $('years').innerHTML=head+keys.map(function(k){
      var list=y[k].slice().sort(byNew), prev=list.slice(0,6), s=DL.stats(list);
      return '<div class="yrsec">'
        +'<div class="yrh"><h3>'+k+'</h3><span class="s">'+list.length+' موبايل · '+s.g5+' بدعم 5G'
          +(s.min!=null?' · من '+DL.n(s.min)+' جنية':'')+' · '+s.fams+' عيلة</span>'
        +'<a class="more" href="year/'+k+'/">صفحة '+k+' ←</a></div>'
        +'<div class="grid">'+prev.map(function(p){return DL.card(p);}).join('')+'</div>'
        +(list.length>prev.length?'<a class="yrf" href="year/'+k+'/">باقي '+(list.length-prev.length)+' موبايل في '+k+' — شوف كل '+k+' ←</a>':'')
        +'</div>';
    }).join('');
  }

  /* ---------- أقسام الموديلات ---------- */
  function famRow(p){
    var sc=DL.score(p), ps=DL.priceStr(p);
    return '<a class="frow" href="p/'+encodeURIComponent(p.slug)+'/">'
      +'<img src="'+DL.img(p)+'" alt="" loading="lazy">'
      +'<span class="fn">'+esc(p.name)+'</span>'
      +'<span class="fp num">'+(ps||'—')+'</span>'
      +'<span class="fsc num'+(sc==null?' off':'')+'">'+(sc==null?'—':sc.toFixed(1))+'</span>'
      +'</a>';
  }
  function buildFamilies(){
    var inFam=DL.data.filter(function(p){return p.fam;}).length;
    var head='<div class="sechead"><h2>حسب الموديل</h2><span class="sub">'+DL.families.length+' عيلة · '+inFam+' موبايل · الباقي موديلات مفردة</span></div>';
    $('fams').innerHTML=head+'<div class="famgrid">'+DL.families.map(function(f){
      var list=DL.data.filter(function(p){return p.fam===f.slug;}).sort(byNew), prev=list.slice(0,3);
      var rest=list.length-prev.length;
      return '<div class="famcard">'
        +'<div class="famh"><h3><a href="family/'+f.slug+'/">'+esc(f.name)+'</a></h3>'
        +'<span class="n">'+f.count+' موبايل · '+esc(f.brand)+'</span></div>'
        +prev.map(famRow).join('')
        +'<a class="famf" href="family/'+f.slug+'/">'+(rest>0?'باقي '+rest+' موديل — ':'')+'صفحة '+esc(f.name)+' ←</a>'
        +'</div>';
    }).join('')+'</div>';
  }

  /* ---------- أحدث الإضافات ---------- */
  function buildNewest(){
    var last=DL.data.map(function(p){return p.announced;}).sort().pop().slice(0,7);
    var newest=DL.data.filter(function(p){return p.announced.slice(0,7)===last;});
    var nw=(newest.length>=3?newest:DL.data.slice().sort(byNew)).slice(0,6);
    $('newSub').textContent=newest.length?('أعلنوا في '+DL.ym(last)+' · آخر '+nw.length+' موديل'):'';
    $('newGrid').innerHTML=nw.map(function(p){
      var sc=DL.score(p), ps=DL.priceStr(p);
      return '<a class="nrow" href="p/'+encodeURIComponent(p.slug)+'/">'
        +'<img src="'+DL.img(p)+'" alt="" loading="lazy">'
        +'<span class="fn">'+esc(p.name)+'<i>'+esc(p.brand)+' · '+DL.fd(p.announced)+'</i></span>'
        +'<span class="fp num">'+(ps||'—')+'</span>'
        +'<span class="fsc num'+(sc==null?' off':'')+'">'+(sc==null?'—':sc.toFixed(1))+'</span>'
        +'</a>';
    }).join('');
  }

  /* ---------- سكشن «قادم»: موبايلات لسه ما اتعلهنش رسميًا ---------- */
  function buildComing(){
    var host=$('comingGrid'); if(!host) return;
    if(!DL.coming.length){ var sec=$('coming'); if(sec) sec.style.display='none'; return; }
    host.innerHTML=DL.coming.map(function(p){return DL.comingCard(p);}).join('');
    var sub=$('comingSub');
    if(sub) sub.textContent=DL.coming.length+' موبايل · مواصفات من تسريبات بمصادرها · مفيش أسعار مخترعة';
  }

  /* ---------- الفلترة ---------- */
  function render(){
    var f=filtering();
    ['mast','front','coming','secNew','years','fams','allsec'].forEach(function(id){var n=$(id);if(n) n.style.display=f?'none':'';});
    $('results').style.display=f?'':'none';
    var rows=sortRows(DL.data.filter(match));
    if(f){
      $('rcnt').textContent=rows.length+' من '+DL.data.length+' موبايل';
      $('rlist').innerHTML=rows.map(function(p){return DL.card(p);}).join('');
      $('rnone').style.display=rows.length?'none':'';
    } else {
      $('list').innerHTML=rows.map(function(p){return DL.card(p);}).join('');
      $('cnt').textContent=rows.length+' موبايل · مرتبة بالأحدث';
    }
    var rs=$('rsort'); if(rs) rs.value=st.sort;
    var s=$('sort'); if(s) s.value=st.sort;
  }
  function setUrl(){
    try{
      var u=new URL(location.href);
      if(st.q) u.searchParams.set('q',st.q); else u.searchParams.delete('q');
      history.replaceState(null,'',u.pathname+(u.search||''));
    }catch(e){}
  }
  function runSearch(){
    var qEl=$('q');
    st.q=(qEl.value||'').trim(); render(); setUrl();
    if(qEl.blur) qEl.blur();
  }

  /* ---------- الشريط الجانبي ---------- */
  function sideList(id,items,key){
    var host=$(id);
    host.innerHTML=items.map(function(it){
      return '<a href="#" data-k="'+esc(it.k)+'">'+esc(it.t)+'<span>'+it.n+'</span></a>';
    }).join('');
    Array.prototype.forEach.call(host.querySelectorAll('a'),function(a){
      a.onclick=function(e){e.preventDefault();var k=a.getAttribute('data-k');
        st[key]=(st[key]===k)?null:k; sync(); render();};
    });
  }
  function linkList(id,items){
    $(id).innerHTML=items.map(function(it){
      return '<a href="'+it.href+'">'+esc(it.t)+'<span>'+it.n+'</span></a>';
    }).join('');
  }
  function sync(){
    Array.prototype.forEach.call(document.querySelectorAll('.side a'),function(a){
      var k=a.getAttribute('data-k');
      if(!k) return;
      a.classList.toggle('on', st.brand===k||String(st.ram)===k||String(st.stor)===k||k==='g5'&&st.g5||k==='p10'&&st.maxp===10000||k==='p20'&&st.maxp===20000||k==='p40'&&st.maxp===40000);
    });
  }
  function buildSide(){
    var bc={},rc={},sc={};
    DL.data.forEach(function(p){
      bc[p.brand]=(bc[p.brand]||0)+1;
      (p.variants||[]).forEach(function(v){ if(v.ram) rc[v.ram]=(rc[v.ram]||0)+1; if(v.storage) sc[v.storage]=(sc[v.storage]||0)+1; });
    });
    sideList('brandList',Object.keys(bc).sort(function(a,b){return bc[b]-bc[a];}).map(function(k){return {k:k,t:k,n:bc[k]};}),'brand');
    var topFams=DL.families.slice(0,8).map(function(f){return {href:'family/'+f.slug+'/',t:f.name,n:f.count};});
    if(DL.families.length>8) topFams.push({href:'#fams',t:'كل العائلات ('+DL.families.length+')',n:''});
    linkList('famList',topFams);
    var yc={};DL.data.forEach(function(p){var y=p.announced.slice(0,4);yc[y]=(yc[y]||0)+1;});
    linkList('yearList',Object.keys(yc).sort().reverse().map(function(k){return {href:'year/'+k+'/',t:k,n:yc[k]};}));
    sideList('ramList',Object.keys(rc).map(Number).sort(function(a,b){return a-b;}).map(function(k){return {k:String(k),t:k+' جيجا',n:rc[k]};}),'ram');
    sideList('storList',Object.keys(sc).map(Number).sort(function(a,b){return a-b;}).map(function(k){return {k:String(k),t:(k>=1024?(k/1024)+' تيرا':k+' جيجا'),n:sc[k]};}),'stor');
    var net=$('netList');
    net.innerHTML='<a href="#" data-k="g5">يدعم 5G<span>'+DL.data.filter(function(p){return p.fiveg;}).length+'</span></a>';
    net.querySelector('a').onclick=function(e){e.preventDefault();st.g5=!st.g5;sync();render();};
    var pr=$('priceList');
    pr.innerHTML=[[10000,'أقل من 10 آلاف','p10'],[20000,'أقل من 20 ألف','p20'],[40000,'أقل من 40 ألف','p40']].map(function(t){
      return '<a href="#" data-k="'+t[2]+'">'+t[1]+'</a>';}).join('');
    Array.prototype.forEach.call(pr.querySelectorAll('a'),function(a){
      a.onclick=function(e){e.preventDefault();var k=a.getAttribute('data-k');var v={p10:10000,p20:20000,p40:40000}[k];
        st.maxp=(st.maxp===v)?null:v; sync(); render();};
    });
  }

  DL.load().then(function(){
    $('topMeta').textContent=DL.data.length+' موبايل · أسعار '+DL.fd(DL.meta.read_date);
    var rd=$('readDate'); if(rd) rd.textContent=DL.fd(DL.meta.read_date);
    buildMast(); buildFront(); buildComing(); buildNewest(); buildYears(); buildFamilies(); buildSide(); render();

    var fb=$('fbtn');
    if(fb) fb.onclick=function(){document.querySelector('.side').classList.toggle('open');};
    var qEl=$('q'), sForm=$('sform');
    var q0=new URLSearchParams(location.search).get('q');
    if(q0){ st.q=q0.trim(); qEl.value=st.q; }
    qEl.addEventListener('input',function(e){st.q=e.target.value.trim();render();setUrl();});
    qEl.addEventListener('keydown',function(e){ if(e.key==='Enter'||e.keyCode===13){ e.preventDefault(); runSearch(); } });
    if(sForm) sForm.addEventListener('submit',function(e){ e.preventDefault(); runSearch(); });
    ['sort','rsort'].forEach(function(id){
      var n=$(id); if(n) n.addEventListener('change',function(e){st.sort=e.target.value;render();});
    });
    $('reset').onclick=function(){st={q:'',brand:null,g5:false,maxp:null,ram:null,stor:null,sort:'new'};
      $('q').value=''; setUrl(); sync(); render();};
    var rc=$('rclear');
    if(rc) rc.onclick=function(e){e.preventDefault();$('reset').click();};
    sync(); render();
    wirePeek();
  });

  /* النظرة السريعة: لوحة كبيرة على أغلب الشاشة وقت المرور على كارت */
  function wirePeek(){
    if(!window.matchMedia||!window.matchMedia('(hover:hover)').matches) return;
    var pk=document.createElement('div');
    pk.className='pk';
    pk.innerHTML='<div class="pk-in" role="dialog" aria-label="نظرة سريعة"></div>';
    document.body.appendChild(pk);
    var panel=pk.firstChild, open=null, pending=null, tOpen=0, tClose=0;
    var DELAY=2000; /* ثانيتين وقوف على الكارت قبل ما اللوحة تفتح */
    function hide(){
      clearTimeout(tOpen); clearTimeout(tClose);
      pending=null;
      if(!open) return;
      open=null; pk.classList.remove('on');
    }
    function show(item){
      var a=item.querySelector('.cover'); if(!a) return;
      var href=a.getAttribute('href')||'';
      var q=href.split('?')[1]||'';
      var slug=new URLSearchParams(q).get('p');
      if(!slug){ /* اللينكات بقت /p/<slug>/ مش ?p=<slug> */
        var m=href.match(/(?:^|\/)p\/([^\/?#]+)/)||(a.href||'').match(/\/p\/([^\/?#]+)/);
        if(m) slug=decodeURIComponent(m[1]);
      }
      if(!slug) return;
      var p=null;
      for(var i=0;i<DL.data.length;i++){ if(DL.data[i].slug===slug){p=DL.data[i];break;} }
      if(!p) return;
      panel.innerHTML=DL.peek(p);
      pk.classList.add('on'); open=item;
    }
    document.addEventListener('mouseover',function(e){
      var el=e.target;
      var item=el&&el.closest?el.closest('#list .item'):null;
      if(!item) return;
      if(item===open){ clearTimeout(tClose); return; }
      if(item===pending){ clearTimeout(tClose); return; }
      clearTimeout(tOpen); clearTimeout(tClose);
      pending=item;
      tOpen=setTimeout(function(){ pending=null; show(item); },DELAY);
    });
    /* آخر موضع للماوس: بنقفل بس لو الماوس برة اللوحة فعلاً، مش بمجرد خروج الحدث من الكارت */
    var mx=-1,my=-1;
    document.addEventListener('mousemove',function(e){ mx=e.clientX; my=e.clientY; },{passive:true});
    function outOfPanel(){
      var r=panel.getBoundingClientRect();
      return !(mx>=r.left&&mx<=r.right&&my>=r.top&&my<=r.bottom);
    }
    function hideIfOut(){ if(outOfPanel()) hide(); }
    document.addEventListener('mouseout',function(e){
      var el=e.target;
      var item=el&&el.closest?el.closest('#list .item'):null;
      if(!item) return;
      if(e.relatedTarget&&item.contains(e.relatedTarget)) return; /* لسه جوه نفس الكارت: مفيش خروج فعلي */
      if(item===pending){ pending=null; clearTimeout(tOpen); return; } /* مشي قبل ما الثانيتين تخلص */
      if(item!==open) return;
      clearTimeout(tClose); tClose=setTimeout(hideIfOut,220);
    });
    pk.addEventListener('mouseleave',function(){ clearTimeout(tClose); tClose=setTimeout(hideIfOut,180); });
    document.addEventListener('scroll',function(e){ if(panel.contains(e.target)) return; hide(); },true);
    document.addEventListener('keydown',function(e){ if(e.key==='Escape'||e.keyCode===27) hide(); });
    document.addEventListener('click',function(e){
      if(!open) return;
      if(panel.contains(e.target)) return;
      hide();
    });
  }
})();
