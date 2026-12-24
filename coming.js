/* صفحة «قادم»: موبايلات لسه ما اتعلهنتش رسميًا — من نفس الفهرس، ومفصولة عن باقي الموقع */
(function(){
  function esc(s){return DL.esc(s);}
  function $(id){return document.getElementById(id);}

  DL.load().then(function(){
    var list=DL.coming||[];
    var n=$('cmN'); if(n) n.textContent=list.length;
    var sub=$('cmSub');
    if(sub) sub.textContent=list.length+' موبايل · مواصفات من التسريبات بمصادرها · مفيش أسعار مخترعة';

    var grid=$('cmGrid');
    if(grid) grid.innerHTML=list.map(function(p){return DL.comingCard(p);}).join('');

    /* قايمة سريعة في الشريط الجانبي */
    var side=$('cmList');
    if(side) side.innerHTML=list.map(function(p){
      return '<a href="phone.html?p='+encodeURIComponent(p.slug)+'">'+esc(p.name)+'<span>قادم</span></a>';
    }).join('');

    /* كل المصادر مرة واحدة، من غير تكرار */
    var seen={},srcs=[];
    list.forEach(function(p){
      (p.sources||[]).forEach(function(s){
        if(!s||!s.url||seen[s.url]) return;
        seen[s.url]=1; srcs.push(s);
      });
    });
    var host=$('cmSrcList');
    if(host) host.innerHTML=srcs.map(function(s){
      return '<a class="src" href="'+esc(s.url)+'" target="_blank" rel="nofollow noopener">'
        +'<b>'+esc(s.name)+'</b>'
        +'<span>'+esc(s.title||'')+'</span>'
        +'<i>'+esc(s.date||'')+'</i></a>';
    }).join('');

    var sideSrc=$('cmSources');
    if(sideSrc) sideSrc.innerHTML=srcs.map(function(s){
      return '<a href="'+esc(s.url)+'" target="_blank" rel="nofollow noopener">'+esc(s.name)+'<span>'+esc(s.date||'')+'</span></a>';
    }).join('');

    var meta=$('topMeta');
    if(meta) meta.textContent=list.length+' موبايل قادم · آخر تحديث '+DL.fd(DL.meta.read_date);
  }).catch(function(){
    var grid=$('cmGrid');
    if(grid) grid.innerHTML='<div class="empty">مش قادرين نحمّل البيانات دلوقتي. جرب تحديث الصفحة.</div>';
  });
})();
