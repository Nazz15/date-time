/* TimezoneBuddy — reusable event page JS (no dependencies). Reads <script type="application/json" id="ev-data"> */
(function(){
  var $=function(s,r){return (r||document).querySelector(s)},$$=function(s,r){return [].slice.call((r||document).querySelectorAll(s))};
  var dataEl=$('#ev-data');if(!dataEl)return;
  var E=JSON.parse(dataEl.textContent),S=E.sessions.map(function(s){s.t=Date.parse(s.utc);s.end=s.t+s.hrs*3600000;return s});
  var LS={get:function(k){try{return localStorage.getItem(k)}catch(e){return null}},set:function(k,v){try{localStorage.setItem(k,v)}catch(e){}}};
  var ZONES=[];try{ZONES=Intl.supportedValuesOf('timeZone')}catch(e){ZONES=Object.keys(E.tzCountry)}
  var CANON={'Asia/Calcutta':'Asia/Kolkata','Asia/Saigon':'Asia/Ho_Chi_Minh','Asia/Katmandu':'Asia/Kathmandu','Europe/Kiev':'Europe/Kyiv'};
  var guess=Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC';guess=CANON[guess]||guess;
  var tz=LS.get('ev-tz')||guess, mode='me';tz=CANON[tz]||tz;
  function validTz(z){try{new Intl.DateTimeFormat('en',{timeZone:z});return true}catch(e){return false}}
  if(!validTz(tz))tz='UTC';
  var Z=function(){return mode==='venue'?E.venue.tz:tz};

  // ---- formatting
  function fmt(t,z,o){return new Intl.DateTimeFormat('en-GB',Object.assign({timeZone:z},o)).format(new Date(t))}
  function hm(t,z){return fmt(t,z,{hour:'2-digit',minute:'2-digit',hourCycle:'h23'})}
  function day(t,z){return fmt(t,z,{weekday:'short',day:'numeric',month:'short'})}
  function ymd(t,z){return fmt(t,z,{year:'numeric',month:'2-digit',day:'2-digit'})}
  function hour(t,z){return +fmt(t,z,{hour:'2-digit',hourCycle:'h23'})}
  var ALIAS={'Asia/Calcutta':'Kolkata','Asia/Saigon':'Ho Chi Minh','Asia/Katmandu':'Kathmandu','Asia/Rangoon':'Yangon','Europe/Kiev':'Kyiv'};
  var AB={'Asia/Kolkata':'IST','Asia/Calcutta':'IST','Asia/Dubai':'GST','Asia/Singapore':'SGT','Asia/Tokyo':'JST','Africa/Johannesburg':'SAST'};
  function zname(z){if(ALIAS[z])return ALIAS[z];var p=z.split('/');return p[p.length-1].replace(/_/g,' ')}
  function abbr(t,z){if(AB[z])return AB[z];try{return new Intl.DateTimeFormat(/^(America|Pacific\/Honolulu)/.test(z)?'en-US':/^Australia/.test(z)?'en-AU':'en-GB',{timeZone:z,timeZoneName:'short'}).formatToParts(new Date(t)).filter(function(x){return x.type==='timeZoneName'})[0].value}catch(e){return ''}}
  function watch(t,z){var h=hour(t,z);return (h>=8&&h<22)?1:((h>=6&&h<8)||h>=22||h<1)?2:3}
  var WL={1:'Easy to watch',2:'Late night / early start',3:'Overnight'};
  function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}

  // ---- time zone bar
  var tzIn=$('#ev-tz'),dl=$('#ev-zones');
  if(dl)dl.innerHTML=ZONES.map(function(z){return '<option value="'+z+'">'}).join('');
  if(tzIn){tzIn.value=tz;
    tzIn.addEventListener('change',function(){var v=tzIn.value.trim();if(validTz(v)){tz=v;LS.set('ev-tz',v);mode='me';segUpd();all()}else tzIn.value=tz});}
  $$('.ev-seg button').forEach(function(b){b.addEventListener('click',function(){mode=b.dataset.m;segUpd();all()})});
  function segUpd(){$$('.ev-seg button').forEach(function(b){var on=b.dataset.m===mode;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)})}

  // ---- status, next session, countdown
  function nextSes(now){for(var i=0;i<S.length;i++){if(S[i].end>now)return S[i]}return null}
  function tick(){
    var now=Date.now(),n=nextSes(now),z=Z(),st=$('#ev-status');
    var live=n&&n.t<=now,done=!n;
    if(st){st.className='ev-status'+(live?' live':done?' done':'');st.textContent=live?'Live now':done?'Finished':(now<S[0].t?'Upcoming':'Next session soon')}
    var nowEl=$('#ev-now');if(nowEl)nowEl.innerHTML='Your time: <b>'+hm(now,tz)+'</b> · Venue ('+esc(E.venue.city)+'): <b>'+hm(now,E.venue.tz)+'</b>';
    $$('[data-next]').forEach(function(el){
      var k=el.dataset.next;
      if(!n){el.textContent=k==='title'?'Tournament finished':'';return}
      if(k==='title')el.textContent=(live?'On now: ':'')+n.label;
      if(k==='local')el.textContent=day(n.t,z)+' · '+hm(n.t,z);
      if(k==='venue')el.textContent=hm(n.t,E.venue.tz)+' in '+E.venue.city+' ('+abbr(n.t,E.venue.tz)+')';
      if(k==='zone')el.textContent=mode==='venue'?'Venue time':(zname(tz)+' time ('+abbr(n.t,tz)+')');
    });
    var cd=$('#ev-cd');
    if(cd){var d=n?Math.max(0,(live?n.end:n.t)-now):0,s=Math.floor(d/1000);
      var v=[Math.floor(s/86400),Math.floor(s%86400/3600),Math.floor(s%3600/60),s%60];
      $$('b',cd).forEach(function(b,i){b.textContent=String(v[i]).padStart(2,'0')});
      var lab=$('#ev-cdl');if(lab)lab.textContent=live?'Session ends in about':'Starts in';}
    $$('.ev-ses').forEach(function(r){var s=S[+r.dataset.i];r.classList.toggle('past',s.end<now);r.classList.toggle('now',s.t<=now&&s.end>now)});
  }

  // ---- schedule (pre-rendered in venue time; upgraded here)
  function renderSched(){
    var z=Z();
    $$('.ev-ses').forEach(function(r){
      var s=S[+r.dataset.i],w=watch(s.t,z);
      $('.ev-lt',r).textContent=hm(s.t,z);
      var vd=ymd(s.t,E.venue.tz)!==ymd(s.t,z);
      $('.ev-ld',r).textContent=(mode==='venue'?'Venue time':abbr(s.t,z))+(vd?' · '+day(s.t,z):'');
      $('.ev-vt',r).textContent=mode==='venue'?WL[w]+' in venue time':hm(s.t,E.venue.tz)+' in '+E.venue.city+' · '+WL[w]+' for you';
      r.classList.remove('w1','w2','w3');r.classList.add('w'+w);
    });
    var cap=$('#ev-schz');if(cap)cap.textContent=mode==='venue'?'venue time ('+E.venue.city+')':zname(tz)+' time';
  }
  var rd='all',q=$('#ev-q'),hidePast=$('#ev-hidepast');
  function filter(){
    var t=(q&&q.value||'').toLowerCase().trim(),now=Date.now(),shown=0;
    $$('.ev-day').forEach(function(d){
      var any=0;
      $$('.ev-ses',d).forEach(function(r){
        var s=S[+r.dataset.i],ok=(rd==='all'||s.rounds.indexOf(rd)>-1)&&!(hidePast&&hidePast.checked&&s.end<now);
        var lis=$$('.ev-m li',r),hit=!t;
        lis.forEach(function(li){var m=t&&li.textContent.toLowerCase().indexOf(t)>-1;li.classList.toggle('hit',!!m);if(m)hit=true});
        if(t&&!lis.length)hit=false;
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
  function dl_ics(list,name){
    var txt=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//TimezoneBuddy//Events//EN','CALSCALE:GREGORIAN'].concat(list.map(vevent)).concat(['END:VCALENDAR']).join('\r\n');
    var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([txt],{type:'text/calendar'}));a.download=name+'.ics';document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(a.href);a.remove()},500);
  }
  document.addEventListener('click',function(e){
    var b=e.target.closest('[data-ics]');if(!b)return;
    var k=b.dataset.ics,list=k==='all'?S:k==='next'?[nextSes(Date.now())].filter(Boolean):k==='final'?S.slice(-1):[S[+k]];
    if(list.length)dl_ics(list,E.slug+(k==='all'?'-all-sessions':k==='final'?'-final':'-'+(list[0].id)));
  });

  // ---- compare cities
  var cmpSel=$('#ev-cmp-s'),cmpBox=$('#ev-cities'),addIn=$('#ev-add');
  var cities=(LS.get('ev-cities')||'').split(',').filter(validTz);if(!cities.length)cities=E.compare.slice();
  if(cmpSel){cmpSel.innerHTML=S.map(function(s,i){return '<option value="'+i+'">'+esc(day(s.t,E.venue.tz)+' · '+s.label)+'</option>'}).join('');
    var n0=nextSes(Date.now());cmpSel.value=n0?S.indexOf(n0):S.length-1;cmpSel.addEventListener('change',renderCmp);}
  function renderCmp(){
    if(!cmpBox)return;var s=S[+cmpSel.value],list=[tz].concat(cities.filter(function(c){return c!==tz}));
    cmpBox.innerHTML=list.map(function(z,i){var w=watch(s.t,z);
      return '<div class="ev-city w'+w+(i===0?' me':'')+'"><small>'+(i===0?'You · ':'')+esc(zname(z))+'</small><b>'+hm(s.t,z)+'</b><em>'+esc(day(s.t,z))+' · '+esc(abbr(s.t,z))+'</em>'+
      (i?'<button type="button" aria-label="Remove '+esc(zname(z))+'" data-rm="'+esc(z)+'">×</button>':'')+'</div>'}).join('');
  }
  if(cmpBox)cmpBox.addEventListener('click',function(e){var b=e.target.closest('[data-rm]');if(!b)return;cities=cities.filter(function(c){return c!==b.dataset.rm});LS.set('ev-cities',cities.join(','));renderCmp()});
  var addBtn=$('#ev-addb');
  function addCity(){var v=(addIn.value||'').trim();var m=ZONES.filter(function(z){return z.toLowerCase()===v.toLowerCase()||zname(z).toLowerCase()===v.toLowerCase()})[0];
    var err=$('#ev-adderr');
    if(!m){if(err)err.textContent='Pick a city or time zone from the list, like Asia/Tokyo.';return}
    if(err)err.textContent='';if(cities.indexOf(m)<0)cities.push(m);LS.set('ev-cities',cities.join(','));addIn.value='';renderCmp()}
  if(addBtn)addBtn.addEventListener('click',addCity);if(addIn)addIn.addEventListener('keydown',function(e){if(e.key==='Enter'){e.preventDefault();addCity()}});

  // ---- where to watch
  var wSel=$('#ev-wsel'),wBox=$('#ev-wcards');
  function renderWatch(){
    if(!wBox)return;var c=E.watch[wSel.value]||E.watch.OTHER;
    wBox.innerHTML=c.options.map(function(o){return '<div class="ev-wc"><small>'+esc(o.type)+'</small><b>'+esc(o.name)+'</b><p>'+esc(o.note)+'</p><span class="ev-badge '+(o.ok?'ok':'chk')+'">'+(o.ok?'Confirmed for '+E.season:'Last season’s broadcaster · check')+'</span></div>'}).join('');
  }
  if(wSel){wSel.value=E.tzCountry[guess]||E.tzCountry[Intl.DateTimeFormat().resolvedOptions().timeZone]||(/^America\//.test(guess)?'US':/^Australia\//.test(guess)?'AU':'OTHER');if(!E.watch[wSel.value])wSel.value='OTHER';wSel.addEventListener('change',renderWatch);renderWatch()}

  // ---- venue weather + sunset (Open-Meteo, keyless)
  var wx=$('#ev-wx');
  if(wx){fetch('https://api.open-meteo.com/v1/forecast?latitude='+E.venue.lat+'&longitude='+E.venue.lon+'&current=temperature_2m,weather_code&daily=sunset&timezone='+encodeURIComponent(E.venue.tz)+'&forecast_days=1')
    .then(function(r){return r.json()}).then(function(d){
      var c=d.current.weather_code,txt=c===0?'Clear':c<4?'Partly cloudy':c<50?'Fog':c<70?'Rain':c<80?'Snow':c<90?'Showers':'Storm';
      wx.textContent=Math.round(d.current.temperature_2m)+'°C · '+txt;
      var ss=$('#ev-sunset');if(ss&&d.daily&&d.daily.sunset)ss.textContent=d.daily.sunset[0].slice(11,16);
    }).catch(function(){wx.textContent='Unavailable'});}
  var vclock=$('#ev-vclock');
  function vtick(){if(vclock)vclock.textContent=hm(Date.now(),E.venue.tz)+' '+abbr(Date.now(),E.venue.tz)}

  function all(){renderSched();tick();renderCmp();filter()}
  segUpd();all();vtick();
  setInterval(function(){tick();vtick()},1000);
})();
