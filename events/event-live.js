/* TimezoneBudy — add-ons for live event pages (concerts, festivals, comedy, theatre). Needs event.js v14+ (window.EV). */
(function(){
  if(!window.EV)return;
  var $=function(s,r){return (r||document).querySelector(s)},$$=function(s,r){return [].slice.call((r||document).querySelectorAll(s))};
  var V=window.EV,S=V.S;
  document.documentElement.classList.add('lv-js');
  function txt(sel,t){var e=$(sel);if(e)e.textContent=t}

  // ---- result panel for the time checker + every start time on the page, in the visitor's zone
  function upd(){
    var me=V.me(),sel=$('#ev-cmp-s'),s=sel&&S[+sel.value],place=V.short(me);
    if(s&&$('#lv-res')){
      txt('#lv-res-l',place+' time');
      txt('#lv-res-t',V.hm(s.t,me.tz)+' '+V.abbr(s.t,me.tz));
      txt('#lv-res-d',V.day(s.t,me.tz));
      txt('#lv-res-v',V.hm(s.t,s.vtz||V.data.venue.tz)+' local on '+V.day(s.t,s.vtz||V.data.venue.tz)+(s.exp?' (expected, not confirmed)':''));
      var c=$('#lv-res-c');if(c)c.dataset.ics=sel.value;
    }
    $$('[data-t]').forEach(function(e){var t=Date.parse(e.dataset.t),vz=e.dataset.vz;
      e.textContent=V.hm(t,me.tz)+(vz&&V.ymd(t,vz)!==V.ymd(t,me.tz)?', '+V.day(t,me.tz):'')+(e.hasAttribute('data-place')?' in '+place:'')});
    $$('[data-me]').forEach(function(e){e.textContent=place});
  }
  document.addEventListener('ev:update',upd);

  // ---- tour stops: region chips, city search, show more, finished stops
  var stops=$$('.lv-stop'),box=$('.lv-stops'),more=$('.lv-more'),q=$('#lv-q'),none=$('.lv-none'),reg='all',open=false,LIMIT=8;
  function filter(){
    var t=(q&&q.value||'').toLowerCase().trim(),now=Date.now(),hit=0,shown=0;
    stops.forEach(function(li){
      var past=+li.dataset.end<now;
      if(past&&!li.classList.contains('past')){li.classList.add('past');$('.lv-tag',li).textContent='Finished';box.appendChild(li)}
    });
    // finished cities go to the bottom of the list
    stops=stops.filter(function(s){return !s.classList.contains('past')}).concat(stops.filter(function(s){return s.classList.contains('past')}));
    stops.forEach(function(li){
      var ok=(reg==='all'||li.dataset.r===reg)&&(!t||li.dataset.q.indexOf(t)>-1);
      if(ok)hit++;
      var vis=ok&&(open||t||reg!=='all'||shown<LIMIT);
      li.hidden=!vis;if(vis)shown++;
    });
    if(more){more.hidden=open||shown>=hit;more.textContent='Show all '+hit+' cities'}
    if(none)none.style.display=hit?'none':'block';
  }
  $$('.lv-filter [data-r]').forEach(function(b){b.addEventListener('click',function(){reg=b.dataset.r;
    $$('.lv-filter [data-r]').forEach(function(x){var on=x===b;x.classList.toggle('on',on);x.setAttribute('aria-pressed',on)});filter()})});
  if(q)q.addEventListener('input',filter);
  if(more)more.addEventListener('click',function(){open=true;var first=stops.filter(function(s){return s.hidden})[0];filter();if(first)$('summary',first).focus({preventScroll:true})});
  if(stops.length)filter();

  // ---- city guide: one stop at a time; ?/#guide-<city> links work too
  var gs=$('#lv-gs'),gd=$$('.lv-guide');
  function guide(id){gd.forEach(function(g){g.classList.toggle('on',g.id==='guide-'+id)});if(gs)gs.value=id}
  if(gd.length&&gs){
    var h=/^#guide-([a-z-]+)$/.exec(location.hash),now=Date.now(),
        nx=stops.filter(function(s){return +s.dataset.end>now})[0],
        home=stops.filter(function(s){return +s.dataset.end>now&&s.dataset.tz===V.me().tz})[0]; // open on the visitor's own city if the tour goes there
    guide(h&&document.getElementById('guide-'+h[1])?h[1]:(home||nx||stops[0]).dataset.id);
    if(h)$('#travel').scrollIntoView();
    gs.addEventListener('change',function(){guide(gs.value)});
    $$('[data-guide]').forEach(function(b){b.addEventListener('click',function(){guide(b.dataset.guide);$('#travel').scrollIntoView({behavior:'smooth'});gs.focus({preventScroll:true})})});
  }
  upd();
})();
