/* Life OS games 2 and 3: the Gym and the Trek.
   Loaded before app.js. Top-level code here only defines things; it uses app.js globals (S, save, go, tpls, ...) at call time. */

/* ---------- pixel helpers ---------- */
const pxF=(c,x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)};
function pxPoly(c,pts,col){const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]);c.fillStyle=col;const n=pts.length;
 for(let y=Math.floor(Math.min(...ys));y<=Math.ceil(Math.max(...ys));y++)for(let x=Math.floor(Math.min(...xs));x<=Math.ceil(Math.max(...xs));x++){const px=x+.5,py=y+.5;let s=0,ok=true;
  for(let i=0;i<n;i++){const a=pts[i],b=pts[(i+1)%n],cr=(b[0]-a[0])*(py-a[1])-(b[1]-a[1])*(px-a[0]);if(cr!==0){if(!s)s=Math.sign(cr);else if(Math.sign(cr)!==s){ok=false;break}}}
  if(ok)c.fillRect(x,y,1,1)}}
function pxRidge(c,W,H,pk,col,snow,top){for(let x=0;x<W;x++){let y=H;pk.forEach(([a,b,s])=>{y=Math.min(y,Math.round(b+Math.abs(x-a)*s))});pxF(c,x,y,1,H-y,col);if(top)pxF(c,x,y,1,1,top);if(snow!=null&&y<snow)pxF(c,x,y,1,Math.min(4,snow-y),'#f4f8fb')}}
function pxWave(c,W,H,base,amp,per,ph,col,top){for(let x=0;x<W;x++){const y=Math.round(base+Math.sin((x+ph)/per)*amp+Math.sin((x+ph)/(per*.37))*amp*.4);pxF(c,x,y,1,H-y,col);if(top)pxF(c,x,y,1,1,top)}}
function pxDisc(c,cx,cy,r,col){for(let y=-r;y<=r;y++)for(let x=-r;x<=r;x++)if(x*x+y*y<=r*r+r*.6)pxF(c,cx+x,cy+y,1,1,col)}
function pxSky(c,W,bands,bh){bands.forEach((col,i)=>{pxF(c,0,i*bh,W,bh,col);if(i<bands.length-1)for(let x=i%2;x<W;x+=2)pxF(c,x,i*bh+bh-1,1,1,bands[i+1])})}
function pxSprite(c,x,y,rows,pal){rows.forEach((r,j)=>{for(let i=0;i<r.length;i++){const k=pal[r[i]];if(k)pxF(c,x+i,y+j,1,1,k)}})}
function pxRand(seed){let s=seed>>>0||1;return()=>{s^=s<<13;s^=s>>>17;s^=s<<5;return((s>>>0)%1e6)/1e6}}
function pxHash(str){let h=2166136261;for(let i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0}
const PX_FONT={A:['010','101','111','101','101'],B:['110','101','110','101','110'],C:['011','100','100','100','011'],D:['110','101','101','101','110'],E:['111','100','110','100','111'],F:['111','100','110','100','100'],G:['011','100','101','101','011'],H:['101','101','111','101','101'],I:['111','010','010','010','111'],K:['101','101','110','101','101'],L:['100','100','100','100','111'],M:['101','111','111','101','101'],N:['101','111','111','111','101'],O:['010','101','101','101','010'],P:['111','101','111','100','100'],R:['110','101','110','101','101'],S:['011','100','010','001','110'],T:['111','010','010','010','010'],U:['101','101','101','101','111'],Y:['101','101','010','010','010'],' ':['000','000','000','000','000']};

/* ---------- Gym: strength data ---------- */
const GY_MUS=['traps','shoulders','rdelt','chest','biceps','triceps','forearms','abs','lats','lowback','glutes','quads','hams','calves'];
const GY_MN={traps:'Traps',shoulders:'Shoulders',rdelt:'Rear shoulders',chest:'Chest',biceps:'Biceps',triceps:'Triceps',forearms:'Forearms',abs:'Abs',lats:'Lats',lowback:'Lower back',glutes:'Glutes',quads:'Quads',hams:'Hamstrings',calves:'Calves'};
const GY_RANK=['Untrained','Beginner','Novice','Intermediate','Advanced','Elite'];
const GY_RC=[['#c0cbdc','#c0cbdc','#8b9bb4'],['#2ce8f5','#0099db','#124e89'],['#63c74d','#3e8948','#265c42'],['#fee761','#feae34','#f77622'],['#f6757a','#e43b44','#a22633'],['#b55088','#68386c','#3e2731']];
// Strength Level standards for men at 80 kg bodyweight (strengthlevel.com, read 1 Dec 2026): beginner, novice, intermediate, advanced, elite.
// Types: d = kg per dumbbell, b = kg barbell or machine total, r = bodyweight reps, w = bodyweight plus added kg against the machine standard.
// Other bodyweights scale linearly. An RDL counts as barbell unless the name says dumbbell or DB.
const GY_STD=[
 [/rear.?delt|reverse fl/i,'d',[3,9,17,29,42],'rdelt traps','Dumbbell reverse fly'],
 [/face ?pull/i,'b',[15,29,47,69,95],'rdelt traps','Face pull'],
 [/(db|dumbbell|seated).*(shoulder|overhead) press|(shoulder|overhead) press.*(db|dumbbell)|arnold/i,'d',[15,22,31,42,54],'shoulders triceps','Dumbbell shoulder press'],
 [/overhead press|\bohp\b|military|shoulder press/i,'b',[33,46,62,81,101],'shoulders triceps','Shoulder press'],
 [/chest.?supported|incline.*row|row.*incline/i,'d',[14,24,37,53,71],'lats traps rdelt biceps','Chest-supported dumbbell row'],
 [/chest press|machine press/i,'b',[39,61,89,123,160],'chest shoulders triceps','Chest press'],
 [/(overhead|rope).*(tricep|extension)|tricep.*(overhead|rope)/i,'b',[14,26,43,64,87],'triceps','Cable overhead tricep extension'],
 [/incline/i,'d',[22,29,39,50,62],'chest shoulders triceps','Incline dumbbell bench press'],
 [/(db|dumbbell).*(press|bench)|(flat|chest).*(db|dumbbell)/i,'d',[19,28,40,53,68],'chest shoulders triceps','Dumbbell bench press'],
 [/bench/i,'b',[56,75,98,124,151],'chest shoulders triceps','Bench press'],
 [/lateral raise|side raise/i,'d',[5,10,16,25,34],'shoulders','Dumbbell lateral raise'],
 [/hammer/i,'d',[11,16,24,33,42],'biceps forearms','Hammer curl'],
 [/seated leg curl/i,'b',[39,58,83,112,144],'hams','Seated leg curl'],
 [/leg curl|hamstring curl/i,'b',[30,46,66,90,116],'hams','Lying leg curl'],
 [/curl/i,'d',[8,14,22,32,42],'biceps forearms','Dumbbell curl'],
 [/push-?down/i,'b',[22,36,56,80,107],'triceps','Tricep pushdown'],
 [/tricep|skull|kickback/i,'d',[6,12,22,33,47],'triceps','Dumbbell tricep extension'],
 [/pull-?ups?|chin-?ups?/i,'r',[1,7,13,21,28],'lats biceps','Pull-ups'],
 [/pull-?down/i,'b',[47,64,85,108,133],'lats biceps','Lat pulldown'],
 [/chest.?supported/i,'d',[14,24,37,53,71],'lats traps rdelt biceps','Chest-supported dumbbell row'],
 [/cable row|seated row/i,'b',[47,65,87,112,140],'lats traps biceps','Seated cable row'],
 [/(db|dumbbell|one.?arm).*row|row.*(db|dumbbell)/i,'d',[19,30,43,59,76],'lats traps biceps','Dumbbell row'],
 [/row/i,'b',[48,66,88,114,141],'lats traps biceps lowback','Bent over row'],
 [/shrug/i,'d',[17,28,44,63,84],'traps','Dumbbell shrug'],
 [/bulgarian|split squat/i,'d',[13,22,33,47,63],'quads glutes','Dumbbell Bulgarian split squat'],
 [/lunge/i,'d',[10,18,30,45,62],'quads glutes','Dumbbell lunge'],
 [/goblet/i,'d',[15,26,41,59,80],'quads glutes','Goblet squat'],
 [/leg press/i,'b',[109,162,230,309,395],'quads glutes','Sled leg press'],
 [/leg extension/i,'b',[48,72,103,140,180],'quads','Leg extension'],
 [/(db|dumbbell).*(romanian|rdl)|(romanian|rdl).*(db|dumbbell)/i,'d',[19,30,44,61,79],'hams glutes lowback','Dumbbell Romanian deadlift'],
 [/romanian|\brdl\b/i,'b',[65,92,125,163,203],'hams glutes lowback','Romanian deadlift'],
 [/hip thrust|glute bridge/i,'b',[56,96,149,213,285],'glutes hams','Hip thrust'],
 [/deadlift/i,'b',[89,119,155,196,239],'hams glutes lowback traps','Deadlift'],
 [/hack squat/i,'b',[63,102,152,213,280],'quads glutes lowback','Hack squat'],
 [/squat/i,'b',[75,101,132,168,206],'quads glutes','Squat'],
 [/standing calf|machine calf|calf raise machine|seated calf/i,'b',[49,88,141,207,282],'calves','Machine calf raise'],
 [/calf/i,'w',[49,88,141,207,282],'calves','Machine calf raise'],
 [/leg raise|knee raise|toes to bar/i,'r',[1,9,17,28,38],'abs','Hanging leg raise'],
 [/\bdips?\b/i,'r',[3,10,20,31,42],'triceps chest','Dips'],
 [/push-?ups?/i,'r',[6,20,38,60,84],'chest triceps shoulders','Push-ups'],
 [/back extension|hyperextension|good morning/i,null,null,'lowback glutes hams',''],
 [/crunch|plank|sit-?up|ab wheel|rollout|russian twist/i,null,null,'abs',''],
 [/fly|flye|pec deck|crossover/i,null,null,'chest shoulders',''],
 [/front raise/i,null,null,'shoulders',''],
 [/wrist|farmer/i,null,null,'forearms traps','']];
let GY_TM=null,GY_TMK='';
// Template muscle field: main muscles, then "/", then helpers. Example: "quads glutes / lowback". Without "/" only the first is main.
function gyTagMap(){const k=(S.cfg&&S.cfg.tpl)||'';if(GY_TM&&GY_TMK===k)return GY_TM;const o={};Object.values(tpls()).forEach(a=>a.forEach(e=>{if(e.m){const[mp,hp]=e.m.includes('/')?e.m.split('/'):[e.m.split(/[ ,]+/).filter(Boolean)[0]||'',e.m.split(/[ ,]+/).filter(Boolean).slice(1).join(' ')];const mn=mp.split(/[ ,]+/).filter(x=>GY_MN[x]),hl=(hp||'').split(/[ ,]+/).filter(x=>GY_MN[x]&&!mn.includes(x));if(mn.length||hl.length)o[e.n.toLowerCase()]={m:mn.concat(hl),n:Math.max(1,mn.length)}}}));GY_TM=o;GY_TMK=k;return o}
// Movement family: links the same movement under different names.
const GY_FAM=[['calf',/calf/i],['legraise',/leg raise|knee raise|toes to bar/i],['pulldown',/pull-?down/i],['pullup',/pull-?ups?|chin-?ups?/i],['row',/row/i],['facepull',/face ?pull/i],['rear',/rear.?delt|reverse fl/i],['lateral',/lateral|side raise/i],['shoulderpress',/shoulder press|overhead press|ohp|military|arnold/i],['incline',/incline.*(press|bench)/i],['chestpress',/bench|chest press|db press|dumbbell press|machine press|floor press/i],['hammer',/hammer/i],['legcurl',/leg curl|hamstring curl/i],['curl',/curl/i],['triceps',/tricep|push-?down|skull|kickback/i],['legpress',/leg press/i],['legext',/leg extension/i],['rdl',/romanian|\brdl\b|stiff/i],['deadlift',/deadlift/i],['hipthrust',/hip thrust|glute bridge/i],['lunge',/lunge|split squat|bulgarian|step-?up/i],['squat',/squat/i],['shrug',/shrug/i],['dip',/\bdips?\b/i]];
const gyFam=n=>{const f=GY_FAM.find(x=>x[1].test(String(n)));return f?f[0]:''};
function gyStd(n){return GY_STD.find(x=>x[0].test(String(n)))||null}
function gyMus(n){const t=gyTagMap()[String(n).toLowerCase()];if(t)return t.m;const s=gyStd(n);return s?s[3].split(' '):[]}
function gyMainN(n){const t=gyTagMap()[String(n).toLowerCase()];return t?t.n:1}
const gyBW=()=>{const l=typeof bwLast==='function'?bwLast():null;return l&&+l.v>30?+l.v:80};
function gyThr(sd,bw){return sd[1]==='r'?sd[2].map(r=>bw*(1+r/30)):sd[2].map(k=>k*bw/80)}
function gyLoad(sd,w,bw){w=num(w);return sd&&(sd[1]==='r'||sd[1]==='w')?bw+w:w}
function gyE1(sd,w,r,bw){r=Math.min(+r||0,100);if(r<1)return 0;const ld=gyLoad(sd,w,bw);if(ld<=0)return 0;return ld*(1+(sd&&sd[1]==='r'?r:Math.min(r,15))/30)}
// 30 levels per rank. Inside a rank each level is an equal step on a log scale (about 1 to 2 percent stronger).
// Below Beginner the scale starts at half the Beginner standard. Past Elite every 1 percent is a level.
function gyLevel(e1,T){if(!(e1>0))return{l:0,r:0,f:0};let r=0;while(r<5&&e1>=T[r])r++;
 if(r<5){const a=r?T[r-1]:T[0]*.5,b=T[r],f=e1<=a?0:Math.log(e1/a)/Math.log(b/a);return{l:Math.max(1,Math.floor(r*30+f*30)+1),r,f}}
 const x=Math.log(e1/T[4])/Math.log(1.01);return{l:151+Math.floor(x),r:5,f:(x%30)/30}}
function gyNeed(T,l){const L=l;const r=Math.min(5,Math.floor(L/30));if(r>=5)return T[4]*Math.pow(1.01,L-150);const a=r?T[r-1]:T[0]*.5,b=T[r];return a*Math.pow(b/a,(L-r*30)/30)}
function gyNextTxt(x){const sd=x.sd;if(!sd)return'';const bw=gyBW(),T=gyThr(sd,bw),need=gyNeed(T,x.lv.l)+.01,r=x.r||8,ld=gyLoad(sd,x.w,bw);
 const reps=Math.ceil((need/ld-1)*30);if(sd[1]==='r'||sd[1]==='w'){if(reps<=Math.max(r+3,r*1.25))return`${reps} reps${num(x.w)?' with '+num(x.w)+' kg':''}`}else if(reps>r&&reps<=Math.min(15,r+3))return`${x.w} kg × ${reps}`;
 let w=need/(1+Math.min(r,15)/30);if(sd[1]==='r'||sd[1]==='w')w-=bw;const st=sd[1]==='d'?1:2.5;w=Math.ceil(w/st)*st;return`${w} kg × ${r}`}
const gyShade=(r,f)=>{const h=GY_RC[r][Math.min(2,Math.floor(Math.max(0,f)*3))];return[1,3,5].map(j=>parseInt(h.slice(j,j+2),16))};

let GY_ST=null,GY_STK='';
// All gym numbers come from the workout log: best lift per exercise, levels per muscle, PRs, volume and coins.
function gyStats(){const bw=gyBW(),L=S.log||[],k=L.length+'|'+bw+'|'+((S.cfg&&S.cfg.tpl)||'').length+'|'+(L.length?JSON.stringify(L[L.length-1]).length:0)+'|'+(S.fl||[]).length+'|'+JSON.stringify(S.gy||{})+'|'+JSON.stringify(S.wake||{})+(S.cfg&&S.cfg.wakeFrom)+(S.cfg&&S.cfg.wakeT)+D()+(new Date().getHours());
 if(GY_ST&&GY_STK===k)return GY_ST;
 const ex={};let vol=0,sets=0,coins=0,legacy=0;
 L.forEach((l,li)=>{const seen={};let ls=0;(l.ex||[]).forEach(e=>{const sd=gyStd(e.n);let best=0,bs=null;
  (e.s||[]).forEach(s=>{const w=num(s.w),r=+s.r||0;if(r<1)return;ls++;vol+=gyLoad(sd,w,bw)*r;const v=gyE1(sd,w,r,bw);if(v>best){best=v;bs={w,r}}});
  if(!bs)return;const x=ex[e.n]||(ex[e.n]={n:e.n,b:0,w:0,r:0,d:'',prs:0,h:[]});x.h.push([l.date,best]);
  if(x.b&&best>x.b*1.0001&&!seen[e.n]){x.prs++;seen[e.n]=1}
  if(best>x.b){x.b=best;x.w=bs.w;x.r=bs.r;x.d=l.date}});
  sets+=ls;if(l.co!=null)coins+=l.co;else legacy+=ls*5});
 Object.values(ex).forEach(x=>{const sd=gyStd(x.n);x.sd=sd&&sd[1]?sd:null;x.mus=gyMus(x.n);x.lv=x.sd?gyLevel(x.b,gyThr(x.sd,bw)):{l:0,r:0,f:0}});
 // Template lifts. Each takes the best log of the same lift, also under an older name with the same strength standard
 // (for example "Incline DB press" for "Incline dumbbell press").
 // Each template lift takes the best level among your logs of the same lift: the same name, the same strength standard,
 // or the same movement under another name ("Calf raises" for "Standing calf raise"). Each log is rated against its own standard.
 const tl=[];Object.values(tpls()).forEach(arr=>arr.forEach(e=>{if(tl.some(t=>t.n===e.n))return;const sd=gyStd(e.n),std=sd&&sd[1]?sd:null,fam=gyFam(e.n);let best=null,blv={l:0,r:0,f:0};
  Object.values(ex).forEach(x=>{if(!(x.n.toLowerCase()===e.n.toLowerCase()||(std&&x.sd===std)||(fam&&gyFam(x.n)===fam)))return;const s2=x.sd||std;if(!s2)return;const lv=gyLevel(x.b,gyThr(s2,bw));if(!best||lv.l>blv.l){best=x;blv=lv}});
  tl.push({n:e.n,sd:best&&best.sd?best.sd:std,b:best?best.b:0,w:best?best.w:0,r:best?best.r:0,d:best?best.d:'',h:best?best.h:[],prs:best?best.prs:0,lv:blv,mus:gyMus(e.n),mn:gyMainN(e.n),from:best&&best.n!==e.n?best.n:''})}));
 // A muscle's level = the average level of the template lifts where it is a main muscle (lifts not logged yet are left out).
 const mus={};GY_MUS.forEach(m=>mus[m]={l:0,r:0,f:0,list:[],any:false});
 tl.forEach(t=>t.mus.forEach((m,i)=>{if(!mus[m])return;mus[m].any=true;if(i<t.mn)mus[m].list.push(t)}));
 // A muscle without any logged template lift falls back on older exercises where it was a main muscle, until you log the new ones.
 GY_MUS.forEach(m=>{if(mus[m].list.some(t=>t.lv.l))return;let best=null,blv=null;Object.values(ex).forEach(x=>{const ms=gyMus(x.n),i=ms.indexOf(m);if(!x.sd||i<0)return;const lv=gyLevel(x.b,gyThr(x.sd,bw));if(i>=gyMainN(x.n)){lv.l=Math.max(1,lv.l-8);lv.r=Math.min(5,Math.floor((lv.l-1)/30));lv.f=((lv.l-1)%30)/30}if(!blv||lv.l>blv.l){best=x;blv=lv}});
  if(best)mus[m].list.push({n:best.n,sd:best.sd,b:best.b,w:best.w,r:best.r,d:best.d,h:best.h,prs:best.prs,lv:blv,mus:gyMus(best.n),mn:gyMainN(best.n),from:'',old:1})});
 GY_MUS.forEach(m=>{const done=mus[m].list.filter(t=>t.sd&&t.lv.l);if(!done.length)return;const l=Math.round(done.reduce((a,t)=>a+t.lv.l,0)/done.length);mus[m].l=l;mus[m].r=Math.min(5,Math.floor((l-1)/30));mus[m].f=((l-1)%30)/30;mus[m].done=done.length});
 // This week: direct sets (main muscle) and indirect sets (helper muscle).
 const ws=weekStart(D()),wk={},wkD={},wkI={};GY_MUS.forEach(m=>{wk[m]=0;wkD[m]=0;wkI[m]=0});L.filter(l=>l.date>=ws).forEach(l=>(l.ex||[]).forEach(e=>{const mn=gyMainN(e.n),n=(e.s||[]).length;gyMus(e.n).forEach((m,i)=>{if(wk[m]==null)return;if(i<mn)wkD[m]+=n;else wkI[m]+=n;wk[m]=wkD[m]+wkI[m]})}));
 const fl=flows();(S.fl||[]).forEach(f=>{if(f.co!=null)coins+=f.co;else legacy+=Math.round((fl[f.n]||[]).reduce((a,x)=>a+x[1],0)/60)})
 const col={};L.forEach((l,i)=>{const d=gyDrop(l,i);col[d]=(col[d]||0)+1});
 const dup=Object.values(col).reduce((a,n)=>a+(n-1),0);
 const tro=gyVolStep(vol).done,troCo=gyTroCoins(tro),g=S.gy||{},wkc=typeof wkCoins==='function'?wkCoins():0,earned=coins+legacy+dup*15+troCo+wkc,bal=earned-(g.sp||0);
 const tr=Object.values(mus),body=Math.round(tr.reduce((a,m)=>a+m.l,0)/tr.length);
 GY_ST={ex,tl,mus,wk,wkD,wkI,vol,sets,coins:bal,earned,legacy,col,body,bw,tro,troCo,wkc};GY_STK=k;return GY_ST}

/* ---------- Training split: Upper/Lower (Jesse, 1 Dec 2026) ---------- */
const UL_TPL=`# Upper
Incline dumbbell press|3|6-10|120|chest / shoulders triceps
Chest-supported row|3|8-10|120|lats traps / rdelt biceps
Machine chest press|3|8-12|120|chest / shoulders triceps
Lat pulldown|3|8-12|120|lats / biceps
Lateral raise|3|12-15|90|shoulders /
Overhead rope triceps extension|3|10-12|90|triceps /
Dumbbell curl|3|10-12|90|biceps /
Face pull|2|15-20|90|rdelt / traps
# Lower
Hack squat|3|6-10|180|quads glutes / lowback
Romanian deadlift|3|8-10|120|hams glutes / lowback
Leg press|2|10-12|120|quads glutes /
Seated leg curl|3|10-12|90|hams /
Leg extension|2|12-15|90|quads /
Standing calf raise|4|8-15|90|calves /
Hanging leg raise|3|10-15|90|abs /`;
// One-time switch to Upper/Lower. The training days come from your synced calendar: weekdays with an "Upper" or "Lower" event.
// Waits until the calendar has such events. Old templates are kept in S.cfg.tplOld.
function ulTpl(){if(S.ul2)return;const c=S.cfg;if(!S.ul1)c.tplOld=c.tplOld||c.tpl;c.tpl=UL_TPL;let F=c.flows||'';if(!/# Mobility: Lower/.test(F))F=F.replace('# Mobility: Legs','# Mobility: Lower');if(!/# Mobility: Upper/.test(F))F=F.replace('# Mobility: Push','# Mobility: Upper');c.flows=F;if(c.wk)c.wk=c.wk.replace(/^((?:Lift|Gym) sessions)\|\d+\|\d+/m,'$1|4|3');S.ul2=1;GY_TM=null;GY_ST=null;save()}
function ulSplit(){ulTpl();if(S.ul1)return;const now=Date.now(),days={};((S.gcal||{}).evs||[]).filter(x=>x.s>now-8*864e5&&x.s<now+21*864e5).forEach(x=>{const t=String(x.t||''),k=/\bupper\b/i.test(t)?'Upper':/\blower\b/i.test(t)?'Lower':null;if(k){const d=new Date(x.s).getDay()||7;days[d]=k}});
 if(!Object.keys(days).length)return;const c=S.cfg,old=['Push','Pull','Legs','Lower','Upper','Rest'].concat((c.tplOld||'').split('\n').filter(l=>l[0]==='#').map(l=>l.slice(1).trim()));
 c.themes=c.themes.split('\n').map(l=>{const p=l.split('|'),d=+p[0];if(!(d>=1&&d<=7))return l;if(days[d])p[3]=days[d];else if(old.includes((p[3]||'').trim())||/^(push|pull|legs|upper|lower)$/i.test((p[3]||'').trim()))p[3]='Rest';return p.join('|')}).join('\n');
 let F=c.flows||'';if(!/# Mobility: Lower/.test(F))F=F.replace('# Mobility: Legs','# Mobility: Lower');if(!/# Mobility: Upper/.test(F))F=F.replace('# Mobility: Push','# Mobility: Upper');c.flows=F;
 if(c.wk)c.wk=c.wk.replace(/^((?:Lift|Gym) sessions)\|\d+\|\d+/m,'$1|4|3');
 const b=S.bind||{};Object.keys(b).forEach(k=>{if(/^gym:(push|pull|legs)$/i.test(b[k]||''))delete b[k]});
 S.ul1={at:D(),days};GY_TM=null;GY_ST=null;save()}
setTimeout(()=>{try{ulSplit()}catch(e){}},0);
// Coin reset to 0 asked by Jesse on 1 Dec 2026. Progress stays; the current balance is booked as spent once.
setTimeout(()=>{try{const g=gyG();if(!g.c0){GY_ST=null;const st=gyStats();g.sp=(g.sp||0)+st.coins;g.c0=1;GY_ST=null;save()}}catch(e){}},50);

/* ---------- Gym: collectibles ---------- */
// Found items: sprites from the Gym & Fitness and Toy Shop 3D pixel art kits (img/gym). Legendary ones are golden recolours.
const GY_COL=[['Yoga mat',0,'s_yoga_mat'],['Foam roller',0,'s_foam_roller'],['Jump rope',0,'s_jump_rope'],['Resistance bands',0,'s_resistance_bands'],['Gym bag',0,'s_gym_bag'],['Shaker bottle',0,'s_shaker_bottle'],['Protein tub',0,'s_protein_tub'],['Boxing gloves',0,'s_boxing_gloves'],['Gym towel',0,'s_gym_towel'],['Ab wheel',0,'s_ab_wheel'],['Plyo box',0,'s_plyo_box'],['Battle ropes',0,'s_battle_ropes'],
 ['Kettlebell',1,'s_kettlebell'],['Dumbbells',1,'s_dumbbells'],['Medicine ball',1,'s_medicine_ball'],['Weight plates',1,'s_weight_plates'],['EZ curl bar',1,'s_ez_bar'],['Exercise ball',1,'s_swiss_ball'],['Body scale',1,'s_bathroom_scale'],
 ['Robot buddy',2,'s_toy_robot'],['Model rocket',2,'s_toy_rocket'],['Chess set',2,'s_chess_set'],['Gift boxes',2,'s_gift_boxes'],['Jack-in-the-box',2,'s_jack_in_box'],
 ['Golden kettlebell',3,'s_kettlebell',1],['Golden dumbbells',3,'s_dumbbells',1],['Golden plates',3,'s_weight_plates',1],['Golden medicine ball',3,'s_medicine_ball',1]];
const GY_RAR=[['Common','#8a94a3'],['Rare','#3b82f6'],['Epic','#a855f7'],['Legendary','#e0a106']];
function gyDrop(l,i){const r=pxHash(l.date+'|'+l.tpl+'|'+i)/4294967296,rar=r<.02?3:r<.12?2:r<.40?1:0,pool=GY_COL.map((x,j)=>[x,j]).filter(([x])=>x[1]===rar),q=pxHash('d'+i+l.date)%pool.length;return pool[q][1]}
// Small pixel icons for collectibles: one shape per kind, coloured by rarity.
const GY_ICO={cl:['......','.bbbb.','.aaaa.','.aaaa.','.aaaa.','......'],tw:['aaaaaa','a....a','aaaaaa','a....a','aaaaaa','......'],sh:['..bb..','.aaaa.','.aaaa.','.aaaa.','.aaaa.','..bb..'],ww:['aa..aa','aa..aa','bb..bb','aa..aa','aa..aa','......'],rb:['.aaaa.','a....a','a....a','a....a','.aaaa.','......'],jr:['b....b','a....a','.a..a.','..aa..','......','......'],fr:['......','aaaaaa','abbbba','aaaaaa','......','......'],sb:['......','.aaaa.','a....a','.aaaa.','......','......'],wj:['..bb..','.aaaa.','aaaaaa','aaaaaa','aaaaaa','......'],gb:['..bb..','.b..b.','aaaaaa','aaaaaa','aaaaaa','......'],lg:['a.a.a.','aaaaa.','aaaaaa','aaaaa.','.aaa..','......'],ks:['.aa...','.aa...','.bb...','.aa...','.aa...','......'],
  lb:['......','aaaaaa','aabbaa','aaaaaa','......','......'],ls:['a....a','a....a','aa..aa','.a..a.','.a..a.','......'],wv:['a.aa.a','aaaaaa','abaaba','aaaaaa','aaaaaa','......'],vd:['......','b....b','baaaab','b....b','......','......'],st:['..b...','.aaa..','a...a.','a.b.a.','.aaa..','......'],rp:['aaaaaa','abbbba','ab..ba','abbbba','aaaaaa','......'],pt:['.bbbb.','aaaaaa','aggaaa','aaaaaa','aaaaaa','......'],
  cc:['.aaaa.','a.bb.a','a.bb.a','.aaaa.','......','......'],bg:['.aaa..','aaaaa.','aaaaaa','aaaaaa','.bbbb.','......'],bb:['aaaaaa','abaaba','aaaaaa','abaaba','aaaaaa','......'],pc:['.aaaa.','aa.baa','a..b.a','aa..aa','.aaaa.','......'],cb:['......','aaaaaa','aagg aa'.replace(' ',''),'aaaaaa','......','......'],
  gk:['.gggg.','.g..g.','gggggg','gggggg','.gggg.','......'],gd:['......','g....g','gggggg','g....g','......','......'],dp:['.aaaa.','aa..aa','a.gg.a','aa..aa','.aaaa.','......'],om:['.a..a.','..aa..','.gggg.','gggggg','.gggg.','......']};
function gyColIcon(i){return'img/gym/'+GY_COL[i][2]+'.png'}
const gyColStyle=(i,own)=>!own?'filter:grayscale(1) opacity(.35)':GY_COL[i][3]?'filter:sepia(1) saturate(5) hue-rotate(-10deg) brightness(1.15)':'';


/* ---------- Gym: the lifter (your outlined picture, coloured per muscle) ---------- */
let GY_IMG=null;
// The lifter: a hand-built pixel man, front and back, drawn from ellipses and blocks on a 148 x 132 grid.
// Every muscle has its own parts (for example two delt heads, six abs, three quad heads); black outline, darker lines between parts.
const GY_BW=148,GY_BH=132;
function gyBuildMan(){const W=GY_BW,H=GY_BH,K=1.5,id=new Int16Array(W*H),sh=new Float32Array(W*H),ids=['bg'];const key=k=>{let i=ids.indexOf(k);if(i<0){ids.push(k);i=ids.length-1}return i};
 const put=(x,y,v,s)=>{if(x>=0&&y>=0&&x<W&&y<H){id[y*W+x]=v;sh[y*W+x]=s}};
 const ell=(ox,cx,cy,rx,ry,k)=>{const v=key(k);if(k.includes('#')){rx*=1.1;ry*=1.06}cx*=K;cy*=K;rx*=K;ry*=K;for(let y=Math.floor(cy-ry);y<=cy+ry;y++)for(let x=Math.floor(ox+cx-rx);x<=ox+cx+rx;x++){const dx=(x+.5-ox-cx)/rx,dy=(y+.5-cy)/ry;if(dx*dx+dy*dy<=1)put(x,y,v,dx*.55+dy*.75)}};
 const rct=(ox,x,y,w,h,k)=>{const v=key(k);for(let j=Math.round(y*K);j<Math.round((y+h)*K);j++)for(let i=Math.round(ox+x*K);i<Math.round(ox+(x+w)*K);i++)put(i,j,v,((j/K)-y)/h*1.1-.55)};
 const pix=(ox,x,y,k)=>put(Math.round(ox+x*K),Math.round(y*K),key(k),0);
 const body=ox=>{ell(ox,23.5,8,5,6,'skin');ell(ox,18.4,8.5,1,1.6,'skin');ell(ox,28.6,8.5,1,1.6,'skin');rct(ox,20,12,7,4,'skin');
  for(let y=15;y<44;y+=.5){const w=y<18?11+(y-15)*.75:y<24?13.3:y<35?13.3-(y-24)*.46:8.2+(y-35)*.12;rct(ox,23.5-w,y,w*2,.6,'skin')}
  [[9.3,26,3.6,8.6],[37.7,26,3.6,8.6],[7.8,39,3,7.6],[39.2,39,3,7.6],[7.3,47.5,2.5,2.5],[39.7,47.5,2.5,2.5],[18.5,55,5.1,9],[28.5,55,5.1,9],[19,63,3.9,6],[28,63,3.9,6],[19.2,68.6,2.7,2.2],[27.8,68.6,2.7,2.2],[18.9,73,3.3,4.6],[28.1,73,3.3,4.6],[19.6,78,1.7,3.2],[27.4,78,1.7,3.2]].forEach(([x,y,a,b])=>ell(ox,x,y,a,b,'skin'));
  rct(ox,17.2,80.6,4.6,1.8,'shoe');rct(ox,16.6,81.6,5,1.2,'shoe');rct(ox,25.2,80.6,4.6,1.8,'shoe');rct(ox,25.4,81.6,5,1.2,'shoe');rct(ox,14.6,42,18.3,7.5,'shorts');rct(ox,14.6,42,18.3,1,'band');rct(ox,14.6,43.5,1,6,'stripe');rct(ox,31.9,43.5,1,6,'stripe')};
 const A=4,B=78;body(A);body(B);
 ell(A,23.5,4.2,5.4,2.6,'hair');rct(A,18.4,4,1.4,4,'hair');rct(A,27.2,4,1.4,4,'hair');rct(A,20.5,7.4,2,.6,'brow');rct(A,25,7.4,2,.6,'brow');pix(A,21.5,8.6,'eye');pix(A,26,8.6,'eye');rct(A,22.5,11,2.2,.5,'brow');
 [[18,15.4,2.6,1.5],[29,15.4,2.6,1.5]].forEach(([x,y,a,b],i)=>ell(A,x,y,a,b,'traps#'+i));
 [[9.4,19.4,3.8,4.1],[37.6,19.4,3.8,4.1]].forEach(([x,y,a,b],i)=>ell(A,x,y,a,b,'shoulders#s'+i));
 [[12.2,18.6,2.8,3.2],[34.8,18.6,2.8,3.2]].forEach(([x,y,a,b],i)=>ell(A,x,y,a,b,'shoulders#f'+i));
 [[18.6,21.4,5.2,2.4],[28.4,21.4,5.2,2.4]].forEach(([x,y,a,b],i)=>ell(A,x,y,a,b,'chest#u'+i));
 [[18.4,23.6,5.2,2.6],[28.6,23.6,5.2,2.6]].forEach(([x,y,a,b],i)=>ell(A,x,y,a,b,'chest#l'+i));
 [[9.3,27.6,2.7,5.2],[37.7,27.6,2.7,5.2]].forEach(([x,y,a,b],i)=>ell(A,x,y,a,b,'biceps#'+i));
 [[8.5,35.6,2.5,4],[38.5,35.6,2.5,4]].forEach(([x,y,a,b],i)=>ell(A,x,y,a,b,'forearms#a'+i));
 [[7.4,40.6,2.2,4.2],[39.6,40.6,2.2,4.2]].forEach(([x,y,a,b],i)=>ell(A,x,y,a,b,'forearms#b'+i));
 [[14.4,27.4,1.6,1],[14.6,29.4,1.6,1],[32.6,27.4,1.6,1],[32.4,29.4,1.6,1]].forEach(([x,y,a,b],i)=>ell(A,x,y,a,b,'abs#s'+i));
 [[16.6,33.6,1.5,4.2],[30.4,33.6,1.5,4.2]].forEach(([x,y,a,b],i)=>ell(A,x,y,a,b,'abs#o'+i));
 for(let r=0;r<3;r++){rct(A,18.8,26.6+r*3.8,4.2,3.2,'abs#a'+r);rct(A,24,26.6+r*3.8,4.2,3.2,'abs#b'+r)}rct(A,19.6,38.2,7.8,3.4,'abs#v');pix(A,23.5,37.6,'eye');
 [[15.9,56,2.6,8.6],[31.1,56,2.6,8.6]].forEach(([x,y,a,b],i)=>ell(A,x,y,a,b,'quads#o'+i));
 [[18.9,55.5,2.5,8.4],[28.1,55.5,2.5,8.4]].forEach(([x,y,a,b],i)=>ell(A,x,y,a,b,'quads#r'+i));
 [[20.9,62.6,1.7,2.8],[26.1,62.6,1.7,2.8]].forEach(([x,y,a,b],i)=>ell(A,x,y,a,b,'quads#t'+i));
 [[17.4,72,1.7,4],[29.6,72,1.7,4]].forEach(([x,y,a,b],i)=>ell(A,x,y,a,b,'calves#a'+i));
 [[20.2,72.4,1.3,3.6],[26.8,72.4,1.3,3.6]].forEach(([x,y,a,b],i)=>ell(A,x,y,a,b,'calves#b'+i));
 ell(B,23.5,7.4,5.2,6,'hair');
 const tu=key('traps#u'),tm=key('traps#m');for(let y=Math.round(12.5*K);y<Math.round(33*K);y++){const yy=y/K,hw=(yy<18.5?3.2+(yy-12.5)*1.45:11.9*(33-yy)/14.5)*K;for(let x=Math.round(B+23.5*K-hw);x<Math.round(B+23.5*K+hw);x++)put(x,y,yy<19?tu:tm,(yy-19)/14)}
 [[10.4,19.4,3.6,3.8],[36.6,19.4,3.6,3.8]].forEach(([x,y,a,b],i)=>ell(B,x,y,a,b,'rdelt#'+i));
 [[16.6,28.5,4.4,7.6],[30.4,28.5,4.4,7.6]].forEach(([x,y,a,b],i)=>ell(B,x,y,a,b,'lats#'+i));
 [[8.4,26.6,2.2,5],[38.6,26.6,2.2,5]].forEach(([x,y,a,b],i)=>ell(B,x,y,a,b,'triceps#l'+i));
 [[10.2,28,2,5],[36.8,28,2,5]].forEach(([x,y,a,b],i)=>ell(B,x,y,a,b,'triceps#m'+i));
 [[8.5,36.6,2.5,4.4],[38.5,36.6,2.5,4.4]].forEach(([x,y,a,b],i)=>ell(B,x,y,a,b,'forearms#c'+i));
 rct(B,20.6,31,2.6,10,'lowback#a');rct(B,23.8,31,2.6,10,'lowback#b');
 [[19.4,46.2,4.4,4.4],[27.6,46.2,4.4,4.4]].forEach(([x,y,a,b],i)=>ell(B,x,y,a,b,'glutes#'+i));
 [[16.8,58.6,2.5,7.8],[30.2,58.6,2.5,7.8]].forEach(([x,y,a,b],i)=>ell(B,x,y,a,b,'hams#o'+i));
 [[20.1,59,2.3,7.6],[26.9,59,2.3,7.6]].forEach(([x,y,a,b],i)=>ell(B,x,y,a,b,'hams#i'+i));
 [[17.6,71.6,2.1,4.4],[29.4,71.6,2.1,4.4]].forEach(([x,y,a,b],i)=>ell(B,x,y,a,b,'calves#o'+i));
 [[20.3,71.4,2,4.6],[26.7,71.4,2,4.6]].forEach(([x,y,a,b],i)=>ell(B,x,y,a,b,'calves#i'+i));
 const mi=ids.map(k=>GY_MUS.indexOf(k.split('#')[0]));return{W,H,id,sh,ids,mi}}
function gyImgs(){if(!GY_IMG){GY_HITD=gyBuildMan();GY_IMG=Promise.resolve(GY_HITD)}return GY_IMG}
const GY_PART={skin:[232,183,150],hair:[115,62,57],shorts:[58,68,102],band:[90,105,136],stripe:[254,174,52],shoe:[38,43,68],brow:[115,62,57],eye:[24,20,37]};
function gyBodyPaint(cv,colOf,sel){gyImgs().then(D0=>{if(!cv.isConnected)return;const{W,H,id,sh,ids,mi}=D0;cv.width=W;cv.height=H;const c=cv.getContext('2d'),img=c.createImageData(W,H),p=img.data,dk=(q,f)=>q.map(v=>Math.max(0,Math.min(255,Math.round(f>0?v+(255-v)*f:v*(1+f)))));
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const k=y*W+x,v=id[k];if(!v)continue;const m=mi[v],nb=[x<W-1?id[k+1]:0,x>0?id[k-1]:0,y<H-1?id[k+W]:0,y>0?id[k-W]:0];let col;
  if(m>=0)col=colOf[m];else col=GY_PART[ids[v]]||GY_PART.skin;
  if(nb.includes(0))col=[24,20,37];else if(m<0&&ids[v]!=='skin'&&ids[v]!=='eye'&&ids[v]!=='brow'&&nb.some(n=>n&&ids[n]!==ids[v]))col=dk(col,-.35);
  else if(m>=0&&nb.some(n=>n&&mi[n]!==m))col=GY_MUS[m]===sel?[255,255,255]:dk(col,-.5);
  else if(m>=0&&nb.some(n=>n!==v&&mi[n]===m))col=dk(col,-.28);
  else{const s=sh[k];col=dk(col,s>.62?-.22:s>.3?-.1:s<-.6?.3:s<-.3?.14:0)}
  if(m<0&&ids[v]==='skin'&&nb.some(n=>n&&mi[n]>=0))col=dk(GY_PART.skin,-.25);
  p[k*4]=col[0];p[k*4+1]=col[1];p[k*4+2]=col[2];p[k*4+3]=255}
 c.putImageData(img,0,0);pxQuant(c,W,H)})}
function gyBodyHit(cv,e){const D0=GY_HITD||(gyImgs(),GY_HITD);const{W,H,id,mi}=D0,b=cv.getBoundingClientRect(),x0=Math.floor((e.clientX-b.left)/b.width*W),y0=Math.floor((e.clientY-b.top)/b.height*H);for(let r=0;r<3;r++)for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){const x=x0+dx,y=y0+dy;if(x<0||y<0||x>=W||y>=H)continue;const m=mi[id[y*W+x]];if(m>=0)return GY_MUS[m]}return''}
function gyBodyDraw(cv,st,sel){gyBodyPaint(cv,GY_MUS.map(m=>{const x=st.mus[m];return x.l?gyShade(x.r,x.f):[192,203,220]}),sel)}
let GY_HITD=null;

/* ---------- Gym: the room (isometric, 16-bit pixels) ---------- */
const GY_W=576,GY_H=424;let GY_O=[288,140],GY_U=18,GY_N=10,GY_SC=false;
// The room grows with the location: 7 x 7 tiles in the garage up to 12 x 12. Every size uses the same pixel scale (18 px per tile),
// so the pack sprites always have the same size; smaller rooms simply sit smaller in the scene.
const GY_NS=[7,7,8,8,9,9,10,10,11,11,12,12,12];
function gySize(loc){GY_N=GY_NS[loc]||7;GY_U=18;GY_O=[288,Math.round(212-((GY_N+2)*GY_U+1.4*GY_U-6*GY_U)/2)]}
// Walls, floor, ground and props are designed on a 10 x 10 plan; with GY_SC on, gyP stretches that plan to the room size.
// Values above 10 (the ground around the building) keep their distance from the wall.
const gySc=v=>!GY_SC||v<=0?v:v<=10?v*GY_N/10:GY_N+(v-10);
const gyP=(x,y,z=0)=>{x=gySc(x);y=gySc(y);return[GY_O[0]+(x-y)*GY_U,GY_O[1]+(x+y)*GY_U/2-z*GY_U]};
function gyBox(c,x,y,z,w,d,h,t,l,r){pxPoly(c,[gyP(x,y+d,z),gyP(x+w,y+d,z),gyP(x+w,y+d,z+h),gyP(x,y+d,z+h)],l);pxPoly(c,[gyP(x+w,y,z),gyP(x+w,y+d,z),gyP(x+w,y+d,z+h),gyP(x+w,y,z+h)],r);pxPoly(c,[gyP(x,y,z+h),gyP(x+w,y,z+h),gyP(x+w,y+d,z+h),gyP(x,y+d,z+h)],t)}
const gyQL=(c,y0,y1,z0,z1,col)=>pxPoly(c,[gyP(0,y0,z0),gyP(0,y1,z0),gyP(0,y1,z1),gyP(0,y0,z1)],col);// on the left wall (x = 0)
const gyQR=(c,x0,x1,z0,z1,col)=>pxPoly(c,[gyP(x0,0,z0),gyP(x1,0,z0),gyP(x1,0,z1),gyP(x0,0,z1)],col);// on the right wall (y = 0)
const gyQF=(c,x0,y0,x1,y1,col,z=0)=>pxPoly(c,[gyP(x0,y0,z),gyP(x1,y0,z),gyP(x1,y1,z),gyP(x0,y1,z)],col);

// Walls and floors you can upgrade, in order.
const GY_WALLS=[{n:'Concrete',p:0,l:'#b9bcc1',r:'#c9ccd1',t:'#dcdee2'},{n:'Brick',p:150,l:'#a65d45',r:'#b8694f',t:'#ddd0b6'},{n:'Wood',p:300,l:'#a8774a',r:'#b8875a',t:'#e2c9a0'},{n:'White tiles',p:500,l:'#e6eaee',r:'#f1f4f7',t:'#ffffff'},
 {n:'Marble',p:800,l:'#e2ded8',r:'#ece9e4',t:'#f6f4f0'},{n:'Dark slate',p:1200,l:'#3a3f4b',r:'#454b58',t:'#5b6272'},{n:'Glass',p:1700,l:'rgba(150,205,240,.55)',r:'rgba(170,215,245,.5)',t:'#d6e9f5'},{n:'Neon',p:2400,l:'#1d1b2e',r:'#25233a',t:'#3b3858'}];
const GY_FLOORS=[{n:'Concrete',p:0,a:'#9a9da3',b:'#8f9298'},{n:'Wood',p:120,a:'#c08f5e',b:'#b2825a'},{n:'Rubber',p:280,a:'#33363d',b:'#2b2e34'},{n:'Checker',p:550,a:'#f1f1f1',b:'#2a2a2e'},{n:'Marble',p:900,a:'#ece8e2',b:'#ddd7cf'},{n:'Steel grid',p:1400,a:'#7d8794',b:'#6c7683'}];
function gyWallDraw(c,wi){const w=GY_WALLS[wi]||GY_WALLS[0];gyQL(c,0,10,0,6,w.l);gyQR(c,0,10,0,6,w.r);
 if(wi===0){for(let z=1;z<6;z+=1.5){gyQL(c,0,10,z,z+.12,'rgba(0,0,0,.06)');gyQR(c,0,10,z,z+.12,'rgba(0,0,0,.06)')}}
 if(wi===1){for(let z=0;z<6;z+=.5){const o=((z*2)%2)*.5;for(let y=0;y<10;y++){const a=gyP(0,y+o,z),b=gyP(0,Math.min(10,y+o+1),z);pxPoly(c,[a,b,[b[0],b[1]-1],[a[0],a[1]-1]],'#8f4e3a');pxF(c,a[0],a[1]-3,1,3,'#8f4e3a');const a2=gyP(y+o,0,z),b2=gyP(Math.min(10,y+o+1),0,z);pxPoly(c,[a2,b2,[b2[0],b2[1]-1],[a2[0],a2[1]-1]],'#9c5540');pxF(c,a2[0],a2[1]-3,1,3,'#9c5540')}}}
 if(wi===2){for(let y=0;y<10;y+=.5){gyQL(c,y,y+.06,0,6,'#8a5f38');gyQR(c,y,y+.06,0,6,'#946840')}}
 if(wi===3){for(let z=0;z<6;z+=.5){gyQL(c,0,10,z,z+.05,'#cfd6dd');gyQR(c,0,10,z,z+.05,'#cfd6dd')}for(let y=0;y<10;y+=.5){gyQL(c,y,y+.04,0,6,'#cfd6dd');gyQR(c,y,y+.04,0,6,'#cfd6dd')}}
 if(wi===4){const R=pxRand(4);for(let i=0;i<14;i++){let y=R()*10,z=R()*6;for(let k=0;k<12;k++){const p=gyP(0,y,z);pxF(c,p[0],p[1],1,1,'#c9c3ba');const q=gyP(y,0,z);pxF(c,q[0],q[1],1,1,'#d3cec6');y+=.12;z+=(R()-.5)*.3}}}
 if(wi===5){for(let y=2.5;y<10;y+=2.5){gyQL(c,y,y+.06,0,6,'#2b2f38');gyQR(c,y,y+.06,0,6,'#2b2f38')}gyQL(c,0,10,3,3.06,'#2b2f38');gyQR(c,0,10,3,3.06,'#2b2f38')}
 if(wi===6){for(let y=0;y<=10;y+=2){gyQL(c,y,y+.12,0,6,'#8b95a1');gyQR(c,y,y+.12,0,6,'#8b95a1')}}
 if(wi===7){[[1.5,'#38e1c8'],[4.5,'#ff4fd8']].forEach(([z,col])=>{gyQL(c,0,10,z,z+.12,col);gyQR(c,0,10,z,z+.12,col)})}
 gyQL(c,0,10,0,1.1,'rgba(0,0,0,.12)');gyQR(c,0,10,0,1.1,'rgba(0,0,0,.1)');gyQL(c,0,10,1.1,1.25,'rgba(255,255,255,.18)');gyQR(c,0,10,1.1,1.25,'rgba(255,255,255,.18)');
 gyBox(c,-.4,-.4,6,10.4,.4,.35,w.t,w.l,w.r);gyBox(c,-.4,0,6,.4,10,.35,w.t,w.l,w.r)}
function gyFloorDraw(c,fi){const f=GY_FLOORS[fi]||GY_FLOORS[0];for(let i=0;i<10;i++)for(let j=0;j<10;j++)gyQF(c,i,j,i+1,j+1,(i+j)%2?f.a:f.b);
 if(fi===1)for(let i=0;i<10;i++)for(let j=0;j<10;j++){const p=gyP(i+.5,j+.5);pxF(c,p[0],p[1],1,1,'#d4a272')}
 if(fi===5)for(let i=0;i<10;i+=.5){gyQF(c,i,0,i+.05,10,'#5b6470');gyQF(c,0,i,10,i+.05,'#5b6470')}}

// Machines, bought in order. Each has a floor spot; drawing order follows depth.
// Machines in purchase order. at = centre of the footprint in tiles (0,0 = back corner); need = smallest room (tiles) it fits in.
// Zones: strength along the right wall, cardio along the left wall, cable machines at the back, functional training in front,
// lockers in the back corner, sci-fi machines in the biggest rooms.
const GY_MACH=[
 {n:'Yoga mat',p:40,need:7,at:[2.4,4.4],spr:'yoga_mat'},{n:'Dumbbell rack',p:60,need:7,at:[3.4,.9],spr:'dumbbell_rack'},{n:'Flat bench',p:80,need:7,at:[5.8,3.4],spr:'weight_bench'},
 {n:'Kettlebells',p:100,need:7,at:[3,6.4],fn:'kb'},{n:'Plant',p:130,need:7,at:[6.2,6.2],fn:'plant',corner:1},{n:'Lockers',p:160,need:7,at:[1,1],spr:'lockers'},
 {n:'Power rack',p:200,need:7,at:[5.8,1.3],spr:'power_rack'},{n:'Plate tree',p:240,need:8,at:[4,3],spr:'plate_tree'},{n:'Treadmill',p:280,need:8,at:[1,3],spr:'treadmill'},
 {n:'Pull-up station',p:330,need:8,at:[5.4,5.7],spr:'pull_up_bar'},{n:'Lat pulldown',p:380,need:9,at:[8,1.2],spr:'lat_pulldown'},{n:'Exercise bike',p:440,need:9,at:[1,7.4],spr:'exercise_bike'},
 {n:'Punching bag',p:500,need:9,at:[7.5,4.7],spr:'punching_bag'},{n:'Rowing machine',p:570,need:9,at:[5,8],spr:'rowing_machine'},{n:'Leg press',p:650,need:10,at:[8.4,6.9],spr:'leg_press'},
 {n:'Plyo box',p:740,need:10,at:[3,9],spr:'s_plyo_box'},{n:'Cable crossover',p:840,need:11,at:[9.9,1.4],spr:'cable_crossover'},{n:'Elliptical',p:950,need:11,at:[1,9.8],spr:'elliptical'},
 {n:'O2 altitude chamber',p:1100,need:11,at:[10,4.2],fn:'o2'},{n:'Cryo pod',p:1250,need:11,at:[10,8.8],fn:'cryo'},{n:'VR bike',p:1450,need:12,at:[6.6,10.8],spr:'exercise_bike',tint:'#ff0044'},
 {n:'Robot spotter',p:1650,need:12,at:[7.3,3],spr:'robot'},{n:'Hologram coach',p:1900,need:12,at:[9.4,10.8],fn:'holo'},{n:'Anti-gravity treadmill',p:2200,need:12,at:[4.8,11],fn:'ag'}];
const GY_LIFT=['....hhhh....','...hhhhhh...','...ssssss...','...sesses...','...ssssss...','....ssss....','..SSSSSSSS..','.SSSSSSSSSS.','SSSsSSSSsSSS','SS.sSSSSs.SS','SS..SSSS..SS','ss..ssss..ss','dd..bbbb..dd','....bbbb....','...bb..bb...','...ss..ss...','...ss..ss...','..kkk..kkk..'];
// One palette for every game canvas: Endesga 32 (a free 32-colour pixel art palette). pxQuant maps a finished canvas onto it.
const PC={ink:'#181425',night:'#262b44',navy:'#3a4466',slate:'#5a6988',steel:'#8b9bb4',mist:'#c0cbdc',white:'#ffffff',sky:'#0099db',cyan:'#2ce8f5',deep:'#124e89',teal:'#193c3e',pine:'#265c42',green:'#3e8948',lime:'#63c74d',sun:'#fee761',gold:'#feae34',orange:'#f77622',red:'#e43b44',crimson:'#a22633',rust:'#be4a2f',clay:'#d77643',sand:'#ead4aa',tan:'#e4a672',brown:'#b86f50',choc:'#733e39',plum:'#3e2731',wine:'#68386c',pink:'#b55088',rose:'#f6757a',skin:'#e8b796',skin2:'#c28569',hot:'#ff0044'};
const PX_PAL=Object.values(PC).map(h=>[1,3,5].map(j=>parseInt(h.slice(j,j+2),16)));
const PX_QC=new Map();
function pxQuant(c,W,H){const im=c.getImageData(0,0,W,H),d=im.data;for(let i=0;i<d.length;i+=4){if(d[i+3]<8){d[i+3]=0;continue}const k=(d[i]>>2)<<12|(d[i+1]>>2)<<6|(d[i+2]>>2);let q=PX_QC.get(k);if(q===undefined){let bd=1e9;PX_PAL.forEach((p,j)=>{const dr=d[i]-p[0],dg=d[i+1]-p[1],db=d[i+2]-p[2],v=dr*dr*.3+dg*dg*.59+db*db*.11;if(v<bd){bd=v;q=j}});PX_QC.set(k,q)}const p=PX_PAL[q];d[i]=p[0];d[i+1]=p[1];d[i+2]=p[2];d[i+3]=255}c.putImageData(im,0,0)}
// Vertical gradient between palette colours with an ordered (Bayer) dither, like 16-bit games.
const PX_BAYER=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
function pxGrad(c,x0,y0,w,h,cols){const n=cols.length-1;for(let y=0;y<h;y++){const t=y/Math.max(1,h-1)*n,i=Math.min(n-1,Math.floor(t)),f=t-i;for(let x=0;x<w;x++){const b=PX_BAYER[((y0+y)%4)*4+((x0+x)%4)]/16;pxF(c,x0+x,y0+y,1,1,f>b?cols[i+1]:cols[i])}}}
function gyCloud(c,x,y,w=22){pxF(c,x+2,y,w-4,5,PC.white);pxF(c,x+5,y-3,Math.max(4,w-10),3,PC.white);pxF(c,x,y+2,w,3,PC.white);pxF(c,x+1,y+5,w-2,1,PC.mist)}
function gyPalm(c,x,y,s=1){const h=Math.round(26*s);for(let i=0;i<h;i++)pxF(c,x+Math.round(Math.sin(i/9)*3*s),y-i,Math.max(2,Math.round(3*s)),1,i%4?PC.brown:PC.choc);const t=[x+2,y-h];[[-11,5],[11,5],[-9,-2],[9,-2],[0,-6],[-5,7],[5,7]].forEach(([dx,dy])=>{for(let k=0;k<9;k++)pxF(c,t[0]+Math.round(dx*s*k/9),t[1]+Math.round(dy*s*k/9)+Math.round(k*k/18*s),2,1,k<5?PC.lime:PC.green)});pxF(c,t[0]-1,t[1]+1,4,2,PC.choc)}
function gyPine(c,x,y,a=PC.green,b=PC.pine,s=1){for(let i=0;i<5;i++){const w=Math.round((2+i*2)*s);pxF(c,x+Math.round(5*s)-Math.round(i*s),y-Math.round((18-i*3)*s),w,Math.max(2,Math.round(3*s)),i%2?a:b)}pxF(c,x+Math.round(5*s),y-Math.round(3*s),Math.max(1,Math.round(2*s)),Math.round(4*s),PC.choc)}
function gyCactus(c,x,y){pxF(c,x,y-20,4,20,PC.green);pxF(c,x-5,y-14,5,3,PC.green);pxF(c,x-5,y-18,3,6,PC.green);pxF(c,x+4,y-10,5,3,PC.green);pxF(c,x+6,y-15,3,7,PC.green);pxF(c,x+1,y-20,1,20,PC.lime);pxF(c,x+3,y-20,1,20,PC.pine)}
function gyFish(c,x,y,col){pxF(c,x,y,8,4,col);pxF(c,x+1,y-1,6,1,col);pxF(c,x+1,y+4,6,1,col);pxPoly(c,[[x-4,y-2],[x,y+2],[x-4,y+6]],col);pxF(c,x+6,y+1,1,1,PC.ink)}
function gySeaweed(c,x,y,h=22){for(let i=0;i<h;i++)pxF(c,x+Math.round(Math.sin(i/3)*2),y-i,2,1,i%4<2?PC.green:PC.lime)}
function gyStars(c,n,seed,ymax=176){const R=pxRand(seed);for(let i=0;i<n;i++){const x=Math.floor(R()*240),y=Math.floor(R()*ymax);pxF(c,x,y,1,1,R()>.85?PC.sun:R()>.6?PC.mist:PC.white);if(R()>.95){pxF(c,x-1,y,3,1,PC.mist);pxF(c,x,y-1,1,3,PC.mist)}}}
function gyHouse(c,x,base,w,h,wall,roof){pxF(c,x,base-h,w,h,wall);pxF(c,x,base-h,w,1,tkSh(wall,.2));pxPoly(c,[[x-2,base-h],[x+w/2,base-h-Math.round(w*.45)],[x+w+2,base-h]],roof);pxF(c,x+3,base-h+4,4,4,PC.cyan);pxF(c,x+3,base-h+4,4,1,PC.white);pxF(c,x+w-7,base-h+4,4,4,PC.sun);pxF(c,x+w/2-2|0,base-6,4,6,PC.choc)}
function gyPine2(c,x,base,h,a=PC.green,b=PC.pine){pxF(c,x-1,base-3,2,3,PC.choc);for(let k=0;k<3;k++){const t=base-3-k*h*.28,w=h*(.42-k*.1);pxPoly(c,[[x-w,t],[x,t-h*.42],[x+w,t]],b);pxPoly(c,[[x-w,t],[x,t-h*.42],[x,t]],a)}}
// Mesa: sloped sides, a flat top, layered rock and a shaded right face.
function gyMesa(c,x,base,w,h,col){pxPoly(c,[[x-3,base],[x+2,base-h],[x+w-2,base-h],[x+w+3,base]],col);pxPoly(c,[[x+w*.6,base],[x+w*.62,base-h],[x+w-2,base-h],[x+w+3,base]],tkSh(col,-.2));pxF(c,x+2,base-h,w-4,1,tkSh(col,.2));for(let y=base-h+3;y<base;y+=3)pxF(c,x+3,y,w-6,1,tkSh(col,-.1));return;pxF(c,x,base-h,w,h,col);pxF(c,x-2,base-h,w+4,2,tkSh(col,.15));for(let y=base-h+4;y<base;y+=4)pxF(c,x,y,w,1,tkSh(col,-.15));pxF(c,x+w-3,base-h,3,h,tkSh(col,-.25))}

// Locations, in the order you unlock them. bg draws a real place behind the gym; base sets the block the gym stands on.
// Locations, in the order you unlock them. Each scene is drawn on a 240 x 176 plan (shown at 3x; x 24-216 and y 17-158 are visible).
// The gym's ground tile reaches about y 96 at its sides, so every scene puts its horizon higher (about y 62-82) and its own
// ground all around the tile: the gym always stands on land, with the scenery behind it.
const PW=240,PH=176;
const gyTree=(c,x,base,r,a,b)=>{pxF(c,x-1,base-r,2,r,PC.choc);pxDisc(c,x,base-r-r/2|0,r,a);pxDisc(c,x-r/3|0,base-r-r/2-r/3|0,Math.max(2,r-2|0),b)};
const GY_LOC=[
 {n:'Garage',p:0,base:'earth',bg(c){pxGrad(c,0,0,PW,82,[PC.sky,PC.cyan,PC.mist]);gyCloud(c,34,16,26);gyCloud(c,168,10);gyCloud(c,196,30,18);
  for(let i=0;i<30;i++)pxDisc(c,i*9-4,74-(i%3),4+(i*7)%3,i%2?PC.green:PC.pine);
  [[22,26,22,PC.sand,PC.rust],[188,28,24,PC.mist,PC.navy],[212,24,20,PC.tan,PC.choc]].forEach(([x,w,h,a,b])=>gyHouse(c,x,82,w,h,a,b));gyTree(c,58,82,7,PC.green,PC.lime);gyTree(c,176,82,6,PC.pine,PC.green);
  pxF(c,0,82,PW,94,PC.lime);for(let y=84,k=0;y<138;y+=3+(k>>1),k++)pxF(c,0,y,PW,1+(k>>2),PC.green);for(let x=0;x<PW;x+=5)pxF(c,x,77,1,5,PC.white);pxF(c,0,78,PW,1,PC.white);
  pxF(c,0,138,PW,5,PC.mist);pxF(c,0,143,PW,16,PC.slate);for(let x=0;x<PW;x+=16)pxF(c,x,150,8,1,PC.sun);
  pxF(c,32,140,22,7,PC.red);pxF(c,36,136,13,5,PC.red);pxF(c,38,137,9,3,PC.cyan);pxDisc(c,37,147,2,PC.ink);pxDisc(c,50,147,2,PC.ink);pxF(c,54,142,2,2,PC.sun);
  pxF(c,200,128,2,10,PC.slate);pxF(c,198,124,6,4,PC.red)}},
 {n:'City rooftop',p:200,base:'building',bg(c){pxGrad(c,0,0,PW,120,[PC.navy,PC.wine,PC.pink,PC.rose,PC.gold]);pxDisc(c,52,96,9,PC.sun);
  const R=pxRand(7);for(let i=0;i<27;i++){const x=i*9-4,h=14+Math.floor(R()*36);pxF(c,x,112-h,8,h+60,i%2?PC.slate:PC.navy);for(let y=114-h;y<112;y+=4)for(let wx=x+1;wx<x+7;wx+=3)if(R()>.6)pxF(c,wx,y,1,2,PC.sun)}
  [[0,98,52],[192,92,48]].forEach(([x,top,w],k)=>{pxF(c,x,top,w,PH-top,PC.night);pxF(c,x,top-3,w,3,PC.steel);pxF(c,x,top,w,1,PC.slate);for(let y=top+8;y<PH;y+=9)for(let wx=x+4;wx<x+w-4;wx+=8)pxF(c,wx,y,4,5,R()>.4?PC.sun:PC.navy);
   const tx=x+(k?30:28);pxF(c,tx,top-20,10,13,PC.brown);pxF(c,tx,top-21,10,2,PC.choc);for(let y=top-18;y<top-8;y+=3)pxF(c,tx,y,10,1,PC.choc);pxPoly(c,[[tx-1,top-21],[tx+5,top-26],[tx+11,top-21]],PC.choc);pxF(c,tx+1,top-7,1,4,PC.ink);pxF(c,tx+8,top-7,1,4,PC.ink);pxF(c,x+(k?8:36),top-8,8,5,PC.steel);pxF(c,x+(k?8:36),top-8,8,1,PC.mist)})}},
 {n:'Beach',p:450,base:'earth',bg(c){pxGrad(c,0,0,PW,62,[PC.sky,PC.cyan,PC.mist]);pxDisc(c,186,22,10,PC.sun);pxDisc(c,186,22,7,PC.white);gyCloud(c,40,16,28);gyCloud(c,120,10);
  pxGrad(c,0,62,PW,26,[PC.deep,PC.sky,PC.cyan]);pxF(c,0,62,PW,1,PC.mist);pxPoly(c,[[150,62],[160,56],[172,57],[186,62]],PC.green);pxF(c,62,57,1,5,PC.ink);pxPoly(c,[[63,52],[63,61],[69,61]],PC.white);pxF(c,59,61,12,1,PC.crimson);
  for(let y=64;y<88;y+=3)for(let x=(y*7)%13;x<PW;x+=15)pxF(c,x,y,4+(y>78?3:0),1,y>78?PC.white:PC.mist);pxF(c,92,30,3,1,PC.ink);pxF(c,95,29,3,1,PC.ink);pxF(c,140,36,3,1,PC.ink);pxF(c,143,35,3,1,PC.ink);
  pxF(c,0,86,PW,3,PC.white);pxF(c,0,89,PW,87,PC.sand);const R=pxRand(4);for(let i=0;i<180;i++)pxF(c,Math.floor(R()*PW),89+Math.floor(R()*87),1,1,R()>.5?PC.tan:PC.white);
  gyPalm(c,34,134,1.3);gyPalm(c,206,142,1.4);pxF(c,198,108,1,14,PC.brown);pxPoly(c,[[188,110],[198,104],[208,110]],PC.red);pxPoly(c,[[193,110],[198,104],[203,110]],PC.white);pxF(c,186,120,14,4,PC.sky);pxF(c,186,120,14,1,PC.cyan)}},
 {n:'Forest cabin',p:800,base:'earth',bg(c){pxGrad(c,0,0,PW,80,[PC.sky,PC.cyan,PC.mist]);gyCloud(c,40,14);gyCloud(c,170,22,18);pxRidge(c,PW,PH,[[30,54,.6],[120,48,.5],[210,52,.6]],PC.steel);
  for(let i=0;i<48;i++)gyPine(c,i*5-4,82+(i%3),PC.green,PC.pine,.6);pxF(c,0,82,PW,94,PC.green);const R=pxRand(9);for(let i=0;i<160;i++)pxF(c,Math.floor(R()*PW),84+Math.floor(R()*92),1,1,R()>.6?PC.lime:R()>.3?PC.pine:PC.sun);
  [[44,112,22],[196,110,24],[30,150,34],[214,156,36],[60,96,14],[182,94,14]].forEach(([x,b,h])=>gyPine2(c,x,b,h,PC.green,PC.pine));pxF(c,60,126,10,4,PC.choc);pxF(c,60,126,10,1,PC.brown);pxDisc(c,70,128,2,PC.tan)}},
 {n:'Desert',p:1200,base:'earth',bg(c){pxGrad(c,0,0,PW,78,[PC.sky,PC.cyan,PC.sand]);pxDisc(c,52,26,9,PC.sun);pxDisc(c,52,26,6,PC.white);
  gyMesa(c,22,79,30,18,PC.clay);gyMesa(c,58,79,14,10,PC.rust);gyMesa(c,168,79,34,22,PC.clay);gyMesa(c,206,79,16,12,PC.rust);pxF(c,0,77,PW,3,PC.tan);
  pxWave(c,PW,PH,82,3,34,0,PC.tan,PC.sand);pxWave(c,PW,PH,100,4,26,40,PC.gold,PC.tan);pxWave(c,PW,PH,122,4,30,10,PC.tan,PC.sand);for(let y=108;y<176;y+=5)for(let x=(y%9);x<PW;x+=14)pxF(c,x,y,6,1,PC.clay);
  gyCactus(c,36,128);gyCactus(c,206,140);gyCactus(c,196,96);pxDisc(c,58,140,3,PC.brown);pxDisc(c,58,140,2,PC.tan)}},
 {n:'Mountain top',p:1700,base:'peak',bg(c){pxGrad(c,0,0,PW,100,[PC.deep,PC.sky,PC.cyan,PC.mist]);
  pxMtn(c,PW,PH,[[24,52,1.1],[66,40,1],[180,46,1.1],[222,34,.9]],PC.steel,66);pxMtn(c,PW,PH,[[0,78,.8],[44,68,.9],[200,70,.9],[240,80,.8]],PC.slate,80);
  pxF(c,0,96,PW,80,PC.white);for(let i=0;i<18;i++){const x=i*14-6,y=92+(i%3)*3;pxDisc(c,x,y,7,PC.white);pxDisc(c,x+3,y+3,6,PC.mist)}for(let y=112;y<176;y+=7)for(let x=(y%11);x<PW;x+=19)pxF(c,x,y,9,1,PC.mist)}},
 {n:'Arctic',p:2300,base:'ice',bg(c){pxGrad(c,0,0,PW,82,[PC.ink,PC.night,PC.navy,PC.slate]);gyStars(c,60,3,60);
  for(let x=0;x<PW;x++){const y=18+Math.round(Math.sin(x/24)*8+Math.sin(x/9)*2);for(let k=0;k<14;k++)if((x+k)%2===0||k<4)pxF(c,x,y+k,1,1,k<4?PC.cyan:k<9?PC.lime:PC.green)}
  pxF(c,0,82,PW,94,PC.mist);[[30,82,20,12],[60,82,12,7],[176,82,24,14],[206,82,14,8]].forEach(([x,b,w,h])=>{pxPoly(c,[[x,b],[x+w*.3,b-h],[x+w*.7,b-h*.8],[x+w,b]],PC.white);pxPoly(c,[[x+w*.5,b],[x+w*.7,b-h*.8],[x+w,b]],PC.steel)});
  pxF(c,0,82,PW,1,PC.white);for(let y=90;y<176;y+=6)for(let x=(y*3)%17;x<PW;x+=21)pxF(c,x,y,10,1,PC.white);[[44,96],[48,97],[52,96]].forEach(([x,y])=>{pxF(c,x,y,2,4,PC.ink);pxF(c,x,y+1,1,2,PC.white)})}},
 {n:'Volcano',p:3000,base:'lava',bg(c){pxGrad(c,0,0,PW,86,[PC.ink,PC.plum,PC.crimson,PC.rust]);for(let i=0;i<10;i++)pxDisc(c,186+((i*13)%30)-15,22-i*2,6+i%3,i%2?PC.slate:PC.navy);
  pxPoly(c,[[140,86],[180,40],[194,40],[234,86]],PC.plum);pxPoly(c,[[187,40],[194,40],[234,86],[206,86]],PC.ink);pxF(c,180,38,14,3,PC.orange);for(let k=0;k<44;k++){const y=42+k,x=186+Math.round(Math.sin(k/5)*3)-Math.floor(k*.2);pxF(c,x,y,2,1,k%3?PC.orange:PC.sun)}
  const R=pxRand(9);for(let i=0;i<20;i++)pxF(c,178+Math.floor(R()*22),8+Math.floor(R()*30),1+Math.floor(R()*2),1,R()>.5?PC.sun:PC.orange);pxRidge(c,PW,PH,[[30,80,.5],[90,84,.4]],PC.plum);
  pxF(c,0,86,PW,90,PC.ink);for(let i=0;i<80;i++)pxF(c,Math.floor(R()*PW),86+Math.floor(R()*90),2,1,PC.plum);for(let x=0;x<PW;x++){const y=146+Math.round(Math.sin(x/16)*5);pxF(c,x,y,1,4,PC.orange);pxF(c,x,y+1,1,2,PC.sun)}}},
 {n:'Under the sea',p:3800,base:'sand',bg(c){pxGrad(c,0,0,PW,90,[PC.cyan,PC.sky,PC.deep,PC.navy]);for(let k=0;k<5;k++){const x0=30+k*44;for(let y=0;y<84;y++){const x=x0+Math.floor(y*.35);if((x+y)%3===0)pxF(c,x,y,3,1,PC.cyan)}}
  [[10,88,40,16],[64,88,24,8],[168,88,40,18],[212,88,28,10]].forEach(([x,b,w,h])=>pxPoly(c,[[x,b],[x+w*.2,b-h],[x+w*.5,b-h*.6],[x+w*.8,b-h],[x+w,b]],PC.teal));
  gyFish(c,40,34,PC.gold);gyFish(c,196,50,PC.rose);gyFish(c,70,66,PC.sun);gyFish(c,150,24,PC.orange);const R=pxRand(5);for(let i=0;i<16;i++){const x=24+Math.floor(R()*190),y=10+Math.floor(R()*76);pxF(c,x,y,2,2,PC.mist);pxF(c,x,y,1,1,PC.white)}
  pxF(c,0,88,PW,88,PC.tan);for(let i=0;i<180;i++)pxF(c,Math.floor(R()*PW),88+Math.floor(R()*88),1,1,R()>.5?PC.sand:PC.brown);[[32,140],[44,120],[200,128],[212,150],[188,104],[52,104]].forEach(([x,y],i)=>gySeaweed(c,x,y,20+(i%2)*10));
  pxF(c,196,150,12,7,PC.choc);pxF(c,196,148,12,3,PC.brown);pxF(c,201,151,2,2,PC.gold)}},
 {n:'Moon base',p:4700,base:'regolith',bg(c){pxF(c,0,0,PW,PH,PC.ink);gyStars(c,80,11,80);pxDisc(c,192,28,14,PC.deep);pxDisc(c,192,28,12,PC.sky);pxDisc(c,187,24,5,PC.lime);pxDisc(c,197,33,4,PC.green);pxF(c,182,20,9,2,PC.white);pxF(c,194,28,7,2,PC.white);
  pxWave(c,PW,PH,80,3,40,0,PC.steel,PC.mist);[[30,82],[188,81]].forEach(([x,b])=>{pxDisc(c,x+8,b,8,PC.white);pxF(c,x,b,18,5,PC.steel);pxF(c,x+5,b-5,3,2,PC.cyan);pxF(c,x+10,b-5,3,2,PC.cyan)});pxF(c,48,79,22,2,PC.mist);
  pxF(c,0,86,PW,90,PC.mist);[[40,130,10],[200,140,12],[110,166,6],[66,104,6],[180,108,7]].forEach(([x,y,r])=>{for(let yy=-Math.round(r/2);yy<=Math.round(r/2);yy++)for(let xx=-r;xx<=r;xx++)if(xx*xx/(r*r)+yy*yy*4/(r*r)<=1)pxF(c,x+xx,y+yy,1,1,yy<0?PC.slate:PC.steel)});
  const R=pxRand(12);for(let i=0;i<90;i++)pxF(c,Math.floor(R()*PW),86+Math.floor(R()*90),1,1,R()>.5?PC.steel:PC.white)}},
 {n:'Space station',p:5700,base:'hull',bg(c){pxF(c,0,0,PW,PH,PC.ink);gyStars(c,90,13);for(let x=0;x<PW;x++){const y=Math.round(124+Math.pow((x-120)/150,2)*40);pxF(c,x,y,1,PH-y,PC.deep);pxF(c,x,y,1,2,PC.cyan);pxF(c,x,y+2,1,1,PC.sky);if(x%23<9)pxF(c,x,y+10+(x%7),6,2,PC.white);if(x%37<6)pxF(c,x,y+20,5,6,PC.green)}
  pxF(c,0,70,PW,3,PC.steel);pxF(c,0,70,PW,1,PC.mist);for(let x=0;x<PW;x+=8)pxF(c,x,66,1,10,PC.slate);[[26,48],[52,54],[176,48],[202,54]].forEach(([x,y])=>{pxF(c,x,y,22,16,PC.deep);for(let k=0;k<22;k+=4)pxF(c,x+k,y,1,16,PC.sky);pxF(c,x,y+8,22,1,PC.sky);pxF(c,x+10,y+16,2,6,PC.steel)})}},
 {n:'Mars',p:6800,base:'earth',bg(c){pxGrad(c,0,0,PW,80,[PC.clay,PC.tan,PC.sand]);pxDisc(c,58,24,4,PC.white);pxDisc(c,186,14,2,PC.mist);
  gyMesa(c,22,81,32,18,PC.rust);gyMesa(c,176,81,38,22,PC.rust);gyMesa(c,150,81,14,9,PC.choc);pxDisc(c,72,80,9,PC.mist);pxF(c,63,80,20,3,PC.steel);pxF(c,68,75,10,1,PC.white);
  pxF(c,0,80,PW,96,PC.clay);const R=pxRand(21);for(let i=0;i<140;i++)pxF(c,Math.floor(R()*PW),80+Math.floor(R()*96),2,1,R()>.5?PC.rust:PC.tan);for(let x=0;x<PW;x+=2){pxF(c,x,140+Math.round(x*.05),1,1,PC.choc);pxF(c,x,146+Math.round(x*.05),1,1,PC.choc)}[[36,120],[204,130],[48,154]].forEach(([x,y])=>{pxF(c,x,y,7,3,PC.choc);pxF(c,x+1,y-1,5,1,PC.rust)})}},
 {n:'Deep space',p:8000,base:'asteroid',bg(c){pxF(c,0,0,PW,PH,PC.ink);for(let y=0;y<PH;y++)for(let x=0;x<PW;x++){const v=Math.sin(x/37+y/29)*Math.cos(y/23-x/53)+Math.sin((x+y)/17)*.3;const b=PX_BAYER[(y%4)*4+(x%4)]/16;if(v>.62&&b<.6)pxF(c,x,y,1,1,PC.pink);else if(v>.4&&b<.5)pxF(c,x,y,1,1,PC.wine);else if(v<-.55&&b<.4)pxF(c,x,y,1,1,PC.deep)}gyStars(c,100,17);
  for(let a=0;a<12.5;a+=.06){const r=2+a*1.6;pxF(c,Math.round(52+Math.cos(a)*r),Math.round(34+Math.sin(a)*r*.5),1,1,a<4?PC.white:PC.mist)}pxDisc(c,52,34,2,PC.white);
  [[196,24,6],[214,60,3],[34,120,5],[210,140,7],[110,160,3]].forEach(([x,y,r])=>{pxDisc(c,x,y,r,PC.slate);pxDisc(c,x-1,y-1,Math.max(1,r-2),PC.steel);pxF(c,x+1,y+1,2,1,PC.navy)})}}];

// The block under each gym. Faces: [top a, top b, left side, right side].
const GY_GR=[[PC.lime,PC.green,PC.choc,PC.plum],[PC.mist,PC.steel,PC.navy,PC.night],[PC.sand,PC.tan,PC.tan,PC.brown],[PC.green,PC.pine,PC.choc,PC.plum],[PC.tan,PC.sand,PC.clay,PC.rust],[PC.steel,PC.slate,PC.slate,PC.navy],[PC.white,PC.mist,PC.mist,PC.steel],[PC.plum,PC.ink,PC.plum,PC.ink],[PC.sand,PC.tan,PC.tan,PC.brown],[PC.mist,PC.steel,PC.steel,PC.slate],[PC.steel,PC.slate,PC.slate,PC.navy],[PC.clay,PC.rust,PC.rust,PC.choc],[PC.slate,PC.navy,PC.slate,PC.navy]];
function gyGround(c,li){const[t1,t2,s1,s2]=GY_GR[li]||GY_GR[0],base=(GY_LOC[li]||{}).base||'earth',R=pxRand(li+5);
 const L0=gyP(-2,12,0),M0=gyP(12,12,0),R0=gyP(12,-2,0);
 if(base==='building'){const bot=GY_H+2;pxPoly(c,[L0,M0,[M0[0],bot],[L0[0],bot]],s1);pxPoly(c,[M0,R0,[R0[0],bot],[M0[0],bot]],s2);
  for(let z=-1;z>-14;z-=1.6)for(let u=-1.2;u<11.5;u+=1.6){const a=gyP(u,12,z),b=gyP(12,u,z);pxPoly(c,[a,gyP(u+.8,12,z),gyP(u+.8,12,z-.9),gyP(u,12,z-.9)],R()>.45?PC.sun:PC.night);pxPoly(c,[b,gyP(12,u+.8,z),gyP(12,u+.8,z-.9),gyP(12,u,z-.9)],R()>.45?PC.gold:PC.ink)}}
 else if(base==='peak'){const bot=GY_H+2;pxPoly(c,[L0,M0,[M0[0]+10,bot],[L0[0]-30,bot]],s1);pxPoly(c,[M0,R0,[R0[0]+30,bot],[M0[0]+10,bot]],s2);for(let i=0;i<90;i++){const x=Math.floor(R()*GY_W),y=100+Math.floor(R()*76);pxF(c,x,y,3,1,R()>.5?PC.navy:PC.steel)}[[L0[0]+8,L0[1]+4],[M0[0]+6,M0[1]+6],[R0[0]-20,R0[1]+8]].forEach(([x,y])=>{pxF(c,x,y,10,2,PC.white);pxF(c,x+2,y+2,6,1,PC.mist)});pxF(c,0,164,GY_W,12,PC.white);for(let i=0;i<14;i++){pxDisc(c,i*18,163,6,PC.white);pxDisc(c,i*18+9,166,4,PC.mist)}}
 else if(base==='asteroid'){pxPoly(c,[L0,M0,[M0[0],GY_H-6],[L0[0]+40,M0[1]+8]],s1);pxPoly(c,[M0,R0,[R0[0]-40,M0[1]+8],[M0[0],GY_H-6]],s2);for(let i=0;i<40;i++){const x=40+Math.floor(R()*160),y=100+Math.floor(R()*60);pxF(c,x,y,2,1,R()>.5?PC.steel:PC.navy)}pxDisc(c,96,124,3,PC.navy);pxDisc(c,146,132,4,PC.navy);for(let k=0;k<4;k++){const p=gyP(1+k*3,12,-.3);pxF(c,p[0],p[1]+6,2,4,[PC.cyan,PC.pink,PC.cyan,PC.hot][k])}}
 else if(base==='hull'){const T=2.2;pxPoly(c,[L0,M0,gyP(12,12,-T),gyP(-2,12,-T)],s1);pxPoly(c,[M0,R0,gyP(12,-2,-T),gyP(12,12,-T)],s2);for(let u=-2;u<12;u+=2){pxPoly(c,[gyP(u,12,0),gyP(u+.1,12,0),gyP(u+.1,12,-T),gyP(u,12,-T)],PC.navy);pxPoly(c,[gyP(12,u,0),gyP(12,u+.1,0),gyP(12,u+.1,-T),gyP(12,u,-T)],PC.night)}for(let u=-1;u<12;u+=3){const a=gyP(u,12,-1.1),b=gyP(12,u,-1.1);pxF(c,a[0],a[1],2,1,PC.cyan);pxF(c,b[0],b[1],2,1,PC.red)}const lb=gyP(-2,12,-1),rb=gyP(12,-2,-1);pxF(c,0,lb[1]-1,lb[0],3,PC.steel);pxF(c,rb[0],rb[1]-1,GY_W-rb[0],3,PC.steel)}
 else{const T=base==='ice'?1.8:1.4;pxPoly(c,[L0,M0,gyP(12,12,-T),gyP(-2,12,-T)],s1);pxPoly(c,[M0,R0,gyP(12,-2,-T),gyP(12,12,-T)],s2);
  pxPoly(c,[L0,M0,gyP(12,12,-.3),gyP(-2,12,-.3)],t2);pxPoly(c,[M0,R0,gyP(12,-2,-.3),gyP(12,12,-.3)],tkSh(t2,-.15));
  for(let i=0;i<70;i++){const u=R()*14-2,z=-.45-R()*(T-.6),fx=R()<.5,p=fx?gyP(u,12,z):gyP(12,u,z);pxF(c,p[0],p[1],R()<.5?2:1,1,base==='ice'?PC.cyan:tkSh(fx?s1:s2,R()<.5?-.25:.15))}
  if(base==='lava')for(let k=0;k<6;k++){const a=gyP(-1+k*2.2,12,-.4);for(let y=0;y<10;y++)pxF(c,a[0]+Math.round(Math.sin(y)*1),a[1]+y,1,1,y%3?PC.orange:PC.sun)}}
 for(let i=-2;i<12;i++)for(let j=-2;j<12;j++)gyQF(c,i,j,i+1,j+1,(i+j)%2?t1:t2);
 if(base==='building'){gyQF(c,-2,-2,12,-1.7,PC.white);gyQF(c,11.7,-2,12,12,PC.white);gyQF(c,-2,11.7,12,12,PC.white)}
 if(base==='hull')for(let i=-2;i<12;i+=2){gyQF(c,i,-2,i+.1,12,PC.navy);gyQF(c,-2,i,12,i+.1,PC.navy)}
 for(let i=0;i<40;i++){const x=R()*14-2,y=R()*14-2;if(x>-.2&&x<10.2&&y>-.2&&y<10.2)continue;const p=gyP(x,y);pxF(c,p[0],p[1],1,1,tkSh(t1,R()<.5?-.15:.15))}}
function gyDeco(c,li){const at=(x,y)=>gyP(x,y),B=(x,y,w,d,h,t)=>gyBox(c,x,y,0,w,d,h,t,tkSh(t,-.3),tkSh(t,-.15));
 const bush=(x,y,col)=>{const p=at(x,y);pxDisc(c,p[0],p[1]-3,4,tkSh(col,-.2));pxDisc(c,p[0]-1,p[1]-4,3,col);pxF(c,p[0]-2,p[1]-6,2,1,tkSh(col,.3))};
 const rock=(x,y,col)=>{const p=at(x,y);pxF(c,p[0]-3,p[1]-3,7,3,col);pxF(c,p[0]-2,p[1]-4,5,1,tkSh(col,.25));pxF(c,p[0]-3,p[1],7,1,tkSh(col,-.3))};
 const pine=(x,y)=>{const p=at(x,y);gyPine(c,p[0]-6,p[1]+2)};
 if(li===0){bush(11,2,PC.green);bush(3,11,PC.green);B(11,7,.4,.4,1.2,PC.slate);const p=at(11.2,7.2);pxF(c,p[0]-2,p[1]-12,5,3,PC.red);B(5.5,10.6,2.4,1.2,.05,PC.mist)}
 else if(li===1){B(11,2.5,.9,.9,.8,PC.mist);B(11,6,.7,.7,.5,PC.steel);B(3,11,1.2,.6,.6,PC.mist);const p=at(11.3,9.5);pxF(c,p[0],p[1]-20,1,20,PC.slate);pxF(c,p[0]-1,p[1]-21,3,2,PC.red)}
 else if(li===2){const p=at(11,5);gyPalm(c,p[0]-1,p[1]);const q=at(4,11);pxF(c,q[0],q[1]-14,1,14,PC.brown);pxPoly(c,[[q[0]-8,q[1]-12],[q[0],q[1]-17],[q[0]+8,q[1]-12]],PC.red);pxPoly(c,[[q[0]-4,q[1]-12],[q[0],q[1]-17],[q[0]+4,q[1]-12]],PC.white);rock(8,11,PC.tan)}
 else if(li===3){pine(11,2);pine(11,6.5);pine(2.5,11);B(6,10.7,2,.35,.35,PC.brown);bush(11,10.5,PC.green)}
 else if(li===4){const p=at(11,3);gyCactus(c,p[0],p[1]);const q=at(3,11);gyCactus(c,q[0],q[1]);rock(8,11,PC.clay);rock(11,8,PC.brown)}
 else if(li===5){rock(11,3,PC.steel);rock(3,11,PC.slate);const p=at(11,8);pxF(c,p[0]-4,p[1]-2,8,2,PC.white);const f=at(7,11);pxF(c,f[0],f[1]-16,1,16,PC.choc);pxF(c,f[0]+1,f[1]-16,7,5,PC.red);pxF(c,f[0]+1,f[1]-14,7,1,PC.white)}
 else if(li===6){B(11,2.5,1,1,.9,PC.cyan);const p=at(4,11);pxDisc(c,p[0],p[1]-3,4,PC.white);pxDisc(c,p[0],p[1]-9,3,PC.white);pxF(c,p[0]-1,p[1]-10,1,1,PC.ink);pxF(c,p[0]+1,p[1]-10,1,1,PC.ink);pxF(c,p[0],p[1]-9,2,1,PC.orange);const q=at(11,8);pxF(c,q[0]-2,q[1]-8,4,8,PC.ink);pxF(c,q[0]-1,q[1]-6,2,5,PC.white);pxF(c,q[0],q[1]-9,1,1,PC.gold)}
 else if(li===7){rock(11,3,PC.plum);rock(4,11,PC.plum);for(let k=0;k<12;k++){const p=at(10.4+k*.12,5+k*.4);pxF(c,p[0],p[1],2,1,PC.orange)}for(let k=0;k<10;k++){const p=at(2+k*.5,10.5+k*.1);pxF(c,p[0],p[1],2,1,PC.sun)}}
 else if(li===8){[[11,3,PC.rose],[3,11,PC.gold],[11,8,PC.pink]].forEach(([x,y,col])=>{const p=at(x,y);for(let k=0;k<4;k++)pxF(c,p[0]-3+k*2,p[1]-4-k%2*3,1,5+k%2*3,col);pxF(c,p[0]-3,p[1]-1,7,1,tkSh(col,-.35))});const p=at(7,11);gySeaweed(c,p[0],p[1])}
 else if(li===9){[[11,3,4],[4,11,3],[11,8,3]].forEach(([x,y,r])=>{const p=at(x,y);pxF(c,p[0]-r,p[1]-1,r*2,2,PC.steel);pxF(c,p[0]-r+1,p[1]-2,r*2-2,1,PC.white)});const q=at(7.5,11);pxF(c,q[0],q[1]-16,1,16,PC.mist);pxF(c,q[0]+1,q[1]-16,7,4,PC.red);pxF(c,q[0]+1,q[1]-14,7,1,PC.white)}
 else if(li===10){B(11,3,.6,.6,1.5,PC.steel);const p=at(11.3,3.3);pxF(c,p[0],p[1]-22,1,10,PC.mist);pxDisc(c,p[0],p[1]-23,2,PC.cyan);B(3.5,11,1.4,.6,.5,PC.deep);B(11,8,.8,.8,.4,PC.slate)}
 else if(li===11){rock(11,3,PC.choc);rock(4,11,PC.rust);B(10.8,7,1,.7,.35,PC.mist);const p=at(11.3,7.3);pxDisc(c,p[0]-4,p[1]+1,1,PC.ink);pxDisc(c,p[0]+4,p[1]+1,1,PC.ink);pxF(c,p[0],p[1]-8,1,4,PC.steel);pxF(c,p[0]-2,p[1]-9,5,1,PC.mist)}
 else if(li===12){[[11,3,PC.pink],[4,11,PC.cyan],[11,8,PC.hot]].forEach(([x,y,col])=>{const p=at(x,y);pxPoly(c,[[p[0]-3,p[1]],[p[0],p[1]-12],[p[0]+3,p[1]]],col);pxPoly(c,[[p[0],p[1]],[p[0],p[1]-12],[p[0]+3,p[1]]],tkSh(col,-.35));pxF(c,p[0]-1,p[1]-9,1,3,PC.white)})}}

// Found items stand on wall shelves: rarest first, up to 12 (two shelves on the left wall, one on the right).
// Sprite cache. Each sprite is anchored so the middle of its footprint stands on its floor spot.
const GY_IM={};let GY_RT=0;
function gyImg(n,tint){const k=n+(tint||'');let o=GY_IM[k];if(o)return o.ok?o:null;o=GY_IM[k]={ok:false};const im=new Image();
 im.onload=()=>{const cv=document.createElement('canvas');cv.width=im.width;cv.height=im.height;const c=cv.getContext('2d');c.drawImage(im,0,0);if(tint){c.globalCompositeOperation='source-atop';c.globalAlpha=.45;c.fillStyle=tint;c.fillRect(0,0,cv.width,cv.height)}
  const d=c.getImageData(0,0,cv.width,cv.height).data;let yb=0;for(let y=cv.height-1;y>=0&&!yb;y--)for(let x=0;x<cv.width;x++)if(d[(y*cv.width+x)*4+3]>0){yb=y;break}
  let sx=0,n2=0;for(let y=Math.max(0,yb-5);y<=yb;y++)for(let x=0;x<cv.width;x++)if(d[(y*cv.width+x)*4+3]>0){sx+=x;n2++}
  let x0=cv.width,x1=0;for(let y=0;y<cv.height;y++)for(let x=0;x<cv.width;x++)if(d[(y*cv.width+x)*4+3]>0){if(x<x0)x0=x;if(x>x1)x1=x}
  // the lowest pixel is the front corner of the object's footprint; the footprint centre sits a quarter of its width higher
  o.cv=cv;o.ax=n2?sx/n2:cv.width/2;o.ay=yb+1-Math.round((x1-x0+1)/4);o.ok=true;clearTimeout(GY_RT);GY_RT=setTimeout(()=>{try{gyPaint()}catch(e){}},40)};
 im.src='img/gym/'+n+'.png?v=1';return null}
const gyDrawSpr=(c,o,x,y)=>c.drawImage(o.cv,Math.round(x-o.ax),Math.round(y-o.ay));
// The lifter at the same scale as the pack: built from simple shapes on an 18 x 44 grid, then outlined in a darker tone of
// each colour and lit from the top left, like the pack sprites.
let GY_LCV=null;
function gyLifter(){if(GY_LCV)return GY_LCV;const W=18,H=44,id=new Uint8Array(W*H),C=[null,PC.skin,PC.choc,PC.red,PC.navy,PC.white,PC.ink];
 const put=(x,y,v)=>{if(x>=0&&y>=0&&x<W&&y<H)id[y*W+x]=v};const ell=(cx,cy,rx,ry,v)=>{for(let y=0;y<H;y++)for(let x=0;x<W;x++){const dx=(x+.5-cx)/rx,dy=(y+.5-cy)/ry;if(dx*dx+dy*dy<=1)put(x,y,v)}};
 const cap=(x1,y1,x2,y2,r,v)=>{for(let y=0;y<H;y++)for(let x=0;x<W;x++){const px=x+.5,py=y+.5,vx=x2-x1,vy=y2-y1,t=Math.max(0,Math.min(1,((px-x1)*vx+(py-y1)*vy)/(vx*vx+vy*vy))),dx=px-(x1+vx*t),dy=py-(y1+vy*t);if(dx*dx+dy*dy<=r*r)put(x,y,v)}};
 [[3.2,13.5,2.5,26,1.9],[2.5,26,2.8,30.5,1.6]].forEach(([a,b,c2,d,r])=>{cap(a,b,c2,d,r,1);cap(18-a,b,18-c2,d,r,1)});ell(2.9,31,1.5,1.5,1);ell(15.1,31,1.5,1.5,1);
 ell(3.6,14,2.4,2.4,1);ell(14.4,14,2.4,2.4,1);
 for(let y=12;y<28;y++){const w=y<16?5.2:5.2-(y-16)*.16;for(let x=Math.round(9-w);x<Math.round(9+w);x++)put(x,y,3)}
 ell(9,6.2,3.6,4.3,1);ell(9,3.6,3.9,2.7,2);for(let x=5;x<13;x++)put(x,5,2);put(7,7,6);put(10,7,6);for(let y=10;y<13;y++)for(let x=8;x<11;x++)put(x,y,1);
 for(let y=27;y<33;y++)for(let x=5;x<13;x++)put(x,y,4);for(let y=31;y<33;y++)put(9,y,0);
 cap(7,33,7.2,40.5,1.7,1);cap(11,33,10.8,40.5,1.7,1);for(let y=40;y<43;y++){for(let x=5;x<9;x++)put(x,y,5);for(let x=10;x<14;x++)put(x,y,5)}
 const cv=document.createElement('canvas');cv.width=W;cv.height=H;const c=cv.getContext('2d'),sh=(h,f)=>tkSh(h,f);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const v=id[y*W+x];if(!v)continue;const g=(X,Y)=>X<0||Y<0||X>=W||Y>=H?0:id[Y*W+X];let col=C[v];
  if(v===6)col=PC.ink;else if(!g(x-1,y)||!g(x+1,y)||!g(x,y-1)||!g(x,y+1))col=sh(C[v],-.5);else if(g(x+1,y)!==v||g(x,y+1)!==v)col=sh(C[v],-.25);else if(g(x-1,y)!==v||g(x,y-1)!==v)col=sh(C[v],.25);
  c.fillStyle=col;c.fillRect(x,y,1,1)}GY_LCV={cv,ax:9,ay:41};return GY_LCV}
// Hand-drawn machines (no free sprite exists): kettlebells, plant and the sci-fi set. Each draws around its floor centre.
const GY_FN={
 kb(c,x,y){const o=gyImg('s_kettlebell');if(!o)return;[[-.5,-.2],[.4,-.4],[0,.4]].forEach(([dx,dy])=>{const p=gyP(x+dx,y+dy);gyDrawSpr(c,o,p[0],p[1])})},
 plant(c,x,y){gyBox(c,x-.4,y-.4,0,.8,.8,.7,PC.clay,PC.choc,PC.brown);const p=gyP(x,y,.7);[[0,-9,8,PC.green],[-6,-5,6,PC.lime],[6,-6,6,PC.pine],[0,-15,5,PC.lime],[-3,-12,4,PC.green]].forEach(([dx,dy,r,col])=>pxDisc(c,p[0]+dx,p[1]+dy,r,col))},
 o2(c,x,y){gyBox(c,x-.9,y-1.3,0,1.8,2.6,.15,PC.mist,PC.steel,PC.slate);gyBox(c,x-.8,y-1.2,.15,1.6,2.4,3.4,'rgba(170,225,250,.55)','rgba(110,180,230,.6)','rgba(130,200,240,.55)');gyBox(c,x-.8,y-1.2,3.55,1.6,2.4,.25,PC.white,PC.mist,PC.steel);
  pxPoly(c,[gyP(x+.8,y-1,3),gyP(x+.8,y+1,3),gyP(x+.8,y+1,3.2),gyP(x+.8,y-1,3.2)],PC.cyan);gyBox(c,x-.3,y-.3,.15,.6,.6,.3,PC.cyan,PC.teal,PC.sky)},
 cryo(c,x,y){gyBox(c,x-.8,y-1,0,1.6,2,.2,PC.mist,PC.steel,PC.slate);gyBox(c,x-.7,y-.9,.2,1.4,1.8,2.7,'rgba(225,245,255,.8)','rgba(170,215,240,.8)','rgba(195,230,250,.8)');gyBox(c,x-.7,y-.9,2.9,1.4,1.8,.2,PC.cyan,PC.sky,PC.deep);for(let i=0;i<7;i++){const p=gyP(x+.7,y-.7+i*.25,.6+((i*7)%5)*.4);pxF(c,p[0],p[1],2,1,PC.white)}},
 holo(c,x,y){pxPoly(c,[gyP(x-.7,y-.7),gyP(x+.7,y-.7),gyP(x+.7,y+.7),gyP(x-.7,y+.7)],'rgba(44,232,245,.4)');const o=gyLifter(),p=gyP(x,y);c.save();c.globalAlpha=.55;c.drawImage(o.cv,Math.round(p[0]-o.ax),Math.round(p[1]-o.ay));c.globalAlpha=.35;c.fillStyle=PC.cyan;c.fillRect(Math.round(p[0]-o.ax),Math.round(p[1]-o.ay),o.cv.width,o.cv.height);c.restore()},
 ag(c,x,y){const o=gyImg('treadmill','#2ce8f5'),p=gyP(x,y);if(o)gyDrawSpr(c,o,p[0],p[1]);gyBox(c,x-.9,y-1.2,.3,1.8,2.4,2.2,'rgba(160,240,255,.22)','rgba(110,200,240,.28)','rgba(130,215,245,.25)')}};
// Found items stand on a wall shelf (the three rarest, at pack size). Trophies stand on a wooden stand in the room.
// Some found items have a logical spot next to a machine (the gym bag by the lockers, gloves by the punching bag...).
// They stand there once you own both. The rest go on the left-wall shelf, rarest first.
const GY_SPOT={'Gym bag':['Lockers',.9,.9],'Shaker bottle':['Flat bench',.9,.7],'Boxing gloves':['Punching bag',.9,.5],'Jump rope':['Yoga mat',-.5,.8],'Foam roller':['Yoga mat',.7,-.6],'Medicine ball':['Plyo box',.9,.4],'Gym towel':['Treadmill',.7,1.2],'Kettlebell':['Kettlebells',.6,.8],'Dumbbells':['Dumbbell rack',.4,1.2]};
function gyFloorItems(st,own){const out=[];Object.keys(st.col).map(Number).forEach(ci=>{const x=GY_COL[ci],sp=GY_SPOT[x[0]];if(!sp)return;const m=own.find(o=>o.m.n===sp[0]);if(!m)return;out.push({ci,at:[m.at[0]+sp[1],m.at[1]+sp[2]]})});return out}
// Shelves grow with the room: about one place per 1.4 tiles of wall.
function gyShelves(c,skip){let st;try{st=gyStats()}catch(e){return}const N=GY_N,cap=Math.max(3,Math.floor((N-2.8)/1.4)+1);
 const own=Object.keys(st.col).map(Number).filter(ci=>!(skip||[]).includes(ci)).sort((p,q)=>GY_COL[q][1]-GY_COL[p][1]||p-q).slice(0,cap);
 if(own.length){gyBox(c,0,2.1,4.2,.55,(cap-1)*1.4+1.5,.18,PC.sand,PC.tan,PC.brown);own.forEach((ci,k)=>{const x=GY_COL[ci],o=gyImg(x[2],x[3]?'#feae34':'');if(!o)return;const p=gyP(.3,2.8+k*1.4,4.38);gyDrawSpr(c,o,p[0],p[1])})}
 // Trophies: the newest cups on the right-wall shelf above the strength wall.
 const tc=Math.max(3,Math.floor((N-3)/.95));if(st.tro){const n=Math.min(st.tro,tc);gyBox(c,2,0,4.3,n*.95+.95,.55,.18,PC.sand,PC.tan,PC.brown);const first=st.tro-n;for(let i=first;i<st.tro;i++){const k=i-first,p=gyP(2.5+k*.95,.3,4.48),[g,G]=gyCupCol(i);GY_CUP.forEach((r,j)=>[...r].forEach((ch,q)=>{const col=ch==='g'?g:ch==='G'?G:ch==='b'?PC.choc:null;if(col)pxF(c,p[0]-9+q*2,p[1]-22+j*2,2,2,col)}))}}}
function gyTrophyStand(c,x,y){let st;try{st=gyStats()}catch(e){return}if(!st.tro)return;gyBox(c,x-.7,y-.45,0,1.4,.9,.55,PC.brown,PC.choc,PC.plum);gyBox(c,x-.72,y-.47,.55,1.44,.94,.08,PC.tan,PC.brown,PC.choc);
 const first=Math.max(0,st.tro-3);for(let i=first;i<st.tro;i++){const k=i-first,p=gyP(x-.45+k*.45,y+.05,.63),[g,G]=gyCupCol(i);GY_CUP.forEach((r,j)=>[...r].forEach((ch,q)=>{const col=ch==='g'?g:ch==='G'?G:ch==='b'?PC.choc:null;if(col)pxF(c,p[0]-9+q*2,p[1]-22+j*2,2,2,col)}))}}
// Each machine gets a 1-pixel dark outline, like a hand-made sprite.
let GY_OC=null;
function gyOutline(o){const im=o.getImageData(0,0,GY_W,GY_H),d=im.data,W=GY_W,H=GY_H,out=[];for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){const i=(y*W+x)*4;if(d[i+3]>40)continue;if(d[i+3-4]>40||d[i+3+4]>40||d[i+3-W*4]>40||d[i+3+W*4]>40)out.push(i)}out.forEach(i=>{d[i]=24;d[i+1]=20;d[i+2]=37;d[i+3]=255});o.putImageData(im,0,0)}
// Locations need this many machines before you can move there.
const gyLocNeed=i=>Math.min(GY_MACH.length,i*2);
const gyNeedN=m=>m.need||7;
const gyLocFor=n=>GY_NS.findIndex(v=>v>=n);
function gyRoom(cv,g){const c=cv.getContext('2d');c.imageSmoothingEnabled=false;c.clearRect(0,0,GY_W,GY_H);const li=g.loc||0,L=GY_LOC[li]||GY_LOC[0];gySize(li);
 // background scenes are drawn on a 240 x 176 plan at 3x; the middle of it fills the canvas
 c.setTransform(3,0,0,3,-72,-52);L.bg(c);c.setTransform(1,0,0,1,0,0);
 GY_SC=true;gyGround(c,li);gyFloorDraw(c,g.f||0);gyWallDraw(c,g.w||0);
 gyQR(c,5.6,9.2,3.9,5.1,'#1f2433');let ci=0;const s0=gyP(6.05,0,4.75);[...'GYM'].forEach(ch=>{PX_FONT[ch].forEach((r,j)=>[...r].forEach((b,i)=>{if(b==='1'){const k=ci+i;pxF(c,s0[0]+k*3,s0[1]+Math.round(k*1.5)+j*2,3,2,'#ffd166')}}));ci+=4});
 GY_SC=false;pxQuant(c,GY_W,GY_H);
 const N=GY_N,own=GY_MACH.slice(0,g.m||0).filter(m=>gyNeedN(m)<=N),mat=own.find(m=>m.n==='Yoga mat'),lp=mat?[mat.at[0]+.2,mat.at[1]+.1]:[N*.5,N*.62],ts=[N*.18+.6,N-.7];
 const pos=m=>m.corner?[N-.8,N-.8]:m.at,items=own.map(m=>({z:pos(m)[0]+pos(m)[1],m,at:pos(m)}));items.push({z:lp[0]+lp[1]+.01,lift:1});
 const oc=GY_OC||(GY_OC=document.createElement('canvas'));oc.width=GY_W;oc.height=GY_H;const o=oc.getContext('2d');o.imageSmoothingEnabled=false;
 items.sort((p,q)=>p.z-q.z).forEach(it=>{if(it.lift){const p=gyP(lp[0],lp[1]),s2=gyLifter();pxF(c,Math.round(p[0]-6),Math.round(p[1]),12,2,'rgba(24,20,37,.3)');gyDrawSpr(c,s2,p[0],p[1]);return}
  if(it.fi){const x=GY_COL[it.fi.ci],s2=gyImg(x[2],x[3]?'#feae34':'');if(s2){const p=gyP(it.fi.at[0],it.fi.at[1]);gyDrawSpr(c,s2,p[0],p[1])}return}const m=it.m;
  if(m.spr){const s2=gyImg(m.spr,m.tint);if(s2){const p=gyP(it.at[0],it.at[1]);gyDrawSpr(c,s2,p[0],p[1])}return}
  o.clearRect(0,0,GY_W,GY_H);GY_FN[m.fn](o,it.at[0],it.at[1]);if(m.fn!=='kb'&&m.fn!=='holo'&&m.fn!=='ag')gyOutline(o);c.drawImage(oc,0,0)});
 GY_SC=true;const wt=GY_WALLS[g.w||0];gyBox(c,10,0,0,.18,10.18,.3,wt.t,wt.l,wt.r);gyBox(c,0,10,0,10,.18,.3,wt.t,wt.l,wt.r);gyDeco(c,li);GY_SC=false}

/* ---------- Gym: state, coins and screens ---------- */
const gyG=()=>{if(!S.gy||typeof S.gy!=='object')S.gy={m:0,w:0,f:0,loc:0,sp:0};return S.gy};
const GY_VOL=[[500,'a grand piano'],[1500,'a car'],[6000,'an elephant'],[12000,'a school bus'],[40000,'a loaded lorry'],[150000,'a blue whale'],[400000,'a Boeing 747'],[2000000,'a space shuttle at launch'],[7300000,'the Eiffel Tower'],[52000000,'the Titanic']];
function gyVolStep(v){let i=0;while(i<GY_VOL.length&&v>=GY_VOL[i][0])i++;if(i<GY_VOL.length)return{done:i,prev:i?GY_VOL[i-1]:null,next:GY_VOL[i]};const last=GY_VOL[GY_VOL.length-1],k=Math.floor(v/last[0])+1;return{done:i+k-2,prev:[last[0]*(k-1),(k-1)+'× '+last[1]],next:[last[0]*k,k+'× '+last[1]]}}
// Volume trophies pay out once: 100 coins for the first, 200 for the second, and so on (1,000 each after the tenth).
const gyTroCoins=n=>{let c=0;for(let i=0;i<n;i++)c+=i<10?100*(i+1):1000;return c};
const gyTroName=i=>i<GY_VOL.length?GY_VOL[i][1]:(Math.floor(i/GY_VOL.length)+1)+'× '+GY_VOL[i%GY_VOL.length][1];
const GY_CUP=['.ggggggg.','gGGGGGGGg','gGGGGGGGg','.gGGGGGg.','..gGGGg..','...gGg...','....g....','...ggg...','..ggggg..','.bbbbbbb.','.bbbbbbb.'];
const gyCupCol=i=>i<3?[PC.brown,PC.clay]:i<6?[PC.steel,PC.mist]:[PC.gold,PC.sun];
function gyCupIcon(i,own){const cv=document.createElement('canvas');cv.width=11;cv.height=13;const c=cv.getContext('2d'),[g,G]=own?gyCupCol(i):[PC.mist,PC.mist];pxSprite(c,1,1,GY_CUP,{g,G,b:own?PC.choc:PC.steel});return cv.toDataURL()}
const gyMedal=n=>n>=15?['Diamond'+(n>=20?' '+'★'.repeat(Math.min(10,Math.floor((n-15)/5))):''),'#5fd4f4']:n>=10?['Platinum','#b8c4d6']:n>=6?['Gold','#e0a106']:n>=3?['Silver','#9aa4b2']:n>=1?['Bronze','#b8733a']:['',''];
function gyToast(t,good){const n=document.querySelectorAll('.gytoast').length,d=document.createElement('div');d.className='gytoast';d.textContent=t;d.style.cssText=`position:fixed;left:50%;top:calc(env(safe-area-inset-top) + ${14+n*48}px);transform:translateX(-50%);z-index:60;background:${good===false?'#3e2731':'#181425'};color:${good===false?'#f6757a':'#fee761'};font:600 14px var(--mono,monospace);padding:10px 14px;border-radius:10px;box-shadow:0 6px 20px rgba(0,0,0,.25);max-width:90vw;text-align:center`;document.body.appendChild(d);setTimeout(()=>d.remove(),2600)}
// A set earns coins only if you rested the full rest time of the set before it. The first set always counts.
function gyValid(a){const all=[];(a.ex||[]).forEach(e=>(e.s||[]).forEach(s=>{if(s.d)all.push({t:s.t||0,rest:+e.rest||90})}));all.sort((p,q)=>p.t-q.t);let v=0;all.forEach((s,i)=>{if(!i||!s.t||!all[i-1].t||(s.t-all[i-1].t)/1e3>=all[i-1].rest-3)v++});return{v,n:all.length}}
function gyAfterFinish(a,b4){const l=S.log[S.log.length-1];if(!l)return;GY_ST=null;const af=gyStats(),{v,n}=gyValid(a);
 const prs=(l.ex||[]).filter(e=>af.ex[e.n]&&af.ex[e.n].prs>((b4.ex[e.n]||{}).prs||0)).map(e=>[e.n,af.ex[e.n].w,af.ex[e.n].r]);
 const ups=GY_MUS.map(m=>[m,b4.mus[m].l,af.mus[m].l]).filter(x=>x[2]>x[1]),lv=ups.reduce((s,x)=>s+(x[1]?x[2]-x[1]:0),0);
 l.co=v*10+prs.length*30+Math.min(lv,20)*5;l.vs=v;GY_ST=null;const st=gyStats(),di=S.log.length-1,drop=gyDrop(l,di),dup=st.col[drop]>1;
 const tr=[];for(let i=b4.tro;i<st.tro;i++)tr.push(i);S.gwin={co:l.co,v,n,prs,ups,lv,drop,dup,tr,at:Date.now()};chime([523,659,784,1047])}
function gyPRcheck(n,w,r){const a=S.active;if(!a)return;a.prt=a.prt||{};const st=gyStats(),x=st.ex[n],sd=gyStd(n),v=gyE1(sd,w,r,st.bw);if(!x||!x.b||!(v>x.b*1.0001))return;
 const lv0=x.sd?x.lv.l:0,lv1=x.sd?gyLevel(v,gyThr(x.sd,st.bw)).l:0,key=n+'|'+lv1;if(a.prt[key])return;a.prt[key]=1;
 gyToast('New record · '+n+' '+(num(w)?num(w)+' kg × ':'')+r,true);if(lv1>lv0)setTimeout(()=>gyToast(GY_MN[gyMus(n)[0]]+' level '+lv0+' → '+lv1,true),350);chime([659,784,1047,1319]);try{confetti(true)}catch(e){}}
// Called right after a set is ticked: did you rest the full rest time of the set before? That decides the 10 coins.
function gySetCoin(a,st){const all=[];(a.ex||[]).forEach(e=>(e.s||[]).forEach(s2=>{if(s2.d&&s2.t&&s2!==st)all.push({t:s2.t,rest:+e.rest||90})}));const prev=all.filter(q=>q.t<=st.t).sort((p,q)=>q.t-p.t)[0];
 if(!prev||(st.t-prev.t)/1e3>=prev.rest-3)gyToast('+10 coins',true);else{const left=Math.ceil(prev.rest-(st.t-prev.t)/1e3);gyToast('Rest not done ('+left+' s left) · no coins for this set',false)}}
function gyWorkoutBar(){const a=S.active;if(!a)return'';const{v,n}=gyValid(a),st=gyStats();setTimeout(gyPaint,0);
 return`<div class=card style="display:flex;align-items:center;gap:12px;padding:10px 12px;background:#181425;color:#e8eef7;border:0"><canvas id=gyt width=${GY_W} height=${GY_H} style="width:92px;height:67px;image-rendering:pixelated;border-radius:6px;flex:none"></canvas><span style="flex:1;min-width:0"><b style="font:600 18px var(--mono);color:#fee761;display:block">+${v*10} coins</b><small style="margin:0;color:#c0cbdc">${v} of ${n} sets counted · wait the full rest to earn a set · balance ${r0(st.coins)}</small></span></div>`}
function gyFlowCoins(R){if(!R||!R.steps)return 0;const sk=R.sk||{};return Math.round(R.steps.reduce((a,s,i)=>a+(sk[i]?0:s[1]),0)/60*2)}
function gySetTag(n,mains,helps){const list=[mains.join(' ')].concat(helps.length?['/ '+helps.join(' ')]:[]);if(!helps.length&&mains.length)list[0]+=' /';const L=String(S.cfg.tpl||'').split('\n').map(l=>{if(!l.trim()||l.trim()[0]==='#')return l;const f=l.split('|');if(f[0].trim().toLowerCase()!==n.toLowerCase())return l;while(f.length<4)f.push(['','3','8-12','90'][f.length]);f[4]=list.join(' ');return f.join('|')});S.cfg.tpl=L.join('\n');GY_TM=null;GY_ST=null}
function gyExEditor(names){const open=S.gme||'';return names.map(n=>{const m=gyMus(n),tag=!!gyTagMap()[n.toLowerCase()],sd=gyStd(n);
 return`<div style="border-bottom:1px solid var(--hl);padding:8px 0"><button data-a=gymed data-n="${esc(n)}" style="all:unset;display:flex;width:100%;align-items:center;gap:8px;cursor:pointer"><b style="font-weight:500;flex:1">${esc(n)}</b><small style="margin:0">${m.length?m.map((k,i)=>GY_MN[k]+(i>=gyMainN(n)?' (helper)':'')).join(', '):'no muscles yet'}${tag?'':' · auto'}</small>${ic('pencil',14)}</button>${open===n?`<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px">${GY_MUS.map(k=>{const i=m.indexOf(k),mn=gyMainN(n),st=i<0?'':i<mn?'main':'help';return`<button class=chip data-a=gymus data-n="${esc(n)}" data-v=${k} style="margin:0;${st==='main'?'background:var(--g);color:#fff;border-color:var(--g)':st==='help'?'background:var(--c2);border:1px dashed var(--g);color:var(--g)':''}">${GY_MN[k]}${st==='help'?' · helper':''}</button>`}).join('')}</div><small style="display:block;margin-top:6px">Tap once for a main muscle (counts fully), twice for a helper (counts 8 levels lower), three times to remove. ${sd&&sd[1]?'Strength standard: '+sd[4]+'.':'No strength standard for this exercise, so it adds sets and coins but no level.'}</small>`:''}</div>`}).join('')}
const gyTplNames=()=>{const o=[];Object.values(tpls()).forEach(a=>a.forEach(e=>{if(!o.includes(e.n))o.push(e.n)}));return o};

function gyWinCard(){const w=S.gwin;if(!w)return'';if(!w.shown){w.shown=1;setTimeout(()=>{try{confetti(true)}catch(e){}},200)}const col=GY_COL[w.drop],rr=GY_RAR[col[1]];
 return`<div class=card style="background:#1f2433;color:#e8eef7;border:0"><div style="display:flex;align-items:center;gap:10px"><span style="display:flex;color:#ffd166">${ic('award',26)}</span><b style="font-size:17px;flex:1">Workout done · +${w.co} coins</b><button data-a=gywinx aria-label="Close" style="all:unset;cursor:pointer;color:#9fb3cf">✕</button></div>
 <small style="color:#c9d4e3;display:block;margin-top:6px">${w.v} of ${w.n} sets counted with full rest (${w.v*10} coins)${w.prs.length?` · ${w.prs.length} PR${w.prs.length>1?'s':''} (+${w.prs.length*30})`:''}${w.lv?` · ${w.lv} level${w.lv>1?'s':''} up (+${Math.min(w.lv,20)*5})`:''}</small>
 ${w.prs.length?`<div style="margin-top:8px">${w.prs.map(([n,wt,r])=>`<div style="font:500 14px var(--mono);color:#ffd166">New record · ${esc(n)} ${num(wt)?num(wt)+' kg × ':''}${r}</div>`).join('')}</div>`:''}
 ${w.ups.length?`<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px">${w.ups.map(([m,a,b])=>`<span style="font:500 12px var(--mono);background:#2c3447;border-radius:6px;padding:3px 7px">${GY_MN[m]} ${a||'-'} → ${b}</span>`).join('')}</div>`:''}
 ${(w.tr||[]).map(i=>`<div style="display:flex;align-items:center;gap:10px;margin-top:10px"><img src="${gyCupIcon(i,1)}" width=33 height=39 style="image-rendering:pixelated"><small style="color:#fee761;margin:0">New trophy: lifted as much as ${gyTroName(i)} in total · +${i<10?100*(i+1):1000} coins</small></div>`).join('')}
 <div style="display:flex;align-items:center;gap:10px;margin-top:10px;padding-top:10px;border-top:1px solid #2c3447"><img src="${gyColIcon(w.drop)}" width=48 height=48 style="image-rendering:pixelated;background:#2c3447;border-radius:6px;padding:2px;${gyColStyle(w.drop,1)}"><small style="color:#c9d4e3;margin:0">Found: <b style="color:${rr[1]}">${col[0]}</b> · ${rr[0]}${w.dup?' · double, +15 coins':''}</small></div>
 ${location.hash.startsWith('#/gym')?'':`<a class=btn href="#/gym" style="margin-top:10px;background:#2c3447;color:#fff;border:0">${ic('dumbbell',16)} Open your gym</a>`}</div>`}
function gyTrainCard(){const st=gyStats(),g=gyG(),L=GY_LOC[g.loc||0],m=GY_MACH[g.m||0];setTimeout(gyPaint,0);
 return gyWinCard()+`<div class=card style="padding:10px"><div style="display:flex;justify-content:space-between;font:500 13px var(--mono);color:var(--t2);margin-bottom:6px"><span>Your gym · ${L.n}</span><span style="display:flex;align-items:center;gap:4px">${ic('coin',14)} ${r0(st.coins)}</span></div>
 <a href="#/gym" style="display:block"><canvas id=gyt width=${GY_W} height=${GY_H} style="width:100%;image-rendering:pixelated;border-radius:8px;display:block"></canvas></a>
 <div style="display:flex;align-items:center;gap:10px;margin-top:8px"><span style="flex:1;min-width:0"><small style="margin:0">Body level ${st.body} · ${g.m||0}/${GY_MACH.length} machines</small><b style="font-weight:500;display:block">${m?'Next: '+m.n:'Every machine owned'}</b></span>${m?(gyNeedN(m)>(GY_NS[g.loc||0]||7)?`<small style="margin:0;white-space:nowrap">needs a bigger gym</small>`:`<button class="btn ${st.coins>=m.p?'pri':''}" data-a=gybuy data-v=m ${st.coins>=m.p?'':'disabled'} style="margin:0;white-space:nowrap">${ic('coin',14)} ${r0(m.p)}</button>`):''}<a class=btn href="#/gym" style="margin:0">Open</a></div></div>`}

function gyShop(st,g){const row=(lbl,name,price,kind,ok,why)=>`<div style="display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid var(--hl)"><span style="flex:1;min-width:0"><small style="margin:0">${lbl}</small><b style="font-weight:500;display:block">${name}</b>${why?`<small style="margin:0">${why}</small>`:''}</span>${price==null?`<small style="margin:0">All done</small>`:`<button class="btn ${ok?'pri':''}" data-a=gybuy data-v=${kind} ${ok?'':'disabled'} style="margin:0;white-space:nowrap">${ic('coin',14)} ${r0(price)}</button>`}</div>`;
 const m=GY_MACH[g.m||0],mN=m?gyNeedN(m):0,mFit=!m||mN<=(GY_NS[g.loc||0]||7),w=GY_WALLS[(g.w||0)+1],f=GY_FLOORS[(g.f||0)+1],li=(g.loc||0)+1,l=GY_LOC[li],need=l?gyLocNeed(li):0;
 return`<div class=card style="padding:6px 14px">${row('Next machine',m?m.n:'Every machine',m?m.p:null,'m',m&&mFit&&st.coins>=m.p,m&&!mFit?`Needs a bigger gym (${mN} × ${mN}): move to ${GY_LOC[gyLocFor(mN)].n}`:'')}${row('Walls',w?GY_WALLS[g.w||0].n+' → '+w.n:GY_WALLS[g.w||0].n,w?w.p:null,'w',w&&st.coins>=w.p)}${row('Floor',f?GY_FLOORS[g.f||0].n+' → '+f.n:GY_FLOORS[g.f||0].n,f?f.p:null,'f',f&&st.coins>=f.p)}${row('Move the gym',l?'To '+l.n+' · room '+GY_NS[li]+' × '+GY_NS[li]:'You reached deep space',l?l.p:null,'loc',l&&st.coins>=l.p&&(g.m||0)>=need,l&&(g.m||0)<need?`Needs ${need} machines (you have ${g.m||0})`:'')}</div>`}
function gyMusDetail(st,k){const m=st.mus[k],sh=m.l?gyShade(m.r,m.f):[192,203,220];
 const head=`<div style="display:flex;justify-content:space-between;gap:8px;align-items:baseline"><b style="font-weight:500;font-size:17px">${GY_MN[k]}</b><span style="font:500 13px var(--mono)">${m.l?'level '+m.l+' · '+GY_RANK[m.r]:'not rated yet'}</span></div>${m.l?`<div class=bar style="height:8px;margin:6px 0"><i style="width:${Math.round(m.f*100)}%;background:rgb(${sh})"></i></div>`:''}`;
 if(!m.list.length)return head+`<small style="display:block">No exercise in your templates has this as a main muscle.</small><small style="display:block;margin:0">This week: ${st.wkD[k]} direct + ${st.wkI[k]} indirect sets</small>`;
 return head+`<small style="display:block;margin:0 0 4px">Average of ${m.list.length} template lift${m.list.length>1?'s':''} against Strength Level averages for your bodyweight:</small>`+m.list.map(t=>`<div style="display:flex;justify-content:space-between;gap:8px;padding:3px 0;border-top:1px solid var(--hl)"><small style="margin:0;color:var(--t)">${esc(t.n)}${t.old?' (older exercise)':''}</small><small style="margin:0;font-family:var(--mono);white-space:nowrap">${!t.sd?'no standard':t.lv.l?'lv '+t.lv.l+' · '+GY_RANK[t.lv.r]:'not logged yet'}</small></div>${t.lv.l?`<small style="display:block;margin:0 0 2px">Best ${num(t.w)?num(t.w)+' kg × ':''}${t.r}${t.from?' (logged as '+esc(t.from)+')':''} · next level: ${gyNextTxt(t)}</small>`:''}`).join('')+`<small style="display:block;margin-top:6px">This week: ${st.wkD[k]} direct + ${st.wkI[k]} indirect sets</small>`}
function vGym(){const st=gyStats(),g=gyG(),sel=S.gsel||'',L=GY_LOC[g.loc||0],vw=S.gvw||'s';setTimeout(gyPaint,0);
 const vs=gyVolStep(st.vol),pct=vs.prev?Math.round((st.vol-vs.prev[0])/(vs.next[0]-vs.prev[0])*100):Math.round(st.vol/vs.next[0]*100);
 const exs=st.tl.slice();
 const musRows=GY_MUS.map(k=>[k,st.mus[k]]).sort((a,b)=>b[1].l-a[1].l).map(([k,m])=>{const sh=vw==='w'?gyWkCol(st,k):m.l?gyShade(m.r,m.f):[192,203,220];return`<button data-a=gysel data-v=${k} style="all:unset;display:flex;width:100%;align-items:center;gap:8px;padding:6px 0;border-bottom:1px solid var(--hl);cursor:pointer;${sel===k?'font-weight:600':''}"><i style="width:12px;height:12px;border-radius:3px;background:rgb(${sh});flex:none"></i><span style="flex:1">${GY_MN[k]}</span><small style="margin:0;font-family:var(--mono)">${vw==='w'?st.wkD[k]+' + '+st.wkI[k]+' indirect':m.l?'lv '+m.l+' · '+GY_RANK[m.r]:'-'}</small></button>`}).join('');
 const own=Object.keys(st.col).length;
 return`<a href="#/train">‹ Train</a><h1>Gym</h1>`+gyWinCard()
 +`<div class=card style="padding:10px"><div style="display:flex;justify-content:space-between;font:500 13px var(--mono);color:var(--t2);margin-bottom:6px"><span>${L.n} · ${(g.loc||0)+1} of ${GY_LOC.length} · room ${GY_NS[g.loc||0]}×${GY_NS[g.loc||0]}</span><span style="display:flex;align-items:center;gap:4px">${ic('coin',14)} ${r0(st.coins)}</span></div><canvas id=gyr width=${GY_W} height=${GY_H} style="width:100%;image-rendering:pixelated;border-radius:8px;display:block"></canvas></div>`
 +gyShop(st,g)
 +secH('user','Your body',`<small style="margin:0">body level ${st.body}</small>`)
 +`<div class=card style="padding:10px">${seg([['s','Strength'],['w','This week']],vw,'gyvw')}<canvas id=gyb width=148 height=132 style="width:100%;display:block;cursor:pointer;margin-top:6px;image-rendering:pixelated"></canvas>
  <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:6px">${vw==='w'?['0 sets','1-4','5-9','10+ (indirect counts half)'].map((t,i)=>`<small style="margin:0;display:flex;align-items:center;gap:4px"><i style="width:10px;height:10px;border-radius:2px;background:${['#c0cbdc','#63c74d','#3e8948','#265c42'][i]}"></i>${t}</small>`).join(''):GY_RANK.map((r,i)=>`<small style="margin:0;display:flex;align-items:center;gap:4px"><i style="width:10px;height:10px;border-radius:2px;background:${GY_RC[i][i?1:0]}"></i>${r}</small>`).join('')}</div>
  <div style="background:var(--c2);border-radius:10px;padding:10px 12px;margin-top:10px">${sel?gyMusDetail(st,sel):`<small style="margin:0">Tap a muscle to see its level, best lift and what you need for the next level. One more rep at the same weight is usually 2 to 3 levels.</small>`}</div>
  <div style="margin-top:8px">${musRows}</div></div>`
 +fold('Records',exs.length+' template lifts',exs.length?exs.map(x=>{const md=gyMedal(x.prs);return`<div style="display:flex;align-items:center;gap:8px;padding:6px 0;border-bottom:1px solid var(--hl)"><span style="flex:1;min-width:0"><b style="font-weight:500;display:block">${esc(x.n)}</b><small style="margin:0">${x.r?(num(x.w)?num(x.w)+' kg × ':'')+x.r+' · '+x.d:'not logged yet'}${x.sd&&x.lv.l?' · lv '+x.lv.l+' '+GY_RANK[x.lv.r]:''}</small></span>${md[0]?`<small style="margin:0;color:${md[1]};font-weight:600;white-space:nowrap">${md[0]} · ${x.prs} PR${x.prs>1?'s':''}</small>`:''}</div>`}).join(''):'<small>No workouts yet.</small>')
 +fold('Trophies and items',`${vs.done} trophies (+${r0(st.troCo)} coins) · ${own}/${GY_COL.length} items`,`<small style="margin:0">Lifted in total</small><div style="font:500 20px var(--mono)">${r0(st.vol)} kg</div><div class=bar style="height:8px;margin:6px 0"><i style="width:${pct}%;background:#e0a106"></i></div><small style="margin:0">Next trophy: ${vs.next[1]} (${r0(vs.next[0])} kg)</small>
  <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(70px,1fr));gap:8px;margin:10px 0 14px">${Array.from({length:vs.done+2},(_,i)=>`<div style="text-align:center;${i>=vs.done?'opacity:.45':''}"><img src="${gyCupIcon(i,i<vs.done)}" width=33 height=39 style="image-rendering:pixelated"><small style="display:block;margin:2px 0 0;font-size:10px;line-height:1.2">${i<vs.done?gyTroName(i):'next: '+gyTroName(i)}<br>+${i<10?100*(i+1):1000} coins</small></div>`).join('')}</div><small style="margin:0">Trophies stand on the shelf in your gym and each pays coins once.</small><br><br>
  <small style="margin:0">Items you find after workouts</small><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(64px,1fr));gap:8px;margin-top:6px">${GY_COL.map((x,i)=>{const n=st.col[i]||0;return`<div style="text-align:center"><img src="${gyColIcon(i)}" width=48 height=48 style="image-rendering:pixelated;background:var(--c2);border-radius:8px;padding:3px;${gyColStyle(i,n>0)};${n?`box-shadow:inset 0 0 0 2px ${GY_RAR[x[1]][1]}`:''}"><small style="display:block;margin:2px 0 0;font-size:10px;line-height:1.2">${n?x[0]+(n>1?' ×'+n:''):'?'}</small></div>`}).join('')}</div>`)
 +fold('Exercises and muscles','pick what each exercise trains',`<small>Tap an exercise to pick its muscles. This changes it in all your templates.</small>`+gyExEditor(gyTplNames()),!!S.gme)
 +fold('How it works','coins, levels and standards',`<div style="font-size:14px;color:var(--t2);line-height:1.6"><b>Levels.</b> Each template lift gets a level from your best estimated 1-rep max, compared with Strength Level averages for men at your bodyweight (${st.bw} kg, from the Body page). A muscle's level is the average of the template lifts where it is a main muscle. Helpers don't change the level. Every rank (Beginner, Novice, Intermediate, Advanced, Elite) has 30 levels, each about 1 to 2% stronger. In This week, helper sets count as indirect sets (half for the colour).<br><b>Coins.</b> 10 per set, but only if you waited the full rest time before it. Skipping sets or exercises is fine, you just earn less. +30 per PR, +5 per level up (at most 100 per workout), 2 per minute of a timed workout you did not skip. Workouts from before the game gave 5 per set once.<br><b>Gym.</b> Buy machines in order. Moving to a new location needs enough machines. Walls and floors upgrade separately.</div>`)}
function gyPaint(){const g=gyG(),r=$('#gyr');if(r)gyRoom(r,g);const t=$('#gyt');if(t)gyRoom(t,g);const b=$('#gyb');if(b){const st=gyStats();if((S.gvw||'s')==='w'){gyBodyWeek(b,st,S.gsel||'')}else gyBodyDraw(b,st,S.gsel||'')}}
const gyWkCol=(st,m)=>{const n=st.wkD[m]+st.wkI[m]/2;return n>=10?[38,92,66]:n>=5?[62,137,72]:n>0?[99,199,77]:[192,203,220]};
function gyBodyWeek(cv,st,sel){gyBodyPaint(cv,GY_MUS.map(m=>gyWkCol(st,m)),sel)}
document.addEventListener('click',e=>{if(e.target&&e.target.id==='gyb'){const k=gyBodyHit(e.target,e);S.gsel=k&&k!==S.gsel?k:'';save();go()}});
function gyBuy(kind){const st=gyStats(),g=gyG();let p=null;
 if(kind==='m'){const m=GY_MACH[g.m||0];if(!m||st.coins<m.p||gyNeedN(m)>(GY_NS[g.loc||0]||7))return false;p=m.p;g.m=(g.m||0)+1}
 else if(kind==='w'){const w=GY_WALLS[(g.w||0)+1];if(!w||st.coins<w.p)return false;p=w.p;g.w=(g.w||0)+1}
 else if(kind==='f'){const f=GY_FLOORS[(g.f||0)+1];if(!f||st.coins<f.p)return false;p=f.p;g.f=(g.f||0)+1}
 else if(kind==='loc'){const i=(g.loc||0)+1,l=GY_LOC[i];if(!l||st.coins<l.p||(g.m||0)<gyLocNeed(i))return false;p=l.p;g.loc=i}
 g.sp=(g.sp||0)+p;GY_ST=null;chime([523,659,784,1047]);if(kind==='loc')setTimeout(()=>{try{confetti(true)}catch(e){}},150)}

/* ---------- Trek: steps walk real trails ---------- */
// [name, country, km, scene, landmark, souvenir, stages]. Scenes pick the scenery; landmarks appear near the finish.
const TK_TR=[
 ['Grand Canyon rim to rim','USA',38,'canyon','arch','Canyon pebble',['North Kaibab trailhead','Cottonwood Camp','Phantom Ranch','Havasupai Gardens','Bright Angel trailhead']],
 ['Inca Trail','Peru',43,'andes','ruins','Alpaca wool hat',['Km 82','Wayllabamba',"Dead Woman's Pass",'Runkurakay','Wiñay Wayna','Sun Gate','Machu Picchu']],
 ['Milford Track','New Zealand',53,'fjord','falls','Fern pendant',['Glade Wharf','Clinton Hut','Mintaro Hut','Mackinnon Pass','Dumpling Hut','Sutherland Falls','Sandfly Point']],
 ['Laugavegur','Iceland',55,'volcanic','hut','Lava stone',['Landmannalaugar','Hrafntinnusker','Álftavatn','Emstrur','Þórsmörk']],
 ['Overland Track','Tasmania',65,'alpine','hut','Wombat badge',['Cradle Mountain','Waterfall Valley','Lake Windermere','Pelion','Kia Ora','Windy Ridge','Lake St Clair']],
 ['Kumano Kodo','Japan',70,'forest','torii','Pilgrim stamp book',['Takijiri-oji','Takahara','Chikatsuyu','Hongu Taisha','Koguchi','Nachi Taisha']],
 ['Great Ocean Walk','Australia',104,'coast','stacks','Twelve Apostles shell',['Apollo Bay','Elliot Ridge','Blanket Bay','Cape Otway','Aire River','Johanna Beach',"Ryan's Den",'Twelve Apostles']],
 ['Everest Base Camp','Nepal',130,'himalaya','flags','Prayer flags',['Lukla','Phakding','Namche Bazaar','Tengboche','Dingboche','Lobuche','Gorak Shep','Everest Base Camp']],
 ["Hadrian's Wall Path",'England',135,'hills','wall','Roman coin',['Wallsend','Newcastle','Heddon-on-the-Wall','Chollerford','Housesteads','Once Brewed','Carlisle','Bowness-on-Solway']],
 ['West Highland Way','Scotland',154,'loch','castle','Tartan scarf',['Milngavie','Drymen','Rowardennan','Inversnaid','Tyndrum','Kingshouse','Kinlochleven','Fort William']],
 ['Tour du Mont Blanc','France, Italy, Switzerland',170,'alpine','hut','Alpine cowbell',['Les Houches','Les Contamines','Col de la Seigne','Courmayeur','Grand Col Ferret','Champex','Trient','Chamonix']],
 ['GR20','Corsica',180,'mediterranean','hut','Corsican knife',['Calenzana','Ortu di u Piobbu','Haut Asco','Vizzavona','Col de Bavella','Conca']],
 ['Annapurna Circuit','Nepal',210,'himalaya','flags','Singing bowl',['Besisahar','Chame','Manang','Thorong La','Muktinath','Jomsom','Tatopani']],
 ['Larapinta Trail','Australia',223,'outback','gum','Ghost gum leaf',['Alice Springs','Simpsons Gap','Standley Chasm','Ellery Creek','Ormiston Gorge','Mount Sonder']],
 ["Fishermen's Trail",'Portugal',226,'coast','lighthouse','Sardine tin',['São Torpes','Porto Covo','Vila Nova de Milfontes','Almograve','Zambujeira do Mar','Odeceixe','Aljezur','Sagres']],
 ['Camino Portugués','Portugal, Spain',260,'country','church','Scallop shell',['Porto','Barcelos','Ponte de Lima','Valença','Tui','Pontevedra','Caldas de Reis','Santiago de Compostela']],
 ['John Muir Trail','USA',340,'sierra','granite','Granite pebble',['Yosemite Valley','Tuolumne Meadows',"Red's Meadow",'Muir Trail Ranch','Muir Pass','Forester Pass','Mount Whitney']],
 ['Kungsleden','Sweden',440,'tundra','hut','Reindeer bell',['Abisko','Alesjaure','Tjäktja Pass','Sälka','Kebnekaise','Saltoluokta','Kvikkjokk','Ammarnäs','Hemavan']],
 ['Pieterpad','Netherlands',492,'polder','windmill','Pieterpad pin',['Pieterburen','Groningen','Rolde','Coevorden','Hardenberg','Ommen','Holten','Vorden','Millingen','Nijmegen','Venlo','Sint-Pietersberg']],
 ['Lycian Way','Turkey',540,'mediterranean','ruins','Evil eye charm',['Ovacık','Ölüdeniz','Kabak','Patara','Kalkan','Kaş','Üçağız','Demre','Olympos','Geyikbayırı']],
 ['Australian Alps Walking Track','Australia',655,'alpine','gum','Snow gum carving',['Walhalla','Mount Baw Baw','Mount Hotham','Falls Creek','Mount Kosciuszko','Tharwa']],
 ['Camino Francés','France, Spain',790,'country','church',"Pilgrim's staff",['Saint-Jean-Pied-de-Port','Pamplona','Logroño','Burgos','Castrojeriz','León','Astorga','Sarria','Santiago de Compostela']],
 ['Camino del Norte','Spain',820,'coast','church','Basque beret',['Irun','San Sebastián','Bilbao','Santander','Gijón','Ribadeo','Arzúa','Santiago de Compostela']],
 ['Bibbulmun Track','Australia',1000,'forest','gum','Waugal badge',['Kalamunda','Dwellingup','Collie','Balingup','Pemberton','Walpole','Denmark','Albany']],
 ['Great Himalaya Trail','Nepal',1700,'himalaya','flags','Yak bell',['Kanchenjunga','Makalu','Everest region','Langtang','Manaslu','Dolpo','Humla']],
 ['Via Alpina red trail','Alps',2650,'alpine','hut','Edelweiss',['Trieste','Julian Alps','Grossglockner','Zugspitze','Liechtenstein','Eiger','Matterhorn','Mont Blanc','Monaco']],
 ['Te Araroa','New Zealand',3000,'fjord','hut','Pounamu stone',['Cape Reinga','Auckland','Tongariro','Wellington','Nelson',"Arthur's Pass",'Queenstown','Bluff']],
 ['Appalachian Trail','USA',3500,'forest','hut','Katahdin patch',['Springer Mountain','Great Smoky Mountains','Shenandoah',"Harpers Ferry",'Delaware Water Gap','Green Mountains','White Mountains','Mount Katahdin']],
 ['Pacific Crest Trail','USA',4270,'sierra','granite','Trail-name patch',['Campo','Mount San Jacinto','Kennedy Meadows','Yosemite','Lake Tahoe','Crater Lake','Mount Rainier','Manning Park']],
 ['Continental Divide Trail','USA',5000,'canyon','arch','Triple Crown buckle',['Crazy Cook','Gila Wilderness','San Juan Mountains','Great Divide Basin','Yellowstone','Glacier National Park','Waterton Lake']]];
// After every trail: the World Walk, an endless loop of real city-to-city legs.
const TK_WORLD=[['Melbourne','coast',0],['Sydney','coast',880],['Brisbane','coast',920],['Darwin','outback',3400],['Bali','mediterranean',2700],['Singapore','forest',1700],['Bangkok','forest',1450],['Kathmandu','himalaya',3100],['Delhi','country',820],['Istanbul','mediterranean',4500],['Athens','mediterranean',1100],['Rome','country',1050],['Amsterdam','polder',1650],['London','hills',360],['Reykjavik','volcanic',1900],['New York','hills',4200],['Mexico City','canyon',3350],['Lima','andes',4200],['Cape Town','coast',9500],['Melbourne','coast',10300]];
const TK_SCENE={
 canyon:{sky:['#f2a96b','#f5bb85','#f6cc9f','#f4dcbc'],far:'#c96f45',far2:'#d98a5a',mid:'#b4552f',near:'#d9a46a',path:'#c9935a',snow:null},
 andes:{sky:['#9cc7e6','#b2d4ec','#c8e0f1','#dcecf6'],far:'#9aa6c4',mid:'#4f8a5b',near:'#5d9b4f',path:'#b08a5a',snow:1},
 fjord:{sky:['#8fb3cf','#a6c3da','#bed3e4','#d4e2ec'],far:'#5f7f73',mid:'#3f6b52',near:'#4f8a5b',path:'#9c7a52',snow:1,water:'#3d7aa8'},
 volcanic:{sky:['#a9b8c8','#bcc8d4','#cfd8e0','#e0e6eb'],far:'#5a5a62',mid:'#7a6a8a',near:'#6f8a5a',path:'#4a4a50',snow:1},
 alpine:{sky:['#5aa9e6','#73b6ec','#8ec4f0','#a8d2f4'],far:'#8a9bb8',mid:'#5f8f5a',near:'#6aa35a',path:'#b59a72',snow:1},
 forest:{sky:['#a8cfe8','#bcdaee','#d0e5f3','#e2eff7'],far:'#6f9a7a',mid:'#3f7a4c',near:'#4f8a4f',path:'#8a6a48',trees:1},
 coast:{sky:['#6ab8ea','#84c4ee','#9ed0f1','#b8dcf5'],far:'#c9a46b',mid:'#d4b07a',near:'#7fae5a',path:'#d9c39a',sea:'#2c8fc9'},
 himalaya:{sky:['#3f86d6','#5a98dd','#77ace5','#94c0ec'],far:'#b8c4dc',mid:'#7d8aa3',near:'#8a8a6a',path:'#a89a7a',snow:2},
 hills:{sky:['#a3bcd4','#b6cade','#c9d8e7','#dce5ef'],far:'#7f9a72',mid:'#6a8f5a',near:'#7aa865',path:'#b0a07a'},
 loch:{sky:['#8fa7bf','#a3b8cc','#b8c9d8','#ced9e3'],far:'#7d8aa3',mid:'#5b6a5e',near:'#6d4f7a',path:'#9a8a6a',water:'#6f8fae',heather:1},
 mediterranean:{sky:['#4fa8e8','#6bb6ec','#88c4f0','#a6d2f4'],far:'#a8a28a',mid:'#8a9a5a',near:'#b0a26a',path:'#d9c39a',sea:'#1f7fbf'},
 outback:{sky:['#5ab0ea','#78bdee','#96cbf1','#b4d9f5'],far:'#c0603a',mid:'#d4783f',near:'#d99a5a',path:'#e0b07a'},
 country:{sky:['#7aa6d6','#9fbde0','#c4d4e6','#f2d6a8'],far:'#c6a46b',mid:'#b8a060',near:'#e8b84a',path:'#c9a272'},
 sierra:{sky:['#5aa9e6','#73b6ec','#8ec4f0','#a8d2f4'],far:'#b8b8c0',mid:'#8a8f98',near:'#6a8f5a',path:'#c0b090',snow:1,trees:1},
 tundra:{sky:['#9ab4cc','#afc4d8','#c4d4e3','#d9e3ee'],far:'#8a96a8',mid:'#9a8a6a',near:'#a89a6a',path:'#8a7a5a',snow:1},
 polder:{sky:['#8fb8e0','#a6c6e6','#bdd5ed','#d4e3f3'],far:'#7fa86a',mid:'#6f9a5a',near:'#7fb06a',path:'#b0a07a',water:'#5f93c4',mill:1}};
const tkStride=()=>{const s=+((S.trk||{}).st)||0.75;return s>.3&&s<1.3?s:0.75};
function tkState(){if(!S.trk||typeof S.trk!=='object')S.trk={d0:D(),st:0.75,seen:0};return S.trk}
// Water and food fuel the hiker.
// Water: by now you want about 80% of your daily target for the part of the day that has passed (07:00 to 21:00), rounded down to 0.1 L.
// Food: the calorie targets of the main meals that have ended (from your calendar, else your meal times plus 45 min, else 09:00, 14:00, 20:00), 90% of that.
const TK_MEAL=[/breakfast|ontbijt/i,/lunch/i,/dinner|diner|avondeten/i],TK_MDEF=[9,14,20];
function tkMealEnd(ds,i){const d0=new Date(ds+'T00:00').getTime(),ev=((S.gcal||{}).evs||[]).find(e=>e.s>=d0&&e.s<d0+864e5&&TK_MEAL[i].test(e.t||''));if(ev)return ev.e;
 const dm=(typeof diet==='function'?diet():[]).find(m=>TK_MEAL[i].test(m.n||'')&&/^\d\d?:\d\d$/.test(m.t||''));if(dm){const[h,mi]=dm.t.split(':').map(Number);return d0+(h*60+mi+45)*6e4}return d0+TK_MDEF[i]*36e5}
function tkNeed(ds){const isT=ds===D(),n=new Date(),now=Date.now(),f=isT?Math.max(0,Math.min(1,(n.getHours()+n.getMinutes()/60-7)/14)):1,wt=+S.cfg.waterT||2500,kt=+S.cfg.kcalT||0,wh=S.water[ds]||0,kh=kt?dk(ds).k:0;
 const wNeed=Math.floor(wt*f*.8/100)*100;let fNeed=0,past=[];if(kt){if(!isT){fNeed=kt*.9}else{const mp=mealPlan(ds);[0,1,2].forEach(i=>{if(tkMealEnd(ds,i)<=now){past.push(MEALS[i]);fNeed+=mp[i].k.tg}});fNeed*=.9}fNeed=Math.floor(fNeed/50)*50}
 const wOk=wh>=wNeed,fOk=!kt||kh>=fNeed;return{f,wh,kh,wNeed,fNeed,past,wOk,fOk,m:wOk&&fOk?1:(wOk||fOk)?.65:.3}}
// New steps count at the pace he has when they come in. Steps from before he got thirsty or hungry keep their full value.
// Per day we keep the last step total seen and the km so far. Days from before this existed count at full pace.
// Since 3 Dec 2026 the trek runs on Active Zone Minutes: 1 AZM = 100 m (a brisk minute at about 6 km/h); a hard minute earns 2 AZM, so 200 m.
const TK_AZM=0.1;
function tkTick(ds){ds=ds||D();if(!S.trk)return;const t=S.trk;t.day=t.day||{};const st=azmOf(ds),r=t.day[ds];if(!r){t.day[ds]={s:st,km:st*TK_AZM,u:'a'};return}
 if(r.u!=='a'){r.u='a';r.s=st;return}
 if(st>r.s){r.km+=(st-r.s)*TK_AZM*tkNeed(ds).m;r.s=st}else if(st<r.s){r.km=r.s?r.km*st/r.s:0;r.s=st}}
// Stand bonus: a day with the Stand target reached walks 10% further. Full day = full AZM plus Stand reached.
const tkStand=ds=>{const x=(S.hk&&S.hk[ds])||{};return x.sh!=null&&+x.sh>=(+S.cfg.ringS||12)},tkFull=ds=>tkStand(ds)&&azmOf(ds)>=azmT();
const tkKm=ds=>{const r=S.trk&&S.trk.day&&S.trk.day[ds],b=r&&r.u!=='a'?1:tkStand(ds)?1.1:1;return(r?r.km:azmOf(ds)*TK_AZM)*b};
function tkFullDays(){const t=S.trk;if(!t)return 0;let n=0;for(let d=t.d0;d<=D();d=addD(d,1))if(tkFull(d))n++;return n}
function tkNeedRow(){const n=tkNeed(D()),pill=(i,l,v,need,u,ok)=>`<div style="flex:1;min-width:0;background:${ok?'var(--c2)':'#fdecec'};border-radius:10px;padding:6px 9px"><small style="margin:0;display:flex;align-items:center;gap:5px;color:${ok?'var(--t2)':'#a22633'}">${ic(i,13)} ${l} ${ok?'· on track':'· '+(i==='drop'?'thirsty':'hungry')}</small><b style="font:500 13px var(--mono);display:block;margin-top:2px">${v} / ${need} ${u}</b></div>`;
 const pace=n.m===1?'Full speed':n.m>.5?'Walking slower ('+(n.wOk?'hungry':'thirsty')+')':'Walking very slowly (thirsty and hungry)',ml=n.past.length?'Meals past: '+n.past.join(', ').toLowerCase():'No meal past yet';
 return`<div style="display:flex;gap:6px;margin-top:8px">${pill('drop','Water',(n.wh/1000).toFixed(1),(n.wNeed/1000).toFixed(1),'L',n.wOk)}${pill('utensils','Food',r0(n.kh),r0(n.fNeed),'kcal',n.fOk)}</div><small style="display:block;margin:4px 0 0">${pace} · new minutes count ${Math.round(n.m*100)}%. ${ml}.</small>`}
// Where you are: total km since you started, then trail by trail, then World Walk laps.
function tkPos(){const t=tkState(),today=D();tkTick(today);let km=0;for(let d=t.d0;d<=today;d=addD(d,1))km+=tkKm(d);
 let rem=km,i=0;while(i<TK_TR.length&&rem>=TK_TR[i][2]){rem-=TK_TR[i][2];i++}
 if(i<TK_TR.length){const tr=TK_TR[i],n=tr[6].length,seg=tr[2]/(n-1),reached=Math.min(n-1,Math.floor(rem/seg+1e-9));return{km,i,tr,rem,len:tr[2],n,reached,next:reached<n-1?tr[6][reached+1]:null,toNext:reached<n-1?(reached+1)*seg-rem:0,world:false}}
 const W=TK_WORLD,loopKm=W.reduce((a,x)=>a+x[2],0);let wr=rem,lap=Math.floor(wr/loopKm)+1;wr%=loopKm;let j=1;while(j<W.length&&wr>=W[j][2]){wr-=W[j][2];j++}
 return{km,i,world:true,lap,leg:j,from:W[j-1][0],to:W[j][0],rem:wr,len:W[j][2],scene:W[j][1],toNext:W[j][2]-wr}}
function tkPostcards(p){const o=[];TK_TR.forEach((tr,i)=>{if(i<p.i)tr[6].forEach((s,k)=>o.push([i,k]));else if(i===p.i&&!p.world)for(let k=0;k<=p.reached;k++)o.push([i,k])});return o}
function tkLevel(km){let l=1,need=5;while(km>=need){l++;need+=5*l}return{l,need,prev:need-5*l}}
// Streak in weeks: weeks with at least the weekly minimum. The current week counts once it reaches the minimum.
function tkStreak(){const tg=azmWMin(),wt=w=>azmWk(addD(w,6));let n=0,w=weekStart(D());if(azmWk(D())<tg)w=addD(w,-7);while(wt(w)>=tg&&n<520){n++;w=addD(w,-7)}return n}
const TK_MS=[[42.2,'a marathon'],[100,'100 km'],[300,'the length of the Netherlands'],[430,'Amsterdam to Paris'],[1000,'1,000 km'],[1650,'Amsterdam to Rome'],[3940,'across Australia'],[12742,'the width of the Earth'],[16500,'Amsterdam to Melbourne'],[40075,'around the Earth'],[384400,'to the Moon']];

// Scene: a 2D side view of the trail, with the hiker walking in the middle.
const tkSh=(hex,f)=>{if(hex[0]!=='#')return hex;const n=parseInt(hex.slice(1),16),m=v=>Math.max(0,Math.min(255,Math.round(f>0?v+(255-v)*f:v*(1+f))));return`rgb(${m(n>>16)},${m(n>>8&255)},${m(n&255)})`};
function pxMtn(c,W,H,pk,col,snowY){const L=tkSh(col,.12),Dk=tkSh(col,-.16);for(let x=0;x<W;x++){let y=H,j=0;pk.forEach((p,i)=>{const v=Math.round(p[1]+Math.abs(x-p[0])*p[2]);if(v<y){y=v;j=i}});const left=x<pk[j][0];pxF(c,x,y,1,H-y,left?L:Dk);pxF(c,x,y,1,1,left?tkSh(col,.3):Dk);if(snowY!=null&&y<snowY){const d=Math.min(7,snowY-y);pxF(c,x,y,1,d,left?'#f6f9fc':'#d6e0ec')}}}
function tkCloud(c,x,y,w,col){pxF(c,x,y,w,4,col);pxF(c,x+3,y-3,w-8,3,col);pxF(c,x+7,y-5,Math.max(4,w-16),2,col);pxF(c,x+2,y+4,w-4,1,'rgba(160,185,210,.35)')}
function tkScene(c,W,H,key,seed,opt){const sc=TK_SCENE[key]||TK_SCENE.hills,R=pxRand(seed),ph=opt.ph||0;
 const hr=new Date().getHours(),night=opt.live&&(hr<6||hr>=21),dusk=opt.live&&(hr>=19&&hr<21);
 const sky=night?['#0b1630','#0f1d3d','#14264a','#1b335b','#22406a','#2a4c78']:dusk?['#2f2d6a','#5b3f86','#a4507e','#e0706a','#f39a62','#f8bd72']:(()=>{const s0=sc.sky;return[s0[0],s0[0],s0[1],s0[2],s0[3],tkSh(s0[3],.25)]})();
 pxSky(c,W,sky,Math.ceil(H*.62/6));
 if(night){for(let i=0;i<50;i++)pxF(c,Math.floor(R()*W),Math.floor(R()*H*.5),1,1,R()>.8?'#ffe9b0':'#fff');pxDisc(c,Math.floor(W*.8),12,4,'#f4f1d8');pxDisc(c,Math.floor(W*.8)+2,11,3,sky[1])}
 else{const sx=Math.floor(W*(.12+R()*.76)),sy=9+Math.floor(R()*10);pxDisc(c,sx,sy,7,'rgba(255,243,196,.35)');pxDisc(c,sx,sy,5,dusk?'#ffd08a':'#fff3c4')}
 if(!night)for(let i=0;i<4;i++){const w=16+Math.floor(R()*18),x=Math.floor(((R()*W*1.6-ph*.08)%(W+50)+W+50)%(W+50))-30,y=8+Math.floor(R()*22);tkCloud(c,x,y,w,dusk?'rgba(255,214,190,.9)':'rgba(255,255,255,.92)')}
 const dk=night?-.55:0,sh=col=>dk?tkSh(col,dk):col;
 const pk=(n,base,amp,off,sl)=>{const sp=W+W/n*2;return Array.from({length:n+2},(_,i)=>[Math.round((((i-.5)*W/n+off)%sp+sp)%sp)-W/n,Math.round(base-R()*amp),sl*(.7+R()*.6)])};
 const o1=-(ph*.12),o2=-(ph*.3),o3=-(ph*.6),gy=Math.floor(H*.7),py=Math.floor(H*.82);
 if(key==='canyon'||key==='outback'){pxMtn(c,W,H,pk(3,H*.4,6,o1,.25),sh(sc.far));for(let i=0;i<5;i++){const x=Math.floor(((R()*W+o2)%(W+40)+W+40)%(W+40))-20,w=18+Math.floor(R()*28),y=Math.floor(H*.36+R()*12);pxF(c,x,y,w,H,sh(sc.far2||sc.mid));pxF(c,x,y,w,2,sh(tkSh(sc.near,.1)));for(let yy=y+5;yy<gy;yy+=5)pxF(c,x,yy,w,1,sh(tkSh(sc.far2||sc.mid,-.12)));pxF(c,x+w-3,y,3,H,sh(tkSh(sc.far2||sc.mid,-.2)))}}
 else{pxMtn(c,W,H,pk(4,H*.26,H*.1,o1,.9),sh(sc.far),sc.snow?Math.floor(H*.33):null);if(sc.snow===2)pxMtn(c,W,H,pk(3,H*.16,H*.06,o1*.8,1.1),sh('#c9d4e6'),Math.floor(H*.3))}
 for(let y=Math.floor(H*.44);y<Math.floor(H*.56);y++)for(let x=(y%2);x<W;x+=2)pxF(c,x,y,1,1,night?'rgba(20,30,60,.12)':'rgba(255,255,255,.16)');
 if(key!=='canyon'&&key!=='outback'&&key!=='polder'&&key!=='country')pxMtn(c,W,H,pk(5,H*.46,H*.08,o2,.65),sh(sc.mid),sc.snow&&key!=='alpine'?Math.floor(H*.42):null);
 pxWave(c,W,H,Math.floor(H*.6),3,26,-o2*1.4,sh(tkSh(sc.mid,.05)),sh(tkSh(sc.mid,.22)));
 if(sc.trees)for(let i=0;i<14;i++){const x=Math.floor(((i*W/14+o2*1.3)%(W+20)+W+20)%(W+20))-10;gyPine(c,x,Math.floor(H*.64)+(i%3)*2,sh('#2f6b45'),sh('#24563a'))}
 if(sc.sea||sc.water){const w0=Math.floor(H*.6);pxF(c,0,w0,W,gy-w0+2,sh(sc.sea||sc.water));pxF(c,0,w0,W,1,sh(tkSh(sc.sea||sc.water,.35)));for(let y=w0+2;y<gy;y+=2)for(let x=((y*5)%11);x<W;x+=13)pxF(c,Math.floor((x-ph*.4)%W+W)%W,y,4,1,'rgba(255,255,255,.3)')}
 if(sc.mill)for(let i=0;i<2;i++){const x=Math.floor(((W*(.2+i*.5)+o2)%W+W)%W);pxF(c,x,gy-16,5,16,sh('#6b4a3a'));pxPoly(c,[[x-1,gy-16],[x+2.5,gy-20],[x+6,gy-16]],sh('#4a3428'));const cx=x+2,cy=gy-17,an0=(ph/20)%6.28;for(let k=0;k<4;k++){const an=an0+k*1.57;for(let r2=2;r2<9;r2++)pxF(c,Math.round(cx+Math.cos(an)*r2),Math.round(cy+Math.sin(an)*r2),1,1,sh('#f2efe8'))}}
 const G=sh(sc.near);pxF(c,0,gy,W,H-gy,G);pxF(c,0,gy,W,1,sh(tkSh(sc.near,.25)));
 for(let y=gy+1;y<H;y++)for(let x=0;x<W;x++){const h=(x*73+y*151+Math.floor(-o3)*73)%97;if(h<5)pxF(c,x,y,1,1,sh(tkSh(sc.near,.14)));else if(h>91)pxF(c,x,y,1,1,sh(tkSh(sc.near,-.12)))}
 if(sc.heather)for(let y=gy;y<H;y++)for(let x=0;x<W;x++)if((x*7+y*3+Math.floor(-o3))%13===0)pxF(c,x,y,1,1,'#b07cc0');
 for(let i=0;i<6;i++){const x=Math.floor(((i*W/6+o3+R()*30)%(W+20)+W+20)%(W+20))-10,y=gy+2+Math.floor(R()*(py-gy-6));if(i%2){pxF(c,x,y,4,2,sh('#8a8f98'));pxF(c,x,y,3,1,sh('#b4b9c2'))}else{pxF(c,x,y,6,2,sh(tkSh(sc.near,-.25)));pxF(c,x+1,y-1,4,1,sh(tkSh(sc.near,-.15)))}}
 for(let x=0;x<W;x++){const y=Math.round(py+Math.sin((x-o3)/18)*2);pxF(c,x,y-1,1,1,sh(tkSh(sc.path,-.25)));pxF(c,x,y,1,6,sh(sc.path));pxF(c,x,y,1,1,sh(tkSh(sc.path,.2)));pxF(c,x,y+6,1,1,sh(tkSh(sc.path,-.25)));if(((x-Math.floor(o3))%11+11)%11===0)pxF(c,x,y+3,2,1,sh(tkSh(sc.path,-.2)))}
 pxF(c,0,H-4,W,4,sh(tkSh(sc.near,-.2)));for(let x=0;x<W;x+=2)pxF(c,x,H-5-((x*7)%3),1,2,sh(tkSh(sc.near,-.1)));
 for(let i=0;i<9;i++){const x=Math.floor(((i*29-o3)%W+W)%W),y=gy+3+((i*13)%Math.max(1,py-gy-6));pxF(c,x,y,1,2,sh('#3f7a3a'));pxF(c,x-1,y-1,3,1,['#f2613f','#ffd166','#e86fa8','#ffffff'][i%4])}
 if(opt.lm)tkLandmark(c,opt.lm,Math.floor(W*.76),gy,sh);
 if(opt.flags)opt.flags.forEach(([fx,col])=>{const y=Math.round(py+Math.sin((fx-o3)/18)*2);pxF(c,fx,y-12,1,12,'#5a4632');pxF(c,fx+1,y-12,6,4,col);pxF(c,fx+1,y-12,6,1,'rgba(255,255,255,.35)')});
 if(opt.hiker){tkHiker(c,Math.floor(W*.42),Math.round(py+Math.sin((Math.floor(W*.42)-o3)/18)*2),opt.frame||0,opt.need||'')}pxQuant(c,W,H);if(0){const hx=0,hy=0,f=0;
  const Aa=['....hhh.....','...hhhhh....','....sss.BB..','....ses.BB..','...TTTTBBB..','..sTTTTBBB..','..sTTTT.....','....PPPP....',f?'....PP.PP...':'....PPPP....',f?'...PP...PP..':'....PP.PP...',f?'...kk...kk..':'....kk.kk...'];
  pxF(c,hx+2,hy+11,8,1,'rgba(0,0,0,.2)');pxSprite(c,hx,hy,Aa,{h:'#7a2e1f',s:'#e8b48a',e:'#2b1d14',B:'#3a5a8c',T:'#e9c46a',P:'#2f3e46',k:'#1d1d1d'});pxF(c,hx+2,hy+4,1,7,'#7a5a3a')}}
// The hiker walks to the right: backpack behind, face and walking stick in front. Four frames: step, pass, step, pass.
function tkHiker(c,x,gy,f,need){f=f%4;const bob=f%2?-1:0,y=gy-14+bob;
 if(need){const bx=x+6,by=y-12,w=need==='wf'?15:8;pxF(c,bx,by,w,8,PC.white);pxF(c,bx+1,by-1,w-2,1,PC.white);pxF(c,bx+1,by+8,w-2,1,PC.white);pxF(c,bx+1,by+9,2,1,PC.white);pxF(c,bx,by+10,1,1,PC.white);let ix=bx+2;if(need.includes('w')){pxF(c,ix+1,by+1,2,1,PC.sky);pxF(c,ix,by+2,4,3,PC.sky);pxF(c,ix+1,by+5,2,1,PC.deep);ix+=7}if(need.includes('f')){pxF(c,ix,by+2,4,4,PC.tan);pxF(c,ix,by+2,4,1,PC.brown);pxF(c,ix+1,by+3,1,1,PC.choc)}}
 const top=['...hhhh.....','..hhhhhhh...','...ssss.....','...ssess....','...sssss....'];pxSprite(c,x,y,top,{h:PC.crimson,s:PC.skin,e:PC.ink});
 pxF(c,x,y+5,3,6,PC.deep);pxF(c,x,y+5,3,1,PC.sky);pxF(c,x+1,y+11,2,1,PC.navy);pxF(c,x+3,y+5,5,5,PC.gold);pxF(c,x+3,y+5,5,1,PC.sun);pxF(c,x+3,y+10,5,1,PC.choc);
 const arm=[[8,6],[7,7],[8,6],[6,7]][f];pxF(c,x+7,y+6,1,3,PC.skin);pxF(c,x+arm[0],y+arm[1]+2,1,1,PC.skin);pxF(c,x+arm[0]+1,y+1+arm[1]-2,1,10,PC.brown);
 const L=[[[2,0],[6,0]],[[3,0],[4,-1]],[[6,0],[2,0]],[[4,-1],[3,0]]][f];L.forEach(([lx,lift],k)=>{const col=k?PC.slate:PC.navy;pxF(c,x+3+(lx-3)*0+ (lx>4?1:0),y+11,2,1,col);for(let j=0;j<3;j++)pxF(c,x+Math.round(4+(lx-4)*(j+1)/3),y+11+j,2,1,col);pxF(c,x+lx,y+14+lift-bob,3,1,PC.ink)})}
function tkLandmark(c,lm,x,gy,sh){const F=(a,b,w,h,col)=>pxF(c,a,b,w,h,sh(col));
 if(lm==='ruins'){for(let i=0;i<5;i++){F(x+i*6,gy-8-(i%2)*3,5,8+(i%2)*3,'#a59b8b');F(x+i*6,gy-8-(i%2)*3,5,1,'#c9bfae');F(x+i*6,gy-10-(i%2)*3,5,2,'#8a5a3a')}}
 else if(lm==='stacks'){[[0,14,6],[9,10,5],[17,16,7]].forEach(([dx,h,w])=>{F(x+dx,gy-h,w,h,'#c98d55');F(x+dx,gy-h,w,1,'#e7b07a');F(x+dx,gy-h,1,h,'#e0a46c')})}
 else if(lm==='torii'){F(x,gy-16,22,2,'#c0392b');F(x+2,gy-13,18,2,'#c0392b');F(x+3,gy-14,2,14,'#c0392b');F(x+17,gy-14,2,14,'#c0392b')}
 else if(lm==='church'){F(x,gy-14,16,14,'#d9c39a');F(x+5,gy-24,6,10,'#d9c39a');F(x+4,gy-26,8,2,'#b5482f');F(x-1,gy-15,18,2,'#b5482f');F(x+6,gy-6,4,6,'#5a4632');F(x+7,gy-20,2,3,'#3b2f22')}
 else if(lm==='wall'){for(let i=0;i<40;i+=4){F(x-20+i,gy-6,4,6,'#9a9184');F(x-20+i,gy-6,3,1,'#b8afa1')}}
 else if(lm==='windmill'){F(x,gy-18,6,18,'#6b4a3a');for(let s=0;s<10;s++){F(x+3+s,gy-19-s,1,1,'#f2efe8');F(x+3-s,gy-19+s,1,1,'#f2efe8');F(x+3+s,gy-19+s,1,1,'#f2efe8');F(x+3-s,gy-19-s,1,1,'#f2efe8')}}
 else if(lm==='lighthouse'){F(x,gy-22,6,22,'#f2efe8');for(let y=gy-20;y<gy;y+=6)F(x,y,6,3,'#c0392b');F(x-1,gy-25,8,3,'#2b2d34');F(x+1,gy-24,4,1,'#ffd166')}
 else if(lm==='castle'){F(x,gy-14,20,14,'#8a8f98');for(let i=0;i<5;i++)F(x+i*4,gy-16,2,2,'#8a8f98');F(x+7,gy-6,5,6,'#3b3f4a')}
 else if(lm==='flags'){for(let i=0;i<14;i++)F(x-10+i*3,gy-14+Math.round(Math.sin(i/2)*2),2,3,['#3b82f6','#ffffff','#ef4444','#22c55e','#facc15'][i%5]);F(x-11,gy-16,1,16,'#5a4632');F(x+32,gy-16,1,16,'#5a4632')}
 else if(lm==='hut'){F(x,gy-8,14,8,'#8a5a3a');pxPoly(c,[[x-2,gy-8],[x+7,gy-14],[x+16,gy-8]],sh('#b5482f'));F(x+5,gy-5,3,5,'#3b2f22')}
 else if(lm==='arch'){F(x,gy-16,4,16,'#b4552f');F(x+14,gy-16,4,16,'#b4552f');F(x,gy-18,18,4,'#c96f45')}
 else if(lm==='falls'){F(x,gy-30,12,30,'#5f7f73');F(x+4,gy-30,4,30,'#e6f2fb');for(let y=gy-30;y<gy;y+=3)F(x+5,y,1,1,'#ffffff')}
 else if(lm==='gum'){F(x+4,gy-18,2,18,'#f2efe8');[[0,-20],[6,-22],[-4,-16],[9,-16]].forEach(([dx,dy])=>pxDisc(c,x+4+dx,gy+dy,4,sh('#6f9a5a')))}
 else if(lm==='granite'){pxPoly(c,[[x,gy],[x+6,gy-24],[x+18,gy-26],[x+26,gy]],sh('#c9c9cf'));F(x+6,gy-24,12,2,'#e4e4e9')}}
// Postcard: a framed scene with a stamp. Same stage always gives the same card.
function tkCard(cv,i,k){const tr=TK_TR[i],c=cv.getContext('2d'),W=cv.width,H=cv.height,last=k===tr[6].length-1;tkScene(c,W,H,tr[3],pxHash(tr[0]+k),{ph:k*37,lm:last||k%3===2?tr[4]:null});
 pxF(c,0,0,W,3,PC.white);pxF(c,0,H-3,W,3,PC.white);pxF(c,0,0,3,H,PC.white);pxF(c,W-3,0,3,H,PC.white);pxF(c,3,3,W-6,1,'rgba(0,0,0,.12)');
 const sx=W-20,sy=6,hue=pxHash(tr[0])%360;pxF(c,sx,sy,14,16,PC.white);for(let a=0;a<14;a+=2){pxF(c,sx+a,sy-1,1,1,PC.white);pxF(c,sx+a,sy+16,1,1,PC.white)}for(let b=0;b<16;b+=2){pxF(c,sx-1,sy+b,1,1,PC.white);pxF(c,sx+14,sy+b,1,1,PC.white)}
 c.fillStyle=[PC.red,PC.deep,PC.green,PC.wine,PC.rust,PC.sky][hue%6];c.fillRect(sx+2,sy+2,10,12);pxF(c,sx+4,sy+5,6,1,'#fff');pxF(c,sx+4,sy+8,4,1,'#fff');pxF(c,sx+4,sy+11,5,1,'#fff')}

let TK_PH=0,TK_FR=0,TK_TK=0;
function tkPaint(){const cv=$('#tkc');if(!cv)return;const p=tkPos(),c=cv.getContext('2d');const nd=tkNeed(D());TK_PH+=1.6*nd.m;TK_TK=(TK_TK||0)+1;if(TK_TK%Math.round(1/nd.m)===0)TK_FR=(TK_FR+1)%4;const need=(!nd.wOk?'w':'')+(!nd.fOk?'f':'');
 const key=p.world?p.scene:p.tr[3],seed=p.world?pxHash('w'+p.leg):pxHash(p.tr[0]);
 const flags=p.world?[]:[[Math.floor(cv.width*.42)+Math.round(Math.min(1,p.toNext/Math.max(.1,p.len/(p.n-1)))*90)+14,'#f2613f']];
 const lm=!p.world&&(p.len-p.rem<p.len*.12)?p.tr[4]:null;tkScene(c,cv.width,cv.height,key,seed,{ph:TK_PH+p.km*40,hiker:1,frame:TK_FR,flags,lm,live:1,need});
 document.querySelectorAll('canvas[data-pc]').forEach(el=>{if(el.dataset.done)return;const[i,k]=el.dataset.pc.split(',').map(Number);tkCard(el,i,k);el.dataset.done=1})}
setInterval(()=>{if(document.getElementById('tkc')&&!document.hidden)tkPaint()},380);
function tkProgress(p){const W=220,cv=document.createElement('canvas');return''}
function vTrek(){const t=tkState(),p=tkPos(),lv=tkLevel(p.km),stk=tkStreak(),pcs=tkPostcards(p),today=tkKm(D()),st=azmOf(D());setTimeout(tkPaint,0);
 const newPc=pcs.length-(t.seen||0);if(newPc>0&&t.seen!=null){setTimeout(()=>{try{confetti()}catch(e){}chime&&chime([523,659,784])},250)}t.seen=pcs.length;
 const ms=TK_MS.find(m=>m[0]>p.km)||[Math.ceil(p.km/384400+1)*384400,'to the Moon and back'];
 const head=p.world?`World Walk · lap ${p.lap}`:`Trail ${p.i+1} of ${TK_TR.length} · ${p.tr[1]}`;
 const title=p.world?`${p.from} → ${p.to}`:p.tr[0];
 const bar=p.world?`<div class=bar style="height:10px"><i style="width:${Math.round(p.rem/p.len*100)}%;background:#7cc644"></i></div>`:`<div style="position:relative;height:16px;margin:4px 0"><div style="position:absolute;left:0;right:0;top:6px;height:4px;border-radius:2px;background:var(--c2)"></div><div style="position:absolute;left:0;top:6px;height:4px;border-radius:2px;background:#7cc644;width:${Math.round(p.rem/p.len*100)}%"></div>${p.tr[6].map((s,k)=>`<i style="position:absolute;top:3px;left:calc(${Math.round(k/(p.n-1)*100)}% - 5px);width:10px;height:10px;border-radius:2px;background:${k<=p.reached?'#2f7a40':'#c9c3b8'};border:2px solid var(--c)"></i>`).join('')}</div><div style="display:flex;justify-content:space-between"><small style="margin:0">${esc(p.tr[6][0])}</small><small style="margin:0">${esc(p.tr[6][p.n-1])}</small></div>`;
 const daysLeft=today>0?Math.ceil((p.len-p.rem)/Math.max(1,today)):null;
 const box=(l,v,s)=>`<div style="background:var(--c2);border-radius:10px;padding:8px 10px;min-width:0"><small style="margin:0">${l}</small><div style="font:500 16px var(--mono);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${v}</div><small style="margin:0">${s}</small></div>`;
 const recent=pcs.slice(-6).reverse();
 return`<a href="#/fuel">‹ Health</a><small style="display:block;margin-top:6px">${head}</small><h1 style="margin-top:0">${esc(title)}</h1>
 <div class=card style="padding:10px"><canvas id=tkc width=220 height=110 style="width:100%;image-rendering:pixelated;border-radius:8px;display:block"></canvas><div style="margin-top:8px">${bar}</div>${tkNeedRow()}</div>
 <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-bottom:12px">${box('Today',today.toFixed(1)+' km',r0(st)+' AZM'+(tkStand(D())?' · Stand +10%':''))}${box(p.world?'Leg':'Trail',p.rem.toFixed(1)+' km','of '+r0(p.len)+(daysLeft?' · ~'+daysLeft+' days left':''))}${box('Next stop',p.toNext.toFixed(1)+' km',esc(p.world?p.to:(p.next||p.tr[6][p.n-1])))}</div>
 <div class=card style="display:flex;align-items:center;gap:12px"><span style="flex:1;min-width:0"><b style="font-weight:500;display:block">Walker level ${lv.l}</b><div class=bar style="height:6px;margin:4px 0"><i style="width:${Math.round((p.km-lv.prev)/(lv.need-lv.prev)*100)}%;background:#e0a106"></i></div><small style="margin:0">${r0(p.km)} km walked · next level at ${r0(lv.need)} km</small></span><span style="text-align:right"><b style="font:500 18px var(--mono);display:block">${stk}</b><small style="margin:0">week streak</small></span></div>
 <div class=card style="display:flex;align-items:center;gap:12px"><span style="flex:1;min-width:0"><b style="font-weight:500;display:block">${tkFull(D())?'Full day stamp earned today':'Full day stamp'}</b><small style="margin:0">Today: ${r0(st)} / ${azmT()} AZM · Stand ${(()=>{const x=(S.hk&&S.hk[D()])||{};return x.sh==null?'-':r0(+x.sh)})()} / ${+S.cfg.ringS||12} h${tkStand(D())?' · +10% distance':' · reach it for +10% distance'}</small></span><span style="text-align:right"><b style="font:500 18px var(--mono);display:block">${tkFullDays()}</b><small style="margin:0">full days</small></span></div>
 ${secH('image','Postcards',`<small style="margin:0">${pcs.length} collected</small>`)}<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px">${recent.map(([i,k])=>`<div><canvas data-pc="${i},${k}" width=112 height=76 style="width:100%;image-rendering:pixelated;border-radius:6px;display:block"></canvas><small style="margin:2px 0 0;display:block"><b style="font-weight:500;color:var(--t)">${esc(TK_TR[i][6][k])}</b> · ${esc(TK_TR[i][0])}</small></div>`).join('')||'<small>Walk to the first stage to get your first postcard.</small>'}</div>
 ${pcs.length>6?fold('All postcards',pcs.length+' cards',`<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px">${pcs.slice(0,-6).reverse().map(([i,k])=>`<div><canvas data-pc="${i},${k}" width=112 height=76 style="width:100%;image-rendering:pixelated;border-radius:4px;display:block"></canvas><small style="margin:2px 0 0;display:block;font-size:11px">${esc(TK_TR[i][6][k])}</small></div>`).join('')}</div>`):''}
 ${fold('Trails',`${Math.min(p.i,TK_TR.length)} of ${TK_TR.length} done`,TK_TR.map((tr,i)=>`<div style="display:flex;align-items:center;gap:10px;padding:7px 0;border-bottom:1px solid var(--hl);${i>p.i?'opacity:.55':''}"><span style="display:flex;color:${i<p.i?'var(--ok)':i===p.i?'var(--g)':'var(--t2)'}">${ic(i<p.i?'check':i===p.i?'pin':'flag',16)}</span><span style="flex:1;min-width:0"><b style="font-weight:500;display:block">${esc(tr[0])}</b><small style="margin:0">${esc(tr[1])} · ${r0(tr[2])} km${i<p.i?' · souvenir: '+esc(tr[5]):''}</small></span></div>`).join('')+`<div style="display:flex;align-items:center;gap:10px;padding:7px 0;${p.world?'':'opacity:.55'}"><span style="display:flex">${ic('globe',16)}</span><span><b style="font-weight:500;display:block">World Walk</b><small style="margin:0">After the last trail: city to city around the world, without end</small></span></div>`)}
 ${fold('Souvenirs',`${p.i} collected`,p.i?`<div style="display:flex;flex-wrap:wrap;gap:6px">${TK_TR.slice(0,p.i).map(tr=>`<span class=chip style="margin:0">${ic('gem',12)} ${esc(tr[5])}</span>`).join('')}</div>`:'<small>Finish your first trail to get its souvenir.</small>')}
 ${fold('Milestones',`next: ${ms[1]}`,`<small style="margin:0">${r0(p.km)} km of ${r0(ms[0])} km to ${ms[1]}</small><div class=bar style="height:8px;margin:6px 0"><i style="width:${Math.min(100,Math.round(p.km/ms[0]*100))}%;background:#3b82f6"></i></div><div style="display:flex;flex-wrap:wrap;gap:6px">${TK_MS.filter(m=>m[0]<=p.km).map(m=>`<span class=chip style="margin:0">${ic('award',12)} ${m[1]}</span>`).join('')}</div>`)}
 ${fold('How it works','active minutes become km',`<div style="font-size:14px;color:var(--t2);line-height:1.6">Your Active Zone Minutes from the Fitbit move the hiker: 1 AZM = 100 m. A brisk minute (about 6 km/h) earns 1 AZM, so 100 m. A hard minute earns 2 AZM, so 200 m. A full day of ${azmT()} AZM is ${(azmT()*TK_AZM).toFixed(1)} km. He needs water and food. Water: about 80% of your daily target for the part of the day that has passed. Food: the calories of the meals that have ended. Both on track: full speed. One short: new minutes count 65%. Both short: 30%. Minutes from before he got thirsty or hungry keep their full value. Stand bonus: on a day you reach your Stand target (${+S.cfg.ringS||12} hours with 250+ steps), all distance that day counts 10% more. A full day stamp needs both ${azmT()} AZM and the Stand target. The streak counts weeks with at least ${azmWMin()} AZM (Monday to Sunday). Days before 3 Dec 2026 keep the distance they had from steps. The trails come in a fixed order, from short to long. You get a postcard at every stage and a souvenir at the end of each trail. After the last trail comes the World Walk. The trek started on ${t.d0}.</div>`)}`}
function tkFuelCard(){const p=tkPos(),today=tkKm(D());setTimeout(tkPaint,0);
 const bar=p.world?`<div class=bar style="height:8px"><i style="width:${Math.round(p.rem/p.len*100)}%;background:#63c74d"></i></div>`:`<div style="position:relative;height:14px;margin:2px 0"><div style="position:absolute;left:0;right:0;top:5px;height:4px;border-radius:2px;background:var(--c2)"></div><div style="position:absolute;left:0;top:5px;height:4px;border-radius:2px;background:#63c74d;width:${Math.round(p.rem/p.len*100)}%"></div>${p.tr[6].map((s2,k)=>`<i style="position:absolute;top:2px;left:calc(${Math.round(k/(p.n-1)*100)}% - 5px);width:10px;height:10px;border-radius:2px;background:${k<=p.reached?'#3e8948':'#c0cbdc'};border:2px solid var(--c)"></i>`).join('')}</div>`;
 return`<div class=card style="padding:10px"><div style="display:flex;justify-content:space-between;font:500 13px var(--mono);color:var(--t2);margin-bottom:6px"><span>${esc(p.world?'World Walk · '+p.to:p.tr[0])}</span><span>${today.toFixed(1)} km today</span></div>
 <a href="#/trek" style="display:block"><canvas id=tkc width=220 height=110 style="width:100%;image-rendering:pixelated;border-radius:8px;display:block"></canvas></a><div style="margin-top:8px">${bar}</div>
 ${tkNeedRow()}<div style="display:flex;align-items:center;gap:10px;margin-top:6px"><small style="margin:0;flex:1">Next stop: <b style="font-weight:500;color:var(--t)">${esc(p.world?p.to:(p.next||p.tr[6][p.n-1]))}</b> in ${p.toNext.toFixed(1)} km</small><a class=btn href="#/trek" style="margin:0">Open</a></div></div>`}
function tkMini(){const cv=$('#tkm');if(!cv)return;const p=tkPos();tkScene(cv.getContext('2d'),96,56,p.world?p.scene:p.tr[3],p.world?pxHash('w'+p.leg):pxHash(p.tr[0]),{ph:p.km*40,hiker:1})}
