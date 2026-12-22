/* TimezoneBuddy — reusable event page JS. Reads <script type="application/json" id="ev-data">. Optional: /cities.js (window.CITIES) for city search. */
(function(){
  var $=function(s,r){return (r||document).querySelector(s)},$$=function(s,r){return [].slice.call((r||document).querySelectorAll(s))};
  var dataEl=$('#ev-data');if(!dataEl)return;
  var E=JSON.parse(dataEl.textContent),S=E.sessions.map(function(s){s.t=Date.parse(s.utc);s.end=s.t+s.hrs*3600000;return s});
  var LS={get:function(k){try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}},set:function(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
  function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
  function validTz(z){try{new Intl.DateTimeFormat('en',{timeZone:z});return true}catch(e){return false}}

  // ---- city database: site-wide cities.js, with IANA zones as a fallback
  var CANON={'Asia/Calcutta':'Asia/Kolkata','Asia/Saigon':'Asia/Ho_Chi_Minh','Asia/Katmandu':'Asia/Kathmandu','Asia/Rangoon':'Asia/Yangon','Europe/Kiev':'Europe/Kyiv'};
  var CITY=(window.CITIES||[]).map(function(c){return {n:c.name+', '+c.country,tz:CANON[c.tz]||c.tz,pop:c.pop||0,cc:(c.cc||'').toUpperCase()}});
  var ZONES=[];try{ZONES=Intl.supportedValuesOf('timeZone')}catch(e){}
  function zname(z){var p=z.split('/');return p[p.length-1].replace(/_/g,' ')}
  function labelFor(tz){var best=null;CITY.forEach(function(c){if(c.tz===tz&&(!best||c.pop>best.pop))best=c});return best?best.n:zname(tz)}
  function findCity(v){
    v=(v||'').trim().toLowerCase();if(!v)return null;
    var i,c,hit=null;
    for(i=0;i<CITY.length;i++){c=CITY[i];if(c.n.toLowerCase()===v)return {n:c.n,tz:c.tz}}
    for(i=0;i<CITY.length;i++){c=CITY[i];if(c.n.split(',')[0].toLowerCase()===v&&(!hit||c.pop>hit.pop))hit=c}
    if(hit)return {n:hit.n,tz:hit.tz};
    for(i=0;i<ZONES.length;i++){if(ZONES[i].toLowerCase()===v||zname(ZONES[i]).toLowerCase()===v){var z=CANON[ZONES[i]]||ZONES[i];return {n:labelFor(z),tz:z}}}
    return null;
  }
  function short(c){return c.n.split(',')[0]}

  // ---- who is the visitor? browser time zone (no permission needed), remembered once they pick a city
  var guess=Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC';guess=CANON[guess]||guess;
  var me=LS.get('ev-me');if(!me||!validTz(me.tz))me={n:labelFor(guess),tz:guess,auto:true};
  var cities=LS.get('ev-cities');if(!Array.isArray(cities)||!cities.length)cities=E.compare.slice();
  cities=cities.filter(function(c){return c&&validTz(c.tz)});
  var mode='me';
  var Z=function(){return mode==='venue'?E.venue.tz:me.tz};

  // ---- formatting
  function fmt(t,z,o){return new Intl.DateTimeFormat('en-GB',Object.assign({timeZone:z},o)).format(new Date(t))}
  function hm(t,z){return fmt(t,z,{hour:'2-digit',minute:'2-digit',hourCycle:'h23'})}
  function day(t,z){return fmt(t,z,{weekday:'short',day:'numeric',month:'short'})}
  function wd(t,z){return fmt(t,z,{weekday:'short'})}
  function ymd(t,z){return fmt(t,z,{year:'numeric',month:'2-digit',day:'2-digit'})}
  function hour(t,z){return +fmt(t,z,{hour:'2-digit',hourCycle:'h23'})}
  var AB={'Asia/Kolkata':'IST','Asia/Dubai':'GST','Asia/Singapore':'SGT','Asia/Tokyo':'JST','Africa/Johannesburg':'SAST','Asia/Hong_Kong':'HKT','Asia/Manila':'PHT'};
  function abbr(t,z){if(AB[z])return AB[z];try{return new Intl.DateTimeFormat(/^America|^Pacific\/Honolulu/.test(z)?'en-US':/^Australia/.test(z)?'en-AU':'en-GB',{timeZone:z,timeZoneName:'short'}).formatToParts(new Date(t)).filter(function(x){return x.type==='timeZoneName'})[0].value}catch(e){return ''}}
  function watch(t,z){var h=hour(t,z);return (h>=8&&h<22)?1:((h>=6&&h<8)||h>=22||h<1)?2:3}
  var WL={1:'Easy to watch',2:'Late night / early start',3:'Overnight'};

  // ---- city picker (top bar)
  var tzIn=$('#ev-tz'),dl=$('#ev-zones'),tzErr=$('#ev-tzerr');
  if(dl)dl.innerHTML=(CITY.length?CITY.map(function(c){return c.n}):ZONES).map(function(n){return '<option value="'+esc(n)+'">'}).join('');
  function setMe(c,save){me=c;if(save)LS.set('ev-me',c);if(tzIn)tzIn.value=c.n;mode='me';segUpd();all()}
  if(tzIn){tzIn.value=me.n;
    tzIn.addEventListener('change',function(){var c=findCity(tzIn.value);
      if(c){if(tzErr)tzErr.textContent='';setMe(c,true)}else if(tzErr)tzErr.textContent='Pick a city from the list, like Mumbai or New York.'});
    tzIn.addEventListener('focus',function(){tzIn.select()});}
  var resetB=$('#ev-reset');
  if(resetB)resetB.addEventListener('click',function(){try{localStorage.removeItem('ev-me')}catch(e){}setMe({n:labelFor(guess),tz:guess,auto:true},false)});
  $$('.ev-seg button').forEach(function(b){b.addEventListener('click',function(){mode=b.dataset.m;segUpd();all()})});
  function segUpd(){$$('.ev-seg button').forEach(function(b){var on=b.dataset.m===mode;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)})}

  // ---- status, next session, countdown
  function nextSes(now){for(var i=0;i<S.length;i++){if(S[i].end>now)return S[i]}return null}
  function tick(){
    var now=Date.now(),n=nextSes(now),z=Z(),st=$('#ev-status');
    var live=n&&n.t<=now,done=!n;
    if(st){st.className='ev-status'+(live?' live':done?' done':'');st.textContent=live?'Live now':done?'Finished':(now<S[0].t?'Upcoming':'In progress')}
    var nowEl=$('#ev-now');if(nowEl)nowEl.innerHTML=esc(short(me))+': <b>'+hm(now,me.tz)+'</b> · '+esc(E.venue.city)+': <b>'+hm(now,E.venue.tz)+'</b>';
    $$('[data-next]').forEach(function(el){
      var k=el.dataset.next;
      if(!n){el.textContent=k==='title'?'Tournament finished':'';return}
      if(k==='title')el.textContent=(live?'On now: ':'')+n.label;
      if(k==='local')el.textContent=day(n.t,z)+' · '+hm(n.t,z);
      if(k==='venue')el.textContent=hm(n.t,E.venue.tz)+' in '+E.venue.city+' ('+abbr(n.t,E.venue.tz)+')';
      if(k==='zone')el.textContent=mode==='venue'?'Venue time':(short(me)+' time ('+abbr(n.t,me.tz)+')');
    });
    var cd=$('#ev-cd');
    if(cd){var d=n?Math.max(0,(live?n.end:n.t)-now):0,s=Math.floor(d/1000);
      var v=[Math.floor(s/86400),Math.floor(s%86400/3600),Math.floor(s%3600/60),s%60];
      $$('b',cd).forEach(function(b,i){b.textContent=String(v[i]).padStart(2,'0')});}
    $$('.ev-ses').forEach(function(r){var s=S[+r.dataset.i];r.classList.toggle('past',s.end<now);r.classList.toggle('now',s.t<=now&&s.end>now)});
  }

  // ---- schedule (pre-rendered in venue time; upgraded here)
  function renderSched(){
    var z=Z(),others=cities.filter(function(c){return c.tz!==z}).slice(0,4);
    $$('.ev-ses').forEach(function(r){
      var s=S[+r.dataset.i],w=watch(s.t,z);
      $('.ev-lt',r).textContent=hm(s.t,z);
      var vd=ymd(s.t,E.venue.tz)!==ymd(s.t,z);
      $('.ev-ld',r).textContent=(mode==='venue'?'Venue time':abbr(s.t,z))+(vd?' · '+day(s.t,z):'');
      $('.ev-vt',r).textContent=mode==='venue'?s.fmt+' · '+s.n+' matches':(hm(s.t,E.venue.tz)+' in '+E.venue.city+' · '+WL[w]+' for you');
      var pc=$('.ev-pc',r);if(pc)pc.innerHTML=others.map(function(c){var dd=ymd(s.t,c.tz)!==ymd(s.t,z);return '<span>'+esc(short(c))+' <b>'+hm(s.t,c.tz)+'</b>'+(dd?' '+wd(s.t,c.tz):'')+'</span>'}).join('');
      r.classList.remove('w1','w2','w3');r.classList.add('w'+w);
    });
    var cap=$('#ev-schz');if(cap)cap.textContent=mode==='venue'?'venue time ('+E.venue.city+')':short(me)+' time';
  }
  var rd='all',q=$('#ev-q'),hidePast=$('#ev-hidepast');
  function filter(){
    var t=(q&&q.value||'').toLowerCase().trim(),now=Date.now(),shown=0;
    $$('.ev-day').forEach(function(d){
      var any=0;
      $$('.ev-ses',d).forEach(function(r){
        var s=S[+r.dataset.i],ok=(rd==='all'||s.rounds.indexOf(rd)>-1)&&!(hidePast&&hidePast.checked&&s.end<now);
        var lis=$$('.ev-m li[data-m]',r),hit=!t;
        lis.forEach(function(li){var m=t&&li.textContent.toLowerCase().indexOf(t)>-1;li.classList.toggle('hit',!!m);if(m)hit=true});
        r.style.display=ok&&hit?'':'none';if(ok&&hit)any++;
      });
      d.style.display=any?'':'none';shown+=any;
    });
    var em=$('#ev-empty');if(em)em.style.display=shown?'none':'block';
  }
  $$('#ev-rounds .bl-chip').forEach(function(c){c.addEventListener('click',function(){
    $$('#ev-rounds .bl-chip').forEach(function(x){x.classList.remove('on');x.setAttribute('aria-pressed','false')});
    c.classList.add('on');c.setAttribute('aria-pressed','true');rd=c.dataset.r;filter()})});
  if(q)q.addEventListener('input',filter);if(hidePast)hidePast.addEventListener('change',filter);

  // ---- add to calendar (.ics)
  function icsDate(t){return new Date(t).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'')}
  function icsEsc(s){return String(s).replace(/([,;\\])/g,'\\$1').replace(/\n/g,'\\n')}
  function vevent(s){return ['BEGIN:VEVENT','UID:'+E.slug+'-'+s.id+'@timezonebudy.com','DTSTAMP:'+icsDate(Date.now()),'DTSTART:'+icsDate(s.t),'DTEND:'+icsDate(s.end),
    'SUMMARY:'+icsEsc(E.short+': '+s.label),'LOCATION:'+icsEsc(E.venue.name+', '+E.venue.city),
    'DESCRIPTION:'+icsEsc((s.matches.length?s.matches.join('\n')+'\n':'')+'Times and order of play can change. '+E.url),'END:VEVENT'].join('\r\n')}
  function dlIcs(list,name){
    var txt=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//TimezoneBuddy//Events//EN','CALSCALE:GREGORIAN'].concat(list.map(vevent)).concat(['END:VCALENDAR']).join('\r\n');
    var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([txt],{type:'text/calendar'}));a.download=name+'.ics';document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(a.href);a.remove()},500);
  }
  document.addEventListener('click',function(e){
    var b=e.target.closest('[data-ics]');if(!b)return;
    var k=b.dataset.ics,now=Date.now(),list=k==='all'?S.filter(function(s){return s.end>now}):k==='next'?[nextSes(now)].filter(Boolean):k==='final'?S.slice(-1):[S[+k]];
    if(list.length)dlIcs(list,E.slug+(k==='all'?'-remaining-sessions':k==='final'?'-final':'-'+list[0].id));
  });

  // ---- your cities (compare)
  var cmpSel=$('#ev-cmp-s'),cmpBox=$('#ev-cities'),addIn=$('#ev-add');
  if(cmpSel){cmpSel.innerHTML=S.map(function(s,i){return '<option value="'+i+'">'+esc(day(s.t,E.venue.tz)+' · '+s.label)+'</option>'}).join('');
    var n0=nextSes(Date.now());cmpSel.value=n0?S.indexOf(n0):S.length-1;cmpSel.addEventListener('change',renderCmp);}
  function saveCities(){LS.set('ev-cities',cities)}
  function renderCmp(){
    if(!cmpBox)return;var s=S[+cmpSel.value],list=[me].concat(cities.filter(function(c){return c.tz!==me.tz||short(c)!==short(me)}));
    cmpBox.innerHTML=list.map(function(c,i){var w=watch(s.t,c.tz);
      return '<div class="ev-city w'+w+(i===0?' me':'')+'"><small>'+(i===0?'<i class="ti ti-map-pin" aria-hidden="true"></i> You · ':'')+esc(short(c))+'</small><b>'+hm(s.t,c.tz)+'</b><em>'+esc(day(s.t,c.tz))+' · '+esc(abbr(s.t,c.tz))+'</em><em class="ev-wl">'+WL[w]+'</em>'+
      (i?'<button type="button" aria-label="Remove '+esc(short(c))+'" data-rm="'+(i-1)+'">×</button>':'')+'</div>'}).join('');
  }
  if(cmpBox)cmpBox.addEventListener('click',function(e){var b=e.target.closest('[data-rm]');if(!b)return;
    var list=cities.filter(function(c){return c.tz!==me.tz||short(c)!==short(me)}),gone=list[+b.dataset.rm];
    cities=cities.filter(function(c){return c!==gone});saveCities();renderSched();renderCmp()});
  var addBtn=$('#ev-addb'),addErr=$('#ev-adderr');
  function addCity(){var c=findCity(addIn.value);
    if(!c){if(addErr)addErr.textContent='Pick a city from the list, like Tokyo or Toronto.';return}
    if(addErr)addErr.textContent='';
    if(!cities.some(function(x){return x.n===c.n}))cities.push(c);
    saveCities();addIn.value='';renderSched();renderCmp()}
  if(addBtn)addBtn.addEventListener('click',addCity);
  if(addIn)addIn.addEventListener('keydown',function(e){if(e.key==='Enter'){e.preventDefault();addCity()}});
  if(addIn)addIn.addEventListener('input',function(){if(addErr)addErr.textContent=''});

  // ---- where to watch: country from Cloudflare (same site, no API key), then time zone as a fallback
  var wSel=$('#ev-wsel'),wBox=$('#ev-wcards');
  var CC={GB:'GB',IE:'IE',US:'US',CA:'CA',DE:'DE',AT:'DE',CH:'DE',NL:'NL',SE:'NL',NO:'NL',DK:'NL',FI:'NL',IS:'NL',BE:'BE',FR:'FR',AU:'AU',NZ:'NZ',AE:'MENA',SA:'MENA',QA:'MENA',KW:'MENA',BH:'MENA',OM:'MENA',EG:'MENA',SG:'SG'};
  function renderWatch(){
    if(!wBox)return;var c=E.watch[wSel.value]||E.watch.OTHER;
    wBox.innerHTML=c.options.map(function(o){return '<div class="ev-wc"><small>'+esc(o.type)+'</small><b>'+esc(o.name)+'</b><p>'+esc(o.note)+'</p><span class="ev-badge '+(o.ok?'ok':'chk')+'">'+(o.ok?'Confirmed for '+E.season:'Last season’s broadcaster · check')+'</span></div>'}).join('');
  }
  if(wSel){
    var tzc=E.tzCountry[guess]||(/^America\//.test(guess)?'US':/^Australia\//.test(guess)?'AU':'OTHER');
    wSel.value=E.watch[tzc]?tzc:'OTHER';wSel.addEventListener('change',function(){wSel.dataset.user=1;renderWatch()});renderWatch();
    fetch('/cdn-cgi/trace').then(function(r){return r.ok?r.text():''}).then(function(t){
      var m=/loc=([A-Z]{2})/.exec(t||'');if(!m||wSel.dataset.user)return;var k=CC[m[1]]||'OTHER';
      if(E.watch[k]){wSel.value=k;renderWatch()}
    }).catch(function(){});
  }

  // ---- venue: live clock, weather + sunset (Open-Meteo, keyless), maps app
  var wx=$('#ev-wx');
  if(wx){fetch('https://api.open-meteo.com/v1/forecast?latitude='+E.venue.lat+'&longitude='+E.venue.lon+'&current=temperature_2m,weather_code&daily=sunset&timezone='+encodeURIComponent(E.venue.tz)+'&forecast_days=1')
    .then(function(r){return r.json()}).then(function(d){
      var c=d.current.weather_code,txt=c===0?'Clear':c<4?'Partly cloudy':c<50?'Fog':c<70?'Rain':c<80?'Snow':c<90?'Showers':'Storm';
      wx.textContent=Math.round(d.current.temperature_2m)+'°C · '+txt;
      var ss=$('#ev-sunset');if(ss&&d.daily&&d.daily.sunset)ss.textContent=d.daily.sunset[0].slice(11,16);
    }).catch(function(){wx.textContent='Unavailable'});}
  var vclock=$('#ev-vclock');
  function vtick(){if(vclock)vclock.textContent=hm(Date.now(),E.venue.tz)+' '+abbr(Date.now(),E.venue.tz)}
  // Apple devices open Apple Maps by default; everyone else gets Google Maps
  var apple=/iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent)&&!/Android/.test(navigator.userAgent);
  var ov=$('#ev-mapopen');if(ov&&apple){ov.href=ov.dataset.apple;ov.setAttribute('aria-label','Open '+E.venue.name+' in Apple Maps')}
  var ovl=$('#ev-maplbl');if(ovl&&apple)ovl.textContent='Open in Apple Maps';

  // ---- share
  var shareUrl=E.url,shareTxt=document.title.replace(/ \| .*$/,'');
  var SH={whatsapp:'https://wa.me/?text='+encodeURIComponent(shareTxt+' '+shareUrl),
    x:'https://twitter.com/intent/tweet?text='+encodeURIComponent(shareTxt)+'&url='+encodeURIComponent(shareUrl),
    facebook:'https://www.facebook.com/sharer/sharer.php?u='+encodeURIComponent(shareUrl),
    linkedin:'https://www.linkedin.com/sharing/share-offsite/?url='+encodeURIComponent(shareUrl),
    reddit:'https://www.reddit.com/submit?url='+encodeURIComponent(shareUrl)+'&title='+encodeURIComponent(shareTxt),
    telegram:'https://t.me/share/url?url='+encodeURIComponent(shareUrl)+'&text='+encodeURIComponent(shareTxt),
    email:'mailto:?subject='+encodeURIComponent(shareTxt)+'&body='+encodeURIComponent(shareUrl)};
  $$('.ev-share a[data-sh]').forEach(function(a){a.href=SH[a.dataset.sh]});
  $$('.ev-share [data-copy]').forEach(function(b){b.addEventListener('click',function(){
    var done=function(){var l=$('span',b);if(l){var o=l.textContent;l.textContent='Copied';setTimeout(function(){l.textContent=o},1800)}};
    if(navigator.clipboard)navigator.clipboard.writeText(shareUrl).then(done,done);else{prompt('Copy this link',shareUrl)}
  })});
  if(navigator.share)$$('.ev-share [data-native]').forEach(function(b){b.hidden=false;b.addEventListener('click',function(){navigator.share({title:shareTxt,url:shareUrl}).catch(function(){})})});

  function all(){renderSched();tick();renderCmp();filter()}
  segUpd();all();vtick();
  setInterval(function(){tick();vtick()},1000);
})();
