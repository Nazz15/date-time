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
  var mode='me',X=E.txt||{}; // X: optional wording overrides for concerts, festivals and other non-sport pages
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
  var AB={'Asia/Kolkata':'IST','Asia/Dubai':'GST','Asia/Muscat':'GST','Asia/Singapore':'SGT','Asia/Tokyo':'JST','Asia/Seoul':'KST','Africa/Johannesburg':'SAST','Asia/Hong_Kong':'HKT','Asia/Manila':'PHT','Asia/Riyadh':'AST','Asia/Qatar':'AST','Asia/Kuwait':'AST','Asia/Bahrain':'AST','Asia/Baghdad':'AST','Asia/Tehran':'IRST','Asia/Tashkent':'UZT','Asia/Bangkok':'ICT','Asia/Ho_Chi_Minh':'ICT','Asia/Jakarta':'WIB','Asia/Shanghai':'CST','Asia/Karachi':'PKT','Asia/Dhaka':'BST','Asia/Kathmandu':'NPT','America/Sao_Paulo':'BRT'};
  function abbr(t,z){if(AB[z])return AB[z];try{return new Intl.DateTimeFormat(/^America|^Pacific\/Honolulu/.test(z)?'en-US':/^Australia/.test(z)?'en-AU':'en-GB',{timeZone:z,timeZoneName:'short'}).formatToParts(new Date(t)).filter(function(x){return x.type==='timeZoneName'})[0].value}catch(e){return ''}}
  function watch(t,z){var h=hour(t,z);return (h>=8&&h<22)?1:((h>=5&&h<8)||h>=22||h<1)?2:3}
  var WL={1:'Easy to watch',2:'Late night / early start',3:'Overnight'};
  function st(s,now){return s.end<now?'done':(!s.tba&&s.t<=now)?'live':'up'}
  function dlong(t){return fmt(t,E.venue.tz,{weekday:'short',day:'numeric',month:'short',year:'numeric'})}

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
  function heroSes(now){for(var i=0;i<S.length;i++){if(S[i].end>now&&!S[i].minor)return S[i]}return nextSes(now)}
  function nextSes(now){for(var i=0;i<S.length;i++){if(S[i].end>now)return S[i]}return null}
  function tick(){
    var now=Date.now(),n=heroSes(now),z=Z(),stEl=$('#ev-status');
    var live=n&&!n.tba&&n.t<=now,done=!n,before=now<S[0].t;
    if(stEl){stEl.className='ev-status'+(live?' live':done?' done':before?' soon':'');stEl.textContent=live?'Live now · '+E.season:done?'Finished · '+E.season:before?(E.statusBefore||'Upcoming · '+E.season):(X.during||'Live tournament · '+E.season)}
    var pill=$('#ev-nextpill');if(pill){pill.className='ev-pill '+(live?'live':'g');pill.textContent=live?'Live now':done?(X.finished||'Tournament finished'):(n&&n.pill)||E.nextPill||'Next session'}
    var nowEl=$('#ev-now');if(nowEl)nowEl.innerHTML=esc(short(me))+': <b>'+hm(now,me.tz)+'</b> · '+esc(E.venue.city)+': <b>'+hm(now,E.venue.tz)+'</b>';
    $$('[data-next]').forEach(function(el){
      var k=el.dataset.next;
      if(!n){el.textContent=k==='title'?(X.over||'See the results below'):'';return}
      if(k==='title')el.textContent=n.title?(n.title.indexOf(n.label)>-1?n.title:n.title+' · '+n.label):n.label;
      if(n.tba){if(k==='local')el.textContent=dlong(n.t);if(k==='day')el.textContent=E.tbaText||'Kick-off time to be confirmed';if(k==='venue')el.textContent=(n.where||E.venue.name+', '+E.venue.city);return}
      if(k==='local')el.textContent=hm(n.t,z)+' '+(mode==='venue'?abbr(n.t,E.venue.tz):abbr(n.t,z));
      if(k==='day')el.textContent=rel(n.t,z);
      if(k==='venue')el.textContent=n.where?(hm(n.t,n.vtz||E.venue.tz)+' local at '+n.where):mode==='venue'?'Venue time in '+E.venue.city:hm(n.t,E.venue.tz)+' in '+E.venue.city+' ('+abbr(n.t,E.venue.tz)+') · '+WL[watch(n.t,z)]+' for you';
    });
    var cd=$('#ev-cd');
    if(cd){var d=n?Math.max(0,(live?n.end:n.t)-now):0,s=Math.floor(d/1000);
      var v=[Math.floor(s/86400),Math.floor(s%86400/3600),Math.floor(s%3600/60),s%60];
      $$('b',cd).forEach(function(b,i){b.textContent=String(v[i]).padStart(2,'0')});
      var dd=$('.d',cd);if(dd)dd.classList.toggle('hide',v[0]===0);
      var lab=$('#ev-cdl');if(lab)lab.textContent=live?(X.ends||'Session ends in about'):done?'':(n&&n.tba&&X.tbaCount)||X.count||'Starts in';}
    var nx=nextSes(now);
    $$('.ev-ses').forEach(function(r){var s=S[+r.dataset.i],k=st(s,now),rw=rel3(s.t,z);
      r.classList.toggle('past',k==='done');r.classList.toggle('now',k==='live');
      var p=$('[data-stp]',r);if(p){var res=+r.dataset.res||0,rs=res<0?' · results in':res?' · '+res+' result'+(res>1?'s':''):'';
        p.className='ev-stp'+(k==='live'?' live':k==='done'?' done':s===nx?' soon':rw?' today':'');
        p.textContent=k==='live'?'Live now':k==='done'?(rw==='Yesterday'||rw==='Today'?'Finished '+rw.toLowerCase():'Finished')+rs:s===nx?'Next up'+(rw?' · '+rw:''):rw}});
    if(lastMin!==Math.floor(now/60000)){lastMin=Math.floor(now/60000);if(lastDay&&lastDay!==ymd(now,z))regroup();counts();filter()}
  }
  var lastMin=-1;

  // ---- players + results file (events/data/<slug>.txt) — mirrors gen_results.py
  var P=E.players||{},lastTxt=null;
  var PAL=['#1E5EFF','#0D2240','#13A04A','#E2232A','#7A4BD1','#00A6A6','#C46A00','#2F4A7A'];
  function initials(n){var c=n.split(/[\s.\-']+/).filter(function(w){return w&&w[0]!==w[0].toLowerCase()}).map(function(w){return w[0]}).join('');return (c.slice(0,2)||n.slice(0,1)).toUpperCase()}
  function colour(n){var s=0;for(var i=0;i<n.length;i++)s+=n.charCodeAt(i);return PAL[s%PAL.length]}
  function avatar(n){var p=P[n]||{},ph=p.photo||'',src=ph?(ph.indexOf('/')>-1?ph:'/events/players/'+ph):'',tip=(p.full||n)+(p.captain?' ('+(E.infoLabel||'captain')+': '+p.captain+')':'');
    // photo first (badge shows the flag); no photo -> the flag fills the circle; neither -> initials
    var inner=src?'<img src="'+esc(src)+'" alt="" loading="lazy" decoding="async">':p.flag?'<i class="fl fi fis fi-'+esc(p.flag)+'" aria-hidden="true"></i>':'<i style="background:'+colour(n)+'">'+esc(initials(n))+'</i>';
    return '<span class="av'+(!src&&p.flag?' flag':'')+'" title="'+esc(tip)+'">'+inner+(src&&p.flag?'<span class="fi fi-'+esc(p.flag)+'" aria-hidden="true"></span>':'')+'</span>'}
  function matchLi(m){var a=m.a,b=m.b;
    if(m.sa==null)return '<li data-m class="mt"><span class="pl a">'+avatar(a)+'<b>'+esc(a)+'</b></span><span class="vs">vs</span><span class="pl b"><b>'+esc(b)+'</b>'+avatar(b)+'</span></li>';
    var wa=m.sa>m.sb,dr=m.sa===m.sb,ca=dr?'draw':wa?'win':'lose',cb=dr?'draw':wa?'lose':'win';
    return '<li data-m class="mt res"><span class="pl a '+ca+'">'+avatar(a)+'<b>'+esc(a)+'</b></span><span class="sc" aria-label="'+m.sa+' to '+m.sb+'">'+m.sa+'<i>–</i>'+m.sb+'</span><span class="pl b '+cb+'"><b>'+esc(b)+'</b>'+avatar(b)+'</span>'+(m.d?'<span class="dt">'+esc(m.d)+'</span>':'')+'</li>'}
  function plain(m){return m.pos?'P'+m.pos+' '+m.a:m.sa==null?m.a+' v '+m.b:m.a+' '+m.sa+'-'+m.sb+' '+m.b}
  // finishing-order results (F1 and other races): 'P1 Name' lines -> podium plus the rest of the top 10
  function posLi(m){var p=P[m.a]||{};return '<li data-m class="ps'+(m.pos<=3?' pod p'+m.pos:'')+'"><span class="pn">P'+m.pos+'</span>'+avatar(m.a)+'<b>'+esc(m.a)+'</b>'+(p.captain?'<small>'+esc(p.captain)+'</small>':'')+(m.d?'<span class="dt">'+esc(m.d)+'</span>':'')+'</li>'}
  function posList(list){var ps=list.filter(function(m){return m.pos});if(!ps.length)return '';
    var top=ps.filter(function(m){return m.pos<=3}),rest=ps.filter(function(m){return m.pos>3});
    return top.map(posLi).join('')+(rest.length?'<li class="ps-more"><details><summary>P4 to P'+rest[rest.length-1].pos+'</summary><ul>'+rest.map(posLi).join('')+'</ul></details></li>':'')}
  function parseTxt(txt){
    var out={updated:'',players:{},sessions:{}},sec=null,HDR=/^\[\s*(\d{4}-\d{2}-\d{2})\s+(\d{1,2}:\d{2}|[A-Za-z]+)\s*\]$/,RES=/^(.+?)\s+(\d+)\s*-\s*(\d+)\s+(.+?)(?:\s*\|\s*(.*))?$/,FIX=/^(.+?)\s+(?:v|vs|vs\.)\s+(.+)$/i,POS=/^P(\d{1,2})\s*[:.\-]?\s+(.+?)(?:\s*\|\s*(.*))?$/i;
    txt.replace(/\r/g,'').split('\n').forEach(function(raw){
      if(/^\s*#/.test(raw))return;var line=raw.split('#')[0].trim();if(!line)return;var low=line.toLowerCase(),m;
      if(low.indexOf('updated:')===0){out.updated=line.slice(8).trim();return}
      if(low==='[players]'){sec='players';return}
      if((m=HDR.exec(line))){sec=m[1]+'-'+(m[2].indexOf(':')>-1?('0'+m[2].replace(':','')).slice(-4):m[2][0].toLowerCase());out.sessions[sec]=out.sessions[sec]||[];return}
      if(sec==='players'){var p=line.split('|').map(function(x){return x.trim()});out.players[p[0]]={flag:(p[1]||'').toLowerCase(),photo:p[2]||'',captain:p[3]||'',full:p[4]||''};return}
      if(!sec)return;
      if((m=POS.exec(line))){out.sessions[sec].push({pos:+m[1],a:m[2].trim(),d:(m[3]||'').trim()});return}
      if((m=RES.exec(line))){out.sessions[sec].push({a:m[1].trim(),b:m[4].trim(),sa:+m[2],sb:+m[3],d:(m[5]||'').trim()});return}
      if((m=FIX.exec(line)))out.sessions[sec].push({a:m[1].trim(),b:m[2].trim()});
    });
    return out}
  var SES=$$('.ev-ses'),byId={};SES.forEach(function(r){byId[S[+r.dataset.i].id]=r});
  function applyData(d){
    Object.keys(d.players).forEach(function(k){P[k]=d.players[k]});
    Object.keys(d.sessions).forEach(function(id){var list=d.sessions[id],r=byId[id];if(!r){if(window.console)console.warn('Results file: no session called',id);return}
      if(!list.length)return;var i=+r.dataset.i;S[i].matches=list.map(plain);S[i].res=list;
      list.sort(function(x,y){return (x.pos||0)-(y.pos||0)});var ul=$('.ev-m',r);if(ul)ul.innerHTML=posList(list)||list.map(matchLi).join('');
      r.dataset.res=list.some(function(m){return m.pos})?-1:list.filter(function(m){return m.sa!=null}).length});
    var u=$('#ev-updt');if(u&&d.updated)u.textContent=d.updated;
  }
  function loadData(){
    if(!E.dataUrl||!window.fetch)return;
    fetch(E.dataUrl,{cache:'no-cache'}).then(function(r){return r.ok?r.text():Promise.reject(r.status)}).then(function(t){
      if(t===lastTxt)return;lastTxt=t;applyData(parseTxt(t));renderSched();regroup();counts();filter();tick();renderTable();renderPoints();
    }).catch(function(e){if(window.console)console.warn('Results file not loaded',e)});
  }

  // ---- schedule: times in the visitor's zone, grouped by THEIR date, with Today / Tomorrow / Yesterday
  function rel3(t,z){var a=ymd(t,z),n=Date.now();return a===ymd(n,z)?'Today':a===ymd(n+864e5,z)?'Tomorrow':a===ymd(n-864e5,z)?'Yesterday':''}
  function renderSched(){
    var z=Z(),others=cities.filter(function(c){return c.tz!==z}).slice(0,4);
    SES.forEach(function(r){
      var s=S[+r.dataset.i];
      if(s.tba){$('.ev-lt',r).textContent=fmt(s.t,E.venue.tz,{weekday:'short',day:'numeric',month:'short'});$('.ev-ld',r).textContent='Time TBC';$('.ev-vt',r).textContent=s.where||(E.venue.name+', '+E.venue.city);var pc0=$('.ev-pc',r);if(pc0)pc0.innerHTML='';r.classList.remove('w1','w2','w3');return}
      var w=watch(s.t,z);
      $('.ev-lt',r).textContent=hm(s.t,z);
      $('.ev-ld',r).textContent=abbr(s.t,z);
      $('.ev-vt',r).textContent=s.where?(s.where+' · '+hm(s.t,s.vtz||E.venue.tz)+' local'+(mode==='venue'?'':' · '+WL[w]+' for you')):mode==='venue'?s.fmt+' · '+(s.desc||(s.n+(s.n===1?' match':' matches'))):(hm(s.t,E.venue.tz)+' '+day(s.t,E.venue.tz)+' in '+E.venue.city+' · '+WL[w]+' for you');
      var pc=$('.ev-pc',r);if(pc)pc.innerHTML=others.map(function(c){var dd=ymd(s.t,c.tz)!==ymd(s.t,z);return '<span>'+(c.cc?flag(c.cc):'')+esc(short(c))+' <b>'+hm(s.t,c.tz)+'</b>'+(dd?' '+wd(s.t,c.tz):'')+'</span>'}).join('');
      r.classList.remove('w1','w2','w3');r.classList.add('w'+w);
    });
    var cap=$('#ev-schz');if(cap)cap.textContent=mode==='venue'?E.venue.city+' time':short(me)+' time';
  }
  var schedBox=$('#ev-sched'),lastDay='';
  function regroup(){
    if(!schedBox)return;var z=Z(),groups={},order=[];
    SES.forEach(function(r){var s=S[+r.dataset.i],k=s.tba?ymd(s.t,E.venue.tz):ymd(s.t,z);if(!groups[k]){groups[k]=[];order.push(k)}groups[k].push(r)});
    var rev=tab==='done';if(rev)order.reverse();
    var frag=document.createDocumentFragment();
    order.forEach(function(k){var list=rev?groups[k].slice().reverse():groups[k],s0=S[+list[0].dataset.i],rw=rel3(s0.t,z),rounds=[];
      list.forEach(function(r){S[+r.dataset.i].rounds.forEach(function(x){var n=(E.roundNames||{})[x]||x;if(rounds.indexOf(n)<0)rounds.push(n)})});
      var dz=s0.tba?E.venue.tz:z;if(s0.tba)rw=rel3(s0.t,E.venue.tz);
      var d=document.createElement('div');d.className='ev-day'+(rw?' rel-'+rw.toLowerCase():'');
      d.innerHTML='<div class="ev-dayhd"><b>'+(rw?'<span class="ev-rel">'+rw+'</span>':'')+esc(fmt(s0.t,dz,{weekday:'long',day:'numeric',month:'long',year:s0.tba?'numeric':undefined}))+'</b><span>'+esc(rounds.join(' / '))+' · '+(mode==='venue'||s0.tba?esc(E.venue.city)+' date':'your date')+'</span></div>';
      list.forEach(function(r){d.appendChild(r)});frag.appendChild(d)});
    schedBox.innerHTML='';schedBox.appendChild(frag);lastDay=ymd(Date.now(),z);
  }
  var tab=null,rd=E.roundDefault||'all',q=$('#ev-q');
  function kind(s,now){var k=st(s,now);return {k:k,today:k==='live'||ymd(s.t,Z())===ymd(now,Z())}}
  function counts(){var now=Date.now(),c={today:0,up:0,done:0,all:S.length};S.forEach(function(s){var x=kind(s,now);if(x.today)c.today++;if(x.k==='up')c.up++;if(x.k==='done')c.done++});
    $$('#ev-tabs button').forEach(function(b){var n=$('.n',b);if(!n){n=document.createElement('span');n.className='n';b.appendChild(n)}n.textContent=c[b.dataset.st]});
    if(tab===null){tab=c.today?'today':c.up?'up':'done';tabUpd();regroup()}}
  function tabUpd(){$$('#ev-tabs button').forEach(function(b){var on=b.dataset.st===tab;b.classList.toggle('on',on);b.setAttribute('aria-selected',on)})}
  function nextDayTxt(){var n=nextSes(Date.now());return n?' The next session is '+rel(n.t,Z()).replace(/^Today,/,'today,').replace(/^Tomorrow,/,'tomorrow,')+' at '+hm(n.t,Z())+'.':''}
  function filter(){
    var t=(q&&q.value||'').toLowerCase().trim(),now=Date.now(),shown=0;
    $$('.ev-day',schedBox).forEach(function(d){
      var any=0;
      $$('.ev-ses',d).forEach(function(r){
        var s=S[+r.dataset.i],x=kind(s,now),inTab=tab==='all'||tab===null||(tab==='today'?x.today:x.k===tab);
        var ok=(rd==='all'||s.rounds.indexOf(rd)>-1||(s.tags||[]).indexOf(rd)>-1)&&(t||inTab);
        var lis=$$('.ev-m li[data-m]',r),hit=!t;
        lis.forEach(function(li){var m=t&&li.textContent.toLowerCase().indexOf(t)>-1;li.classList.toggle('hit',!!m);if(m)hit=true});
        r.style.display=ok&&hit?'':'none';if(ok&&hit)any++;
      });
      d.style.display=any?'':'none';shown+=any;
    });
    var EMPTY={today:'No sessions today.'+nextDayTxt(),up:X.noneUp||'No upcoming sessions. The tournament has finished, so check the Completed tab for results.',done:'No finished sessions yet.'+nextDayTxt(),all:'No sessions match.'};
    var em=$('#ev-empty');if(em){em.style.display=shown?'none':'block';em.textContent=t?'No sessions match "'+(q.value||'')+'". Players for later rounds appear once earlier rounds finish.':EMPTY[tab||'all']}
  }
  $$('#ev-tabs button').forEach(function(b){b.addEventListener('click',function(){tab=b.dataset.st;tabUpd();regroup();filter()})});
  $$('#ev-rounds .ev-chip').forEach(function(c){c.addEventListener('click',function(){
    $$('#ev-rounds .ev-chip').forEach(function(x){x.classList.remove('on');x.setAttribute('aria-pressed','false')});
    c.classList.add('on');c.setAttribute('aria-pressed','true');rd=c.dataset.r;filter()})});
  if(q)q.addEventListener('input',filter);

  // ---- add to calendar: Google Calendar / Outlook links (pre-filled, times sent in UTC so each calendar shows the visitor's own time)
  function icsDate(t){return new Date(t).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'')}
  function isoZ(t){return new Date(t).toISOString().replace(/\.\d{3}/,'')}
  function icsEsc(s){return String(s).replace(/([,;\\])/g,'\\$1').replace(/\n/g,'\\n')}
  function calTitle(s){return E.short+': '+(s.title||s.label)}
  function calLoc(){return E.venue.name+', '+E.venue.city}
  function calBody(s){return (s.matches.length?s.matches.join('\n')+'\n\n':'')+(s.tba?(E.tbaText||'Kick-off time to be confirmed')+'. ':'Starts '+hm(s.t,s.vtz||E.venue.tz)+' '+abbr(s.t,s.vtz||E.venue.tz)+' in '+(s.city||E.venue.city)+'. ')+(s.exp?'Expected start time, not yet confirmed. ':'')+(X.change||'Times and order of play can change.')+'\nLive schedule in your time zone: '+E.url}
  function ymdV(t,plus){var d=new Date(t+(plus||0)*864e5);return fmt(d.getTime(),E.venue.tz,{year:'numeric'})+'-'+fmt(d.getTime(),E.venue.tz,{month:'2-digit'})+'-'+fmt(d.getTime(),E.venue.tz,{day:'2-digit'})}
  function calLoc2(s){return s.where||calLoc()}
  function enc(x){return encodeURIComponent(x)}
  function calUrl(p,s){
    var dts=s.tba?ymdV(s.t+36e5).replace(/-/g,'')+'/'+ymdV(s.t+36e5,1).replace(/-/g,''):icsDate(s.t)+'/'+icsDate(s.end);
    if(p==='google')return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text='+enc(calTitle(s))+'&dates='+dts+'&details='+enc(calBody(s))+'&location='+enc(calLoc2(s));
    var host=p==='office'?'https://outlook.office.com':'https://outlook.live.com';
    var se=s.tba?'&allday=true&startdt='+ymdV(s.t+36e5)+'&enddt='+ymdV(s.t+36e5,1):'&startdt='+enc(isoZ(s.t))+'&enddt='+enc(isoZ(s.end));
    return host+'/calendar/0/action/compose?rru=addevent&path=%2Fcalendar%2Faction%2Fcompose&subject='+enc(calTitle(s))+se+'&body='+enc(calBody(s))+'&location='+enc(calLoc2(s));
  }
  function vevent(s){return ['BEGIN:VEVENT','UID:'+E.slug+'-'+s.id+'@timezonebudy.com','DTSTAMP:'+icsDate(Date.now()),s.tba?'DTSTART;VALUE=DATE:'+ymdV(s.t+36e5).replace(/-/g,''):'DTSTART:'+icsDate(s.t),s.tba?'DTEND;VALUE=DATE:'+ymdV(s.t+36e5,1).replace(/-/g,''):'DTEND:'+icsDate(s.end),
    'SUMMARY:'+icsEsc(calTitle(s)),'LOCATION:'+icsEsc(calLoc2(s)),'DESCRIPTION:'+icsEsc(calBody(s)),'END:VEVENT'].join('\r\n')}
  function dlIcs(list,name){
    var txt=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//TimezoneBuddy//Events//EN','CALSCALE:GREGORIAN'].concat(list.map(vevent)).concat(['END:VCALENDAR']).join('\r\n');
    var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([txt],{type:'text/calendar'}));a.download=name+'.ics';document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(a.href);a.remove()},500);
  }
  var cm=document.createElement('div'),cmBg=document.createElement('div'),cmList=[],cmName='',cmBtn=null;
  cm.className='ev-calmenu';cm.setAttribute('role','dialog');cm.setAttribute('aria-label','Add to calendar');cm.hidden=true;
  cm.innerHTML='<div class="ev-calhd"><div><b>Add to your calendar</b><span class="ev-calsub"></span></div><button type="button" class="ev-calx" aria-label="Close">×</button></div>'+
    '<a class="ev-calopt" data-cal="google" target="_blank" rel="noopener"><span class="ev-calic g"><i class="ti ti-brand-google" aria-hidden="true"></i></span><span><b>Google Calendar</b><small>Opens with everything filled in</small></span></a>'+
    '<a class="ev-calopt" data-cal="outlook" target="_blank" rel="noopener"><span class="ev-calic o"><i class="ti ti-brand-windows" aria-hidden="true"></i></span><span><b>Outlook.com</b><small>Personal Microsoft account</small></span></a>'+
    '<a class="ev-calopt" data-cal="office" target="_blank" rel="noopener"><span class="ev-calic m"><i class="ti ti-building" aria-hidden="true"></i></span><span><b>Microsoft 365</b><small>Work or school Outlook</small></span></a>'+
    '<button type="button" class="ev-calopt" data-cal="ics"><span class="ev-calic a"><i class="ti ti-brand-apple" aria-hidden="true"></i></span><span><b>Apple Calendar or other</b><small>Downloads a calendar file</small></span></button>'+
    '<p class="ev-calnote"></p>';
  cmBg.className='ev-calbg';cmBg.hidden=true;document.body.appendChild(cmBg);document.body.appendChild(cm);
  function closeCal(){if(cm.hidden)return;cm.hidden=true;cmBg.hidden=true;if(cmBtn)cmBtn.focus({preventScroll:true})}
  function openCal(btn,list,name){
    cmList=list;cmName=name;cmBtn=btn;var multi=list.length>1,s=list[0],z=Z();
    $('.ev-calsub',cm).textContent=multi?list.length+' sessions':(s.tba?s.label+' · '+dlong(s.t)+' (all-day, time TBC)':s.label+' · '+rel(s.t,z)+', '+hm(s.t,z)+' '+abbr(s.t,z));
    $$('a.ev-calopt',cm).forEach(function(a){a.hidden=multi;if(!multi)a.href=calUrl(a.dataset.cal,s)});
    var ics=$('[data-cal=ics]',cm);$('b',ics).textContent=multi?'Download all '+list.length+' sessions':'Apple Calendar or other';
    $('small',ics).textContent=multi?'One file for Google, Outlook or Apple Calendar':'Downloads a calendar file';
    $('.ev-calnote',cm).textContent=multi?'Google and Outlook links add one session at a time. Use the "Calendar" button on any session to add it directly.':s.tba?'Added as an all-day event. '+(X.tbaNote||'Update it once the kick-off time is announced.'):'Your calendar shows the start time in your own time zone.';
    cm.hidden=false;
    var mob=window.matchMedia('(max-width:820px)').matches;cmBg.hidden=!mob;
    if(mob){cm.style.top='';cm.style.left=''}else{
      var r=btn.getBoundingClientRect(),w=cm.offsetWidth,h=cm.offsetHeight,left=Math.min(Math.max(12,r.right-w),window.innerWidth-w-12),top=r.bottom+8;
      if(top+h>window.innerHeight-12&&r.top-h-8>12)top=r.top-h-8;
      cm.style.left=(left+window.scrollX)+'px';cm.style.top=(top+window.scrollY)+'px';}
    var first=$('.ev-calopt:not([hidden])',cm);if(first)first.focus({preventScroll:true});
  }
  cm.addEventListener('click',function(e){
    if(e.target.closest('.ev-calx')){closeCal();return}
    var o=e.target.closest('.ev-calopt');if(!o)return;
    if(o.dataset.cal==='ics')dlIcs(cmList,cmName);
    setTimeout(closeCal,50);
  });
  cmBg.addEventListener('click',closeCal);
  document.addEventListener('keydown',function(e){if(e.key==='Escape')closeCal()});
  window.addEventListener('resize',closeCal);
  document.addEventListener('click',function(e){
    var b=e.target.closest('[data-ics]');
    if(!b){if(!cm.hidden&&!cm.contains(e.target))closeCal();return}
    e.preventDefault();
    if(!cm.hidden&&cmBtn===b){closeCal();return}
    var k=b.dataset.ics,now=Date.now(),list=k==='all'?S.filter(function(s){return s.end>now}):k==='next'?[nextSes(now)].filter(Boolean):k==='final'?S.slice(-1):[S[+k]];
    if(list.length)openCal(b,list,E.slug+(k==='all'?'-remaining-sessions':k==='final'?'-final':'-'+list[0].id));
  });

  // ---- your cities
  var cmpSel=$('#ev-cmp-s'),cmpBox=$('#ev-cities'),addIn=$('#ev-add');
  var REF=(E.refTimes||[]).map(function(r){return {t:Date.parse(r.utc),label:r.label}});
  if(cmpSel){cmpSel.innerHTML=REF.map(function(r,i){return '<option value="r'+i+'">'+esc(r.label)+'</option>'}).join('')+S.map(function(s,i){return s.tba?'':'<option value="'+i+'">'+esc(day(s.t,E.venue.tz)+' · '+(s.title||s.label))+'</option>'}).join('');
    var n0=nextSes(Date.now());if(E.cmpDefault!=null&&S[E.cmpDefault].end>Date.now())n0=S[E.cmpDefault];if(E.txt&&(!n0||n0.tba)){var tm=S.filter(function(x){return !x.tba});n0=tm.filter(function(x){return x.end>Date.now()})[0]||tm[tm.length-1]}cmpSel.value=REF.length?'r'+(E.refDefault||0):(n0?S.indexOf(n0):S.length-1);cmpSel.addEventListener('change',renderCmp);}
  // hook for page add-ons (event-live.js): current visitor city + formatters, and an event whenever they change
  window.EV={data:E,S:S,me:function(){return me},hm:hm,day:day,rel:rel,abbr:abbr,ymd:ymd,short:short,flag:flag,watch:watch,WL:WL};
  function fireUpd(){setTimeout(function(){document.dispatchEvent(new CustomEvent('ev:update'))},0)}
  function saveCities(){LS.set('ev-cities',cities)}
  function others(){return cities.filter(function(c){return c.tz!==me.tz||short(c)!==short(me)})}
  function renderCmp(){
    meChip();fireUpd();
    if(!cmpBox)return;var v=cmpSel.value,s=v.charAt(0)==='r'?REF[+v.slice(1)]:S[+v],list=[me].concat(others());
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
  function vtick(){var n=Date.now();if(vclock)vclock.textContent=hm(n,E.venue.tz)+' '+abbr(n,E.venue.tz);$$('[data-clock-tz]').forEach(function(c){c.textContent=hm(n,c.dataset.clockTz)+' '+abbr(n,c.dataset.clockTz)})}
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

  // ---- standings (round-robin team events): 4 win, 2 draw, bonus points via '| Bonus: Team, Team', +3 for a Grand Slam
  var tbody=$('#ev-table tbody');
  function renderTable(){
    if(!tbody||!E.table)return;var T={};E.table.forEach(function(t){T[t]={p:0,w:0,d:0,l:0,pf:0,pa:0,bp:0}});
    S.forEach(function(s){(s.res||[]).forEach(function(m){if(m.sa==null||!T[m.a]||!T[m.b])return;var A=T[m.a],B=T[m.b];
      A.p++;B.p++;A.pf+=m.sa;A.pa+=m.sb;B.pf+=m.sb;B.pa+=m.sa;
      if(m.sa>m.sb){A.w++;B.l++}else if(m.sa<m.sb){B.w++;A.l++}else{A.d++;B.d++}
      var d=(m.d||'').toLowerCase(),i=d.indexOf('bonus:');if(i>-1)d.slice(i+6).split(',').forEach(function(n){n=n.trim();E.table.forEach(function(t){if(t.toLowerCase()===n)T[t].bp++})})})});
    var rows=E.table.map(function(t){var v=T[t],gs=v.w===E.table.length-1?3:0;return {t:t,v:v,pd:v.pf-v.pa,gs:gs,pts:v.w*4+v.d*2+v.bp+gs}});
    rows.sort(function(a,b){return b.pts-a.pts||b.pd-a.pd||b.v.pf-a.v.pf||(a.t<b.t?-1:1)});
    tbody.innerHTML=rows.map(function(r,i){var v=r.v;return '<tr'+(i===0&&v.p?' class="lead"':'')+'><td>'+(i+1)+'</td><td class="tm">'+avatar(r.t)+'<b>'+esc(r.t)+'</b></td><td>'+v.p+'</td><td>'+v.w+'</td><td>'+v.d+'</td><td>'+v.l+'</td><td class="hide-s">'+v.pf+'</td><td class="hide-s">'+v.pa+'</td><td>'+(r.pd>0?'+':'')+r.pd+'</td><td>'+(v.bp+r.gs)+'</td><td><b>'+r.pts+'</b></td></tr>'}).join('');
  }
  var pbody=$('#ev-pts tbody'),tbody2=$('#ev-teams tbody');
  function renderPoints(){
    if(!pbody||!E.points)return;var D={},T={};
    (E.drivers||Object.keys(P)).forEach(function(n){D[n]={pts:0,w:0,pod:0}});
    S.forEach(function(s){var sc=E.points[s.kind];if(!sc)return;(s.res||[]).forEach(function(m){if(!m.pos)return;
      var d=D[m.a]||(D[m.a]={pts:0,w:0,pod:0});d.pts+=sc[m.pos-1]||0;if(s.kind==='race'){if(m.pos===1)d.w++;if(m.pos<=3)d.pod++}})});
    var rows=Object.keys(D).map(function(n){return {n:n,v:D[n]}}).sort(function(a,b){return b.v.pts-a.v.pts||b.v.w-a.v.w||b.v.pod-a.v.pod||(a.n<b.n?-1:1)});
    pbody.innerHTML=rows.map(function(r,i){var p=P[r.n]||{};return '<tr'+(i===0&&r.v.pts?' class="lead"':'')+'><td>'+(i+1)+'</td><td class="tm">'+avatar(r.n)+'<b>'+esc(r.n)+'</b></td><td class="hide-s">'+esc(p.captain||'')+'</td><td>'+r.v.w+'</td><td>'+r.v.pod+'</td><td><b>'+r.v.pts+'</b></td></tr>'}).join('');
    if(tbody2){rows.forEach(function(r){var t=(P[r.n]||{}).captain;if(!t)return;(T[t]=T[t]||{pts:0,w:0}).pts+=r.v.pts;T[t].w+=r.v.w});
      tbody2.innerHTML=Object.keys(T).map(function(t){return {t:t,v:T[t]}}).sort(function(a,b){return b.v.pts-a.v.pts||b.v.w-a.v.w||(a.t<b.t?-1:1)}).map(function(r,i){return '<tr'+(i===0&&r.v.pts?' class="lead"':'')+'><td>'+(i+1)+'</td><td class="tl"><b>'+esc(r.t)+'</b></td><td>'+r.v.w+'</td><td><b>'+r.v.pts+'</b></td></tr>'}).join('')}
  }
  function all(){renderSched();regroup();tick();renderCmp();filter();renderTable();renderPoints()}
  // nav.js 24h / AM-PM button calls onFmtChange()
  var prevFmt=window.onFmtChange;window.onFmtChange=function(){if(typeof prevFmt==='function')prevFmt();all();vtick()};
  segUpd();all();vtick();loadData();
  setInterval(function(){tick();vtick()},1000);
  setInterval(loadData,5*60*1000);
  document.addEventListener('visibilitychange',function(){if(!document.hidden)loadData()});
})();
