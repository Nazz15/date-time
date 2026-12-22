/* TimezoneBuddy — reusable event page JS v3. Reads <script type="application/json" id="ev-data">. Uses /cities.js (window.CITIES) for city search + flags. */
(function(){
  var $=function(s,r){return (r||document).querySelector(s)},$$=function(s,r){return [].slice.call((r||document).querySelectorAll(s))};
  var dataEl=$('#ev-data');if(!dataEl)return;
  var E=JSON.parse(dataEl.textContent),S=E.sessions.map(function(s){s.t=Date.parse(s.utc);s.end=s.t+s.hrs*3600000;return s});
  var LS={get:function(k){try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}},set:function(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
  function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
  function validTz(z){try{new Intl.DateTimeFormat('en',{timeZone:z});return true}catch(e){return false}}
  function flag(cc,cls){cc=(cc||'').toLowerCase();return /^[a-z]{2}(-[a-z]{3})?$/.test(cc)?'<span class="fi fi-'+cc+(cls?' '+cls:'')+'" aria-hidden="true"></span>':'<span class="ev-globe" aria-hidden="true"><i class="ti ti-world"></i></span>'}

  // ---- city database (site-wide cities.js), IANA zones as fallback
  var CANON={'Asia/Calcutta':'Asia/Kolkata','Asia/Saigon':'Asia/Ho_Chi_Minh','Asia/Katmandu':'Asia/Kathmandu','Asia/Rangoon':'Asia/Yangon','Europe/Kiev':'Europe/Kyiv'};
  var CITY=(window.CITIES||[]).map(function(c){return {n:c.name+', '+c.country,tz:CANON[c.tz]||c.tz,pop:c.pop||0,cc:(c.cc||'').toUpperCase()}});
  var ZONES=[];try{ZONES=Intl.supportedValuesOf('timeZone')}catch(e){}
  function zname(z){var p=z.split('/');return p[p.length-1].replace(/_/g,' ')}
  function bestCity(tz){var b=null;CITY.forEach(function(c){if(c.tz===tz&&(!b||c.pop>b.pop))b=c});return b?{n:b.n,tz:tz,cc:b.cc}:{n:zname(tz),tz:tz,cc:''}}
  function findCity(v){
    v=(v||'').trim().toLowerCase();if(!v)return null;
    var i,c,hit=null;
    for(i=0;i<CITY.length;i++){c=CITY[i];if(c.n.toLowerCase()===v)return {n:c.n,tz:c.tz,cc:c.cc}}
    for(i=0;i<CITY.length;i++){c=CITY[i];if(c.n.split(',')[0].toLowerCase()===v&&(!hit||c.pop>hit.pop))hit=c}
    if(hit)return {n:hit.n,tz:hit.tz,cc:hit.cc};
    for(i=0;i<ZONES.length;i++){if(ZONES[i].toLowerCase()===v||zname(ZONES[i]).toLowerCase()===v){return bestCity(CANON[ZONES[i]]||ZONES[i])}}
    return null;
  }
  function short(c){return c.n.split(',')[0]}
  function ctry(c){var p=c.n.split(',');return p.length>1?p.slice(1).join(',').trim():''}
  function withCc(c){if(c&&!c.cc){var m=findCity(c.n);if(m&&m.tz===c.tz)c.cc=m.cc}return c}

  // ---- visitor: device time zone (no permission prompt), remembered once they pick a city
  var guess=Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC';guess=CANON[guess]||guess;
  var me=LS.get('ev-me');if(!me||!validTz(me.tz))me=bestCity(guess);me=withCc(me);
  var cities=LS.get('ev-cities');if(!Array.isArray(cities)||!cities.length)cities=E.compare.slice();
  cities=cities.filter(function(c){return c&&validTz(c.tz)}).map(withCc);
  var mode='me';
  var Z=function(){return mode==='venue'?E.venue.tz:me.tz};

  // ---- formatting
  function fmt(t,z,o){return new Intl.DateTimeFormat('en-GB',Object.assign({timeZone:z},o)).format(new Date(t))}
  function is24(){try{return localStorage.getItem('wc_24h')==='true'}catch(e){return false}}
  function hm(t,z){return is24()?fmt(t,z,{hour:'2-digit',minute:'2-digit',hourCycle:'h23'}):new Intl.DateTimeFormat('en-US',{timeZone:z,hour:'numeric',minute:'2-digit',hour12:true}).format(new Date(t))}
  function day(t,z){return fmt(t,z,{weekday:'short',day:'numeric',month:'short'})}
  function dm(t,z){return fmt(t,z,{day:'numeric',month:'short'})}
  function wd(t,z){return fmt(t,z,{weekday:'short'})}
  function ymd(t,z){return fmt(t,z,{year:'numeric',month:'2-digit',day:'2-digit'})}
  function hour(t,z){return +fmt(t,z,{hour:'2-digit',hourCycle:'h23'})}
  function rel(t,z){var a=ymd(t,z),n=Date.now();if(a===ymd(n,z))return 'Today, '+dm(t,z);if(a===ymd(n+864e5,z))return 'Tomorrow, '+dm(t,z);if(a===ymd(n-864e5,z))return 'Yesterday, '+dm(t,z);return day(t,z)}
  var AB={'Asia/Kolkata':'IST','Asia/Dubai':'GST','Asia/Singapore':'SGT','Asia/Tokyo':'JST','Africa/Johannesburg':'SAST','Asia/Hong_Kong':'HKT','Asia/Manila':'PHT'};
  function abbr(t,z){if(AB[z])return AB[z];try{return new Intl.DateTimeFormat(/^America|^Pacific\/Honolulu/.test(z)?'en-US':/^Australia/.test(z)?'en-AU':'en-GB',{timeZone:z,timeZoneName:'short'}).formatToParts(new Date(t)).filter(function(x){return x.type==='timeZoneName'})[0].value}catch(e){return ''}}
  function watch(t,z){var h=hour(t,z);return (h>=8&&h<22)?1:((h>=5&&h<8)||h>=22||h<1)?2:3}
  var WL={1:'Easy to watch',2:'Late night / early start',3:'Overnight'};
  function st(s,now){return s.end<now?'done':s.t<=now?'live':'up'}

  // ---- city picker
  var tzIn=$('#ev-tz'),dl=$('#ev-zones'),tzErr=$('#ev-tzerr');
  if(dl)dl.innerHTML=(CITY.length?CITY.map(function(c){return c.n}):ZONES).map(function(n){return '<option value="'+esc(n)+'">'}).join('');
  function setMe(c,save){me=c;if(save)LS.set('ev-me',c);if(tzIn)tzIn.value=c.n;mode='me';segUpd();all()}
  if(tzIn){tzIn.value=me.n;
    tzIn.addEventListener('change',function(){var c=findCity(tzIn.value);
      if(c){if(tzErr)tzErr.textContent='';setMe(c,true)}else if(tzErr)tzErr.textContent='Pick a city from the list, like Mumbai or New York.'});
    tzIn.addEventListener('focus',function(){tzIn.select()});}
  var resetB=$('#ev-reset');
  if(resetB)resetB.addEventListener('click',function(){try{localStorage.removeItem('ev-me')}catch(e){}setMe(bestCity(guess),false)});
  $$('.ev-seg button').forEach(function(b){b.addEventListener('click',function(){mode=b.dataset.m;segUpd();all()})});
  function segUpd(){$$('.ev-seg button').forEach(function(b){var on=b.dataset.m===mode;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)})}
  $$('[data-goto]').forEach(function(b){b.addEventListener('click',function(){var t=$('#'+b.dataset.goto);if(t){t.scrollIntoView({behavior:'smooth'});setTimeout(function(){if(tzIn)tzIn.focus({preventScroll:true})},450)}})});
  function meChip(){var f=$('#ev-meflag'),n=$('#ev-mename');
    if(f){var cc=(me.cc||'').toLowerCase();f.className=cc?'fi fi-'+cc:'fi';f.style.display=cc?'':'none'}
    if(n)n.textContent=(mode==='venue'?'Venue time':short(me)+' time')}

  // ---- status, next session, countdown
  function nextSes(now){for(var i=0;i<S.length;i++){if(S[i].end>now)return S[i]}return null}
  function tick(){
    var now=Date.now(),n=nextSes(now),z=Z(),stEl=$('#ev-status');
    var live=n&&n.t<=now,done=!n,before=now<S[0].t;
    if(stEl){stEl.className='ev-status'+(live?' live':done?' done':before?' soon':'');stEl.textContent=live?'Live now · '+E.season:done?'Finished · '+E.season:before?'Upcoming · '+E.season:'Live tournament · '+E.season}
    var pill=$('#ev-nextpill');if(pill){pill.className='ev-pill '+(live?'live':'g');pill.textContent=live?'Live now':done?'Tournament finished':'Next session'}
    var nowEl=$('#ev-now');if(nowEl)nowEl.innerHTML=esc(short(me))+': <b>'+hm(now,me.tz)+'</b> · '+esc(E.venue.city)+': <b>'+hm(now,E.venue.tz)+'</b>';
    $$('[data-next]').forEach(function(el){
      var k=el.dataset.next;
      if(!n){el.textContent=k==='title'?'See the results below':'';return}
      if(k==='title')el.textContent=n.label;
      if(k==='local')el.textContent=hm(n.t,z)+' '+(mode==='venue'?abbr(n.t,E.venue.tz):abbr(n.t,z));
      if(k==='day')el.textContent=rel(n.t,z);
      if(k==='venue')el.textContent=mode==='venue'?'Venue time in '+E.venue.city:hm(n.t,E.venue.tz)+' in '+E.venue.city+' ('+abbr(n.t,E.venue.tz)+') · '+WL[watch(n.t,z)]+' for you';
    });
    var cd=$('#ev-cd');
    if(cd){var d=n?Math.max(0,(live?n.end:n.t)-now):0,s=Math.floor(d/1000);
      var v=[Math.floor(s/86400),Math.floor(s%86400/3600),Math.floor(s%3600/60),s%60];
      $$('b',cd).forEach(function(b,i){b.textContent=String(v[i]).padStart(2,'0')});
      var dd=$('.d',cd);if(dd)dd.classList.toggle('hide',v[0]===0);
      var lab=$('#ev-cdl');if(lab)lab.textContent=live?'Session ends in about':done?'':'Starts in';}
    var nx=n;
    $$('.ev-ses').forEach(function(r){var s=S[+r.dataset.i],k=st(s,now);
      r.classList.toggle('past',k==='done');r.classList.toggle('now',k==='live');
      var p=$('[data-stp]',r);if(p){var res=+r.dataset.res||0;
        p.className='ev-stp'+(k==='live'?' live':k==='done'?' done':s===nx?' soon':'');
        p.textContent=k==='live'?'Live now':k==='done'?(res?'Finished · '+res+' result'+(res>1?'s':''):'Finished'):s===nx?'Next up':''}});
    if(lastMin!==Math.floor(now/60000)){lastMin=Math.floor(now/60000);counts();filter()}
  }
  var lastMin=-1;

  // ---- schedule (pre-rendered in venue time; upgraded here)
  function renderSched(){
    var z=Z(),others=cities.filter(function(c){return c.tz!==z}).slice(0,4);
    $$('.ev-ses').forEach(function(r){
      var s=S[+r.dataset.i],w=watch(s.t,z);
      $('.ev-lt',r).textContent=hm(s.t,z);
      var vd=ymd(s.t,E.venue.tz)!==ymd(s.t,z);
      $('.ev-ld',r).textContent=(mode==='venue'?'GMT':abbr(s.t,z))+(vd?' · '+day(s.t,z):'');
      $('.ev-vt',r).textContent=mode==='venue'?s.fmt+' · '+(s.desc||(s.n+(s.n===1?' match':' matches'))):(hm(s.t,E.venue.tz)+' in '+E.venue.city+' · '+WL[w]+' for you');
      var pc=$('.ev-pc',r);if(pc)pc.innerHTML=others.map(function(c){var dd=ymd(s.t,c.tz)!==ymd(s.t,z);return '<span>'+(c.cc?flag(c.cc):'')+esc(short(c))+' <b>'+hm(s.t,c.tz)+'</b>'+(dd?' '+wd(s.t,c.tz):'')+'</span>'}).join('');
      r.classList.remove('w1','w2','w3');r.classList.add('w'+w);
    });
    var cap=$('#ev-schz');if(cap)cap.textContent=mode==='venue'?'venue time ('+E.venue.city+')':short(me)+' time';
  }
  var tab=null,rd='all',q=$('#ev-q');
  function counts(){var now=Date.now(),c={up:0,live:0,done:0,all:S.length};S.forEach(function(s){c[st(s,now)]++});
    $$('#ev-tabs button').forEach(function(b){var n=$('.n',b);if(!n){n=document.createElement('span');n.className='n';b.appendChild(n)}n.textContent=c[b.dataset.st]});
    if(tab===null){tab=c.live?'live':c.up?'up':'done';tabUpd()}}
  function tabUpd(){$$('#ev-tabs button').forEach(function(b){var on=b.dataset.st===tab;b.classList.toggle('on',on);b.setAttribute('aria-selected',on)})}
  var EMPTY={up:'No upcoming sessions. The tournament has finished, so check the Completed tab for results.',live:'Nothing live right now. The next session is shown at the top of the page.',done:'No finished sessions yet.',all:'No sessions match.'};
  function filter(){
    var t=(q&&q.value||'').toLowerCase().trim(),now=Date.now(),shown=0;
    $$('.ev-day').forEach(function(d){
      var any=0;
      $$('.ev-ses',d).forEach(function(r){
        var s=S[+r.dataset.i],k=st(s,now),ok=(rd==='all'||s.rounds.indexOf(rd)>-1)&&(t||tab==='all'||tab===null||k===tab);
        var lis=$$('.ev-m li[data-m]',r),hit=!t;
        lis.forEach(function(li){var m=t&&li.textContent.toLowerCase().indexOf(t)>-1;li.classList.toggle('hit',!!m);if(m)hit=true});
        r.style.display=ok&&hit?'':'none';if(ok&&hit)any++;
      });
      d.style.display=any?'':'none';shown+=any;
    });
    var em=$('#ev-empty');if(em){em.style.display=shown?'none':'block';em.textContent=t?'No sessions match "'+(q.value||'')+'". Players for later rounds appear once earlier rounds finish.':EMPTY[tab||'all']}
  }
  $$('#ev-tabs button').forEach(function(b){b.addEventListener('click',function(){tab=b.dataset.st;tabUpd();filter()})});
  $$('#ev-rounds .ev-chip').forEach(function(c){c.addEventListener('click',function(){
    $$('#ev-rounds .ev-chip').forEach(function(x){x.classList.remove('on');x.setAttribute('aria-pressed','false')});
    c.classList.add('on');c.setAttribute('aria-pressed','true');rd=c.dataset.r;filter()})});
  if(q)q.addEventListener('input',filter);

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

  // ---- your cities
  var cmpSel=$('#ev-cmp-s'),cmpBox=$('#ev-cities'),addIn=$('#ev-add');
  if(cmpSel){cmpSel.innerHTML=S.map(function(s,i){return '<option value="'+i+'">'+esc(day(s.t,E.venue.tz)+' · '+s.label)+'</option>'}).join('');
    var n0=nextSes(Date.now());cmpSel.value=n0?S.indexOf(n0):S.length-1;cmpSel.addEventListener('change',renderCmp);}
  function saveCities(){LS.set('ev-cities',cities)}
  function others(){return cities.filter(function(c){return c.tz!==me.tz||short(c)!==short(me)})}
  function renderCmp(){
    meChip();
    if(!cmpBox)return;var s=S[+cmpSel.value],list=[me].concat(others());
    cmpBox.innerHTML=list.map(function(c,i){var w=watch(s.t,c.tz);
      return '<div class="ev-city w'+w+(i===0?' me':'')+'">'+(i===0?'<span class="ev-yt">Your time</span>':'')+flag(c.cc)+
      '<small>'+esc(short(c))+(ctry(c)?'<em>'+esc(ctry(c).replace('United Kingdom','UK').replace('United States','USA').replace('United Arab Emirates','UAE'))+'</em>':'')+'</small>'+
      '<span class="ev-ab">'+esc(abbr(s.t,c.tz))+'</span><b>'+hm(s.t,c.tz)+'</b><span class="ev-dy">'+esc(rel(s.t,c.tz))+'</span><span class="ev-wl">'+WL[w]+'</span>'+
      (i?'<button type="button" aria-label="Remove '+esc(short(c))+'" data-rm="'+(i-1)+'">×</button>':'')+'</div>'}).join('');
  }
  if(cmpBox)cmpBox.addEventListener('click',function(e){var b=e.target.closest('[data-rm]');if(!b)return;
    var gone=others()[+b.dataset.rm];cities=cities.filter(function(c){return c!==gone});saveCities();renderSched();renderCmp()});
  var addBtn=$('#ev-addb'),addErr=$('#ev-adderr');
  function addCity(){var c=findCity(addIn.value);
    if(!c){if(addErr)addErr.textContent='Pick a city from the list, like Tokyo or Toronto.';return}
    if(addErr)addErr.textContent='';
    if(!cities.some(function(x){return x.n===c.n}))cities.push(c);
    saveCities();addIn.value='';renderSched();renderCmp()}
  if(addBtn)addBtn.addEventListener('click',addCity);
  if(addIn){addIn.addEventListener('keydown',function(e){if(e.key==='Enter'){e.preventDefault();addCity()}});addIn.addEventListener('input',function(){if(addErr)addErr.textContent=''})}

  // ---- where to watch: logo slot (/events/logos/<id>.svg, .png) with a name badge until a logo file exists
  var wSel=$('#ev-wsel'),wBox=$('#ev-wcards'),wFlag=$('#ev-wflag');
  var CC=E.ccMap||{GB:'GB',IE:'IE',US:'US',CA:'CA',DE:'DE',AT:'DE',CH:'DE',NL:'NL',SE:'NL',NO:'NL',DK:'NL',FI:'NL',IS:'NL',BE:'BE',FR:'FR',AU:'AU',NZ:'NZ',AE:'MENA',SA:'MENA',QA:'MENA',KW:'MENA',BH:'MENA',OM:'MENA',EG:'MENA',SG:'SG'};
  function renderWatch(){
    if(!wBox)return;var c=E.watch[wSel.value]||E.watch.OTHER;
    if(wFlag)wFlag.className='fi'+(c.flag?' fi-'+c.flag:' globe');
    wBox.innerHTML=c.options.map(function(o){
      return '<div class="ev-wc"><div class="ev-logo" data-logo="'+esc(o.logo||'')+'"><span class="ev-ln">'+esc(o.name)+'</span></div><div><small>'+esc(o.type)+'</small><b>'+esc(o.name)+'</b><p>'+esc(o.note)+'</p><span class="ev-badge '+(o.ok?'ok':'chk')+'">'+(o.ok?'<i class="ti ti-circle-check"></i>'+(o.okText||('Confirmed for '+E.season)):'<i class="ti ti-alert-circle"></i>'+(E.checkText||'Last season’s broadcaster · check'))+'</span></div></div>'}).join('');
    $$('.ev-logo[data-logo]',wBox).forEach(function(box){var id=box.dataset.logo;if(!id)return;
      var exts=['svg','png','webp'],i=0,img=new Image();img.alt='';img.decoding='async';
      img.onload=function(){box.classList.add('has-img');box.insertBefore(img,box.firstChild)};
      img.onerror=function(){i++;if(i<exts.length)img.src='/events/logos/'+id+'.'+exts[i]};
      img.src='/events/logos/'+id+'.'+exts[0];});
  }
  if(wSel){
    var tzc=E.tzCountry[guess]||(/^America\//.test(guess)?'US':/^Australia\//.test(guess)?'AU':/^Europe\//.test(guess)&&E.watch.EU?'EU':'OTHER');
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
  function copy(b,lbl){var done=function(){if(lbl){var o=lbl.textContent;lbl.textContent='Copied';setTimeout(function(){lbl.textContent=o},1800)}else{b.classList.add('ok');b.setAttribute('aria-label','Link copied');setTimeout(function(){b.classList.remove('ok');b.setAttribute('aria-label','Share this page')},1800)}};
    if(navigator.clipboard)navigator.clipboard.writeText(shareUrl).then(done,done);else prompt('Copy this link',shareUrl)}
  $$('.ev-share [data-copy]').forEach(function(b){b.addEventListener('click',function(){copy(b,$('span',b))})});
  if(navigator.share)$$('.ev-share [data-native]').forEach(function(b){b.hidden=false;b.addEventListener('click',function(){navigator.share({title:shareTxt,url:shareUrl}).catch(function(){})})});
  $$('[data-sharebtn]').forEach(function(b){b.addEventListener('click',function(){if(navigator.share)navigator.share({title:shareTxt,url:shareUrl}).catch(function(){});else copy(b)})});

  // ---- mobile quick nav: highlight the section in view
  var bn=$$('.ev-bnav a');
  if(bn.length&&'IntersectionObserver' in window){var io=new IntersectionObserver(function(es){es.forEach(function(en){if(en.isIntersecting)bn.forEach(function(a){a.classList.toggle('on',a.getAttribute('href')==='#'+en.target.id)})})},{rootMargin:'-40% 0px -55% 0px'});
    bn.forEach(function(a){var t=$(a.getAttribute('href'));if(t)io.observe(t)})}

  function all(){renderSched();tick();renderCmp();filter()}
  // nav.js 24h / AM-PM button calls onFmtChange()
  var prevFmt=window.onFmtChange;window.onFmtChange=function(){if(typeof prevFmt==='function')prevFmt();all();vtick()};
  segUpd();all();vtick();
  setInterval(function(){tick();vtick()},1000);
})();
