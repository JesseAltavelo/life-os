// Life OS helper worker.
// 1) Read proxy: fetches your Google Calendar secret iCal address (Google blocks direct browser access). Only calendar.google.com.
// 2) To-do sync: writes ONLY your Life OS to-dos (tagged #lifeos-todo) to your main Google Calendar. Needs the KEY secret.
const O='https://jessealtavelo.github.io',CAL='https://www.googleapis.com/calendar/v3/calendars/primary/events/';
const GH='https://www.googleapis.com/auth/googlehealth',SCOPES='https://www.googleapis.com/auth/calendar.events',HSCOPES=[GH+'.activity_and_fitness.readonly',GH+'.activity_and_fitness.writeonly',GH+'.sleep.readonly',GH+'.health_metrics_and_measurements.readonly'].join(' ');
const pad=n=>String(n).padStart(2,'0'),hm=m=>pad(m/60|0)+':'+pad(m%60)+':00';
async function token(env,k='rt'){const rt=await env.TOK.get(k);if(!rt)throw Error('Not connected: open /auth/start?k=YOURKEY once');
 const r=await fetch('https://oauth2.googleapis.com/token',{method:'POST',body:new URLSearchParams({client_id:env.CID,client_secret:env.CSECRET,refresh_token:rt,grant_type:'refresh_token'})});
 const j=await r.json();if(!j.access_token)throw Error('Token error: '+JSON.stringify(j));return j.access_token}
function body(t){const done=t.done,e={summary:(done?'✓ ':'')+t.title,description:(t.desc?t.desc+'\n\n':'')+'Life OS to-do #lifeos-todo',colorId:done?'8':'11',reminders:{useDefault:false}};
 if(t.time){const s=+t.time.slice(0,2)*60+ +t.time.slice(3),en=Math.min(s+(+t.dur||30),1439);e.start={dateTime:`${t.date}T${hm(s)}`,timeZone:t.tz};e.end={dateTime:`${t.date}T${hm(en)}`,timeZone:t.tz}}
 else{const d=new Date(t.date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+1);e.start={date:t.date};e.end={date:d.toISOString().slice(0,10)}}return e}
export default{async fetch(req,env){
 const url=new URL(req.url),p=url.pathname,h={'Access-Control-Allow-Origin':O,'Access-Control-Allow-Headers':'x-key,content-type','Access-Control-Allow-Methods':'GET,POST,DELETE,OPTIONS'};
 if(req.method==='OPTIONS')return new Response(null,{headers:h});
 if(p==='/auth/start'){if(url.searchParams.get('k')!==env.KEY)return new Response('wrong key',{status:403});
  return Response.redirect('https://accounts.google.com/o/oauth2/v2/auth?'+new URLSearchParams({client_id:env.CID,redirect_uri:url.origin+'/auth/cb',response_type:'code',...(url.searchParams.get('h')?{scope:HSCOPES,state:env.KEY+':h'}:{scope:SCOPES,state:env.KEY}),access_type:'offline',prompt:'consent'}),302)}
 if(p==='/auth/cb'){const st=url.searchParams.get('state')||'',hk=st===env.KEY+':h';if(st!==env.KEY&&!hk)return new Response('bad state',{status:403});
  const r=await fetch('https://oauth2.googleapis.com/token',{method:'POST',body:new URLSearchParams({code:url.searchParams.get('code'),client_id:env.CID,client_secret:env.CSECRET,redirect_uri:url.origin+'/auth/cb',grant_type:'authorization_code'})}),j=await r.json();
  if(!j.refresh_token)return new Response('No refresh token: '+JSON.stringify(j),{status:400});await env.TOK.put(hk?'rth':'rt',j.refresh_token);
  return new Response('<meta name=viewport content="width=device-width"><body style="font:20px system-ui;padding:30px">Connected ✓ You can close this and return to Life OS.',{headers:{'Content-Type':'text/html; charset=utf-8'}})}
 // 3) Google Health: pass-through to health.googleapis.com/v4/users/me/ (read only). Body: {path, method, body}.
 if(p==='/gh'){if(req.headers.get('x-key')!==env.KEY)return new Response('wrong key',{status:403,headers:h});
  try{const q=await req.json(),path=String(q.path||'');if(!/^(dataTypes\/[a-z-]+\/dataPoints(:dailyRollUp|:rollUp)?(\?[^#]*)?|identity)$/.test(path))return new Response('path not allowed',{status:400,headers:h});
   const m=q.method==='POST'?'POST':'GET';if(m==='POST'&&!/:(dailyRollUp|rollUp)$/.test(path)&&path!=='dataTypes/exercise/dataPoints')return new Response('write not allowed',{status:400,headers:h});const at=await token(env,'rth');
   const r=await fetch('https://health.googleapis.com/v4/users/me/'+path,{method:m,headers:{Authorization:'Bearer '+at,Accept:'application/json','Content-Type':'application/json'},body:m==='POST'?JSON.stringify(q.body||{}):undefined});
   let tx=await r.text();if(r.status===403){try{const ti=await (await fetch('https://oauth2.googleapis.com/tokeninfo?access_token='+at)).json(),sc=String(ti.scope||'').split(' ').map(x=>x.replace('https://www.googleapis.com/auth/','')).join(', ');let j={};try{j=JSON.parse(tx)}catch(e){}const msg=((j.error&&j.error.message)||tx).slice(0,200);tx=JSON.stringify({error:{message:msg+' | token has: '+sc}})}catch(e){}}
   try{await env.TOK.put('dbg:'+path.split('?')[0].replace(/[^a-z:-]/gi,'_'),JSON.stringify({t:Date.now(),st:r.status,q:q.body||null,r:tx.slice(0,6000)}),{expirationTtl:172800})}catch(e){}
   return new Response(tx,{status:r.status,headers:{...h,'Content-Type':'application/json'}})}catch(e){try{await env.TOK.put('dbg:error',JSON.stringify({t:Date.now(),e:String(e.message)}),{expirationTtl:172800})}catch(x){}return new Response(JSON.stringify({error:String(e.message)}),{status:500,headers:{...h,'Content-Type':'application/json'}})}}
 // 4) Calendar read: all events of the main calendar for a window, straight from the Calendar API (the iCal feed can lag for hours).
 if(p==='/events'){if(req.headers.get('x-key')!==env.KEY)return new Response('wrong key',{status:403,headers:h});
  try{const at=await token(env),A={Authorization:'Bearer '+at},out=[];let pt='';const q={timeMin:new Date(Date.now()-8*864e5).toISOString(),timeMax:new Date(Date.now()+71*864e5).toISOString(),singleEvents:'true',maxResults:'2500',fields:'nextPageToken,items(id,iCalUID,status,summary,description,start,end,recurringEventId)'};
   for(let i=0;i<5;i++){const r=await fetch(CAL.slice(0,-1)+'?'+new URLSearchParams(pt?{...q,pageToken:pt}:q),{headers:A});if(!r.ok)return new Response(await r.text(),{status:r.status,headers:h});const j=await r.json();
    (j.items||[]).forEach(e=>{if(e.status==='cancelled'||!e.start)return;out.push({id:e.id,u:e.iCalUID||'',t:e.summary||'',d:(e.description||'').slice(0,600),s:e.start.dateTime||e.start.date,e:(e.end&&(e.end.dateTime||e.end.date))||'',ad:!!e.start.date,rc:e.recurringEventId?1:0})});pt=j.nextPageToken;if(!pt)break}
   return new Response(JSON.stringify(out),{headers:{...h,'Content-Type':'application/json'}})}catch(e){return new Response(String(e.message),{status:500,headers:h})}}
 if(p==='/todo'){if(req.headers.get('x-key')!==env.KEY)return new Response('wrong key',{status:403,headers:h});
  try{const at=await token(env),A={Authorization:'Bearer '+at,'Content-Type':'application/json'};
   // List Life OS to-do events straight from the Calendar API, so moves in Google show up at once (the iCal feed can lag for hours).
   if(req.method==='GET'){const out=[];let pt='';const q={timeMin:new Date(Date.now()-14*864e5).toISOString(),timeMax:new Date(Date.now()+120*864e5).toISOString(),singleEvents:'true',maxResults:'2500',fields:'nextPageToken,items(id,status,summary,start,end)'};
    for(let i=0;i<5;i++){const r=await fetch(CAL.slice(0,-1)+'?'+new URLSearchParams(pt?{...q,pageToken:pt}:q),{headers:A});if(!r.ok)return new Response(await r.text(),{status:r.status,headers:h});const j=await r.json();
     (j.items||[]).forEach(e=>{if(e.id&&e.id.startsWith('lo')&&e.status!=='cancelled')out.push({id:e.id.slice(2),t:(e.summary||'').replace(/^✓ /,''),s:e.start&&(e.start.dateTime||e.start.date),e:e.end&&(e.end.dateTime||e.end.date),ad:!!(e.start&&e.start.date)})});pt=j.nextPageToken;if(!pt)break}
    return new Response(JSON.stringify(out),{headers:{...h,'Content-Type':'application/json'}})}
   if(req.method==='DELETE'){const r=await fetch(CAL+'lo'+url.searchParams.get('id'),{method:'DELETE',headers:A});return new Response(null,{status:r.status===410?404:r.status,headers:h})}
   const t=await req.json(),id='lo'+t.id,b=JSON.stringify(body(t));
   let r=await fetch(CAL+id,{method:'PUT',headers:A,body:b});
   if(r.status===404)r=await fetch(CAL.slice(0,-1),{method:'POST',headers:A,body:JSON.stringify({...JSON.parse(b),id})});
   return new Response(await r.text(),{status:r.ok?200:r.status,headers:h})}catch(e){return new Response(String(e.message),{status:500,headers:h})}}
 const u=url.searchParams.get('u');let x;try{x=new URL(u)}catch{return new Response('bad url',{status:400,headers:h})}
 if(x.hostname!=='calendar.google.com')return new Response('only calendar.google.com',{status:403,headers:h});
 const r=await fetch(x);return new Response(r.body,{status:r.status,headers:{...h,'Content-Type':'text/calendar; charset=utf-8'}})}}
