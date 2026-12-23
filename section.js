/* صفحة قسم: سنة (/year/2026) أو عيلة موديلات (/family/galaxy-s) */
(function(){
  var S=window.SECTION||{kind:'year',value:''};
  var st={q:'',sort:'new'};
  function $(id){return document.getElementById(id);}
  function esc(s){return DL.esc(s);}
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
  function kpis(list,withFams){
    var s=DL.stats(list);
    var sc=list.map(DL.score).filter(function(x){return x!=null;});
    var avg=sc.length?sc.reduce(function(a,b){return a+b;},0)/sc.length:null;
    var out=['<div class="kpi"><b>'+s.n+'</b><span>موديل</span></div>',
             '<div class="kpi"><b>'+s.g5+'</b><span>بدعم 5G</span></div>'];
    if(s.min!=null) out.push('<div class="kpi"><b>'+s.min+'</b><span>أرخص سعر<i class="u"> · جنية</i></span></div>');
    if(s.max!=null&&s.max!==s.min) out.push('<div class="kpi"><b>'+s.max+'</b><span>أغلى سعر<i class="u"> · جنية</i></span></div>');
    if(avg!=null) out.push('<div class="kpi"><b>'+avg.toFixed(1)+'</b><span>متوسط التقييم</span></div>');
    if(withFams&&s.fams) out.push('<div class="kpi"><b>'+s.fams+'</b><span>عيلة</span></div>');
    return '<div class="kpis">'+out.join('')+'</div>';
  }
  function gridOf(list){
    return '<div class="grid">'+list.map(DL.card).join('')+'</div>';
  }

  DL.load().then(function(){
    var fam=S.kind==='family'?DL.famBySlug[S.value]:null;
    var base;
    if(S.kind==='family'){
      if(!fam){ document.title='القسم مش موجود — دليل الموبايلات'; $('page').innerHTML='<div class="empty">القسم ده مش موجود. <a href="index.html">ارجع للرئيسية</a>.</div>'; return; }
      base=DL.data.filter(function(p){return p.fam===fam.slug;});
    } else {
      base=DL.data.filter(function(p){return p.announced.slice(0,4)===S.value;});
      if(!base.length){ $('page').innerHTML='<div class="empty">مفيش موبايلات في السنة دي. <a href="index.html">ارجع للرئيسية</a>.</div>'; return; }
    }

    var years=Array.from(new Set(base.map(function(p){return p.announced.slice(0,4);}))).sort().reverse();
    var title=S.kind==='family'?fam.name:('موبايلات '+S.value);

    /* كسر العيش + العنوان */
    var chips='';
    if(S.kind==='family'){
      var sib=DL.families.filter(function(f){return f.brand===fam.brand&&f.slug!==fam.slug;});
      chips='<div class="chips"><span class="lbl">باقي عائلات '+esc(fam.brand)+':</span>'
        +sib.map(function(f){return '<a href="family/'+f.slug+'/">'+esc(f.name)+'<span class="c">'+f.count+'</span></a>';}).join('')
        +'<a href="index.html#fams" class="back">كل الموديلات ←</a></div>';
    } else {
      var famsIn={};base.forEach(function(p){if(p.fam) famsIn[p.fam]=(famsIn[p.fam]||0)+1;});
      var other=DL.stats(DL.data).years.filter(function(y){return y!==S.value;});
      var famKeys=Object.keys(famsIn).sort(function(a,b){return famsIn[b]-famsIn[a];});
      chips='<div class="chips"><span class="lbl">عائلات في '+S.value+':</span>'
        +famKeys.map(function(k){var f=DL.famBySlug[k];return f?'<a href="family/'+k+'/">'+esc(f.name)+'<span class="c">'+famsIn[k]+'</span></a>':'';}).join('')
        +other.map(function(y){return '<a href="year/'+y+'/" class="back">'+y+' ←</a>';}).join('')
        +'</div>';
    }

    var head='<div class="sh">'
      +'<div class="shtop"><div class="sht">'
      +'<h1>'+esc(title)+'</h1>'
      +(S.kind==='family'?'<div class="bsub">'+esc(fam.brand)+' · '+years.join(' / ')+'</div>'
                         :'<div class="bsub">كل الموبايلات اللي أعلن عنها في السنة دي</div>')
      +'</div>'+kpis(base,S.kind==='year')+'</div>'
      +chips+'</div>';

    var body;
    if(S.kind==='year'){
      body='<div class="sechead2"><h2>كل موبايلات '+S.value+'</h2><span class="sub" id="sub"></span>'
        +'<select id="sort"><option value="new">الأحدث</option><option value="cheap">الأرخص</option><option value="exp">الأغلى</option><option value="az">أ – ي</option><option value="score">الأعلى تقييماً</option></select></div>'
        +'<div id="one"></div>';
    } else {
      body=years.map(function(y){
        var l=base.filter(function(p){return p.announced.slice(0,4)===y;}).sort(byNew);
        return '<section class="grp"><div class="sechead2"><h2>'+y+'</h2><span class="sub">'+l.length+' موبايل</span>'
          +'<a class="more" href="year/'+y+'/">كل موبايلات '+y+' ←</a></div><div class="gy" data-y="'+y+'">'+gridOf(l)+'</div></section>';
      }).join('');
    }

    $('page').innerHTML=head+body
      +'<div class="backrow"><a class="btn ghost sm" href="index.html">كل الموبايلات</a>'
      +(S.kind==='family'?'<a class="btn ghost sm" href="year/'+years[0]+'/">موبايلات '+years[0]+'</a>':'')
      +'<a class="btn ghost sm" href="compare.html">مقارنة</a></div>';

    $('crumb').innerHTML='<a href="index.html">كل الموبايلات</a> ← '+(S.kind==='family'?'<a href="index.html#fams">الموديلات</a> ← ':'<a href="index.html#years">السنوات</a> ← ')+'<span>'+esc(title)+'</span>';
    $('topMeta').textContent=DL.data.length+' موبايل · أسعار '+DL.fd(DL.meta.read_date);

    function draw(){
      var list=base.filter(function(p){
        return !st.q||(p.name+' '+p.brand).toLowerCase().indexOf(st.q.toLowerCase())>=0;
      });
      if(S.kind==='year'){
        $('one').innerHTML=gridOf(sortRows(list));
        $('sub').textContent=list.length+' موبايل'+(st.q?' · بحث: '+st.q:'');
      } else {
        years.forEach(function(y){
          var host=document.querySelector('.gy[data-y="'+y+'"]');
          if(!host) return;
          var l=sortRows(list.filter(function(p){return p.announced.slice(0,4)===y;}));
          host.innerHTML=l.length?gridOf(l):'<div class="none">مفيش نتايج هنا.</div>';
        });
      }
    }
    var sel=$('sort');
    if(sel) sel.addEventListener('change',function(e){st.sort=e.target.value;draw();});
    var qEl=$('q');
    qEl.addEventListener('input',function(e){st.q=e.target.value.trim();draw();});
    qEl.addEventListener('keydown',function(e){if(e.key==='Enter'||e.keyCode===13){e.preventDefault();if(qEl.blur)qEl.blur();}});
    var sf=$('sform');
    if(sf) sf.addEventListener('submit',function(e){e.preventDefault();if(qEl.blur)qEl.blur();});
    draw();
  });
})();
