'use strict';
function tideAdventure(){
// Walkable footprints use the same 1672 x 940 coordinate system as the background plates.
const halls={
  1:[[99,397,129,369,284,454,457,493,558,454,628,376,715,365,759,109,919,109,954,358,1047,372,1185,493,1371,561,1517,610,1410,649,1120,703,1013,725,945,888,683,888,618,724,444,696,365,572,210,493,104,445]],
  2:[[751,841,856,762,1058,702,1227,687,1448,599,1540,490,1474,408,1547,312,1583,302,1583,415,1619,519,1517,647,1408,705,1369,854,998,901,822,896],[252,246,352,208,452,208,635,219,531,255,347,270]],
  3:[[537,868,373,733,241,650,132,572,226,378,261,312,531,286,710,275,793,169,904,169,976,268,1229,310,1396,383,1420,453,1495,548,1521,665,1328,818,998,855,951,907,614,907]],
  5:[[117,483,276,380,542,399,697,359,768,294,900,294,951,359,1150,407,1379,376,1540,479,1501,647,1331,729,1105,705,975,743,915,905,724,905,673,739,453,723,259,705,147,639]]
};
const shelter=[382,363,511,324,557,421,970,432,1026,517,1039,707,909,750,774,792,539,765,363,697];
const bridge=[382,249,502,231,1179,706,1039,754,968,740];
function within(x,y,poly){
  let odd=false;
  for(let a=0,b=poly.length-2;a<poly.length;b=a,a+=2){
    const x0=poly[a],y0=poly[a+1],x1=poly[b],y1=poly[b+1];
    if((y0>y)!==(y1>y)&&x<(x1-x0)*(y-y0)/(y1-y0)+x0)odd=!odd;
  }
  return odd;
}
function validTile(room,ice,x,y){
  if(room===3&&within(x,y,shelter))return false;
  return halls[room].some(poly=>within(x,y,poly))||(room===2&&ice&&within(x,y,bridge));
}
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const len=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function line(a,b,free){
  const n=Math.max(1,Math.ceil(len(a,b)/7));
  for(let i=1;i<=n;i++)if(!free(a.x+(b.x-a.x)*i/n,a.y+(b.y-a.y)*i/n))return false;
  return true;
}
// Use a small navigation mesh for taps. The actor travels continuous line segments.
function route(from,to,free){
  if(line(from,to,free))return [to];
  const pts=[from],parents=[-1],step=18;
  const seen=new Set();let best=0,dist=len(from,to);
  for(let q=0;q<pts.length;q++){
    const p=pts[q],d=len(p,to);
    if(d<dist){best=q;dist=d}
    if(dist<step*.85)break;
    for(const [dx,dy] of [[0,-1],[1,0],[0,1],[-1,0],[1,-1],[1,1],[-1,1],[-1,-1]]){
      const x=p.x+dx*step,y=p.y+dy*step,k=Math.round(x)*2000+Math.round(y);
      if(seen.has(k))continue;
      if(dx&&dy&&(!free(x,p.y)||!free(p.x,y)))continue;
      seen.add(k);if(!free(x,y))continue;
      pts.push({x,y});parents.push(q);
    }
  }
  const path=[];
  if(line(pts[best],to,free))path.push(to);
  for(let i=best;i>0;i=parents[i])path.push(pts[i]);
  const short=[];let start=from;
  while(path.length){
    let i=0;
    while(i<path.length-1&&!line(start,path[i],free))i++;
    start=path[i];short.push(start);path.length=i;
  }
  return short;
}
const rooms={1:'星紋大廳',2:'地下河',3:'巡守室',5:'炎龍殿'};
const fights={
  lookout:{name:'夜蝠哨兵',wave:0,gold:5,party:[['bat',4,[3]],['bat',8,[5]]]},
  sleeper:{name:'洞穴夜蝠',wave:1,gold:6,party:[['bat',5,[3]],['bat',11,[4,6]],['bat',5,[3]]]},
  patrol:{name:'巡邏霜狼',wave:2,gold:9,party:[['wolf',19,[6,9,5]],['bat',7,[3,4]]]},
  boss:{name:'炎龍守衛',wave:4,gold:15,party:[['bat',5,[3]],['dragon',42,[7,14,5,10]],['bat',5,[3]]]}
};
function createRun(hard=false){
  return {room:1,x:832,y:612,face:0,flip:false,gold:0,ice:false,opened:false,star:false,shop:false,dead:[],stock:[],active:null,reward:null,done:false,flame:false,seen:[1],hp:24,max:24,gifts:[],turns:0,hard};
}
function keyFor(d){return d.room===1&&d.shop?4:d.room===2&&d.ice?6:d.room}
function buildBattle(d,id,rnd){
  const battle=fresh(rnd,d.hard);
  battle.wave=fights[id].wave;
  battle.hp=d.hp;battle.max=d.max;battle.gifts=d.gifts.slice();battle.turn=0;battle.rounds=0;
  battle.foes=fights[id].party.map(([id,hp,pattern])=>{
    const max=d.hard&&battle.wave?Math.ceil(hp*1.15):hp;
    return {id,hp:max,max,pattern};
  });
  nextTurn(battle);
  return battle;
}
function rewardList(d,b){
  const pool=Object.keys(GIFTS).filter(k=>!d.gifts.includes(k));
  const out=[];
  if(d.hp<=11&&pool.includes('spring'))out.push('spring');
  while(out.length<3&&out.length<pool.length)out.push(pick(b,pool.filter(k=>!out.includes(k))));
  return out;
}
function finishEncounter(d,b){
  const id=d.active;
  d.active=null;
  if(!b.hp){d.hp=d.max;return 'loss'}
  d.hp=b.hp;d.max=b.max;d.turns+=b.rounds;
  if(!d.dead.includes(id)){
    d.dead.push(id);d.gold+=fights[id].gold;
    d.reward=id==='boss'?null:rewardList(d,b);
  }
  return id==='boss'?'win':'gift';
}
function upgrade(d,key){
  if(!d.gifts.includes(key)){
    d.gifts.push(key);
    if(key==='spring'){d.max+=4;d.hp=Math.min(d.max,d.hp+10)}
  }
}
function markers(d){
  const point=(key,title,x,y,px,py,range,auto=0,arrow='✦')=>({key,title,x,y,px,py,range,auto,arrow});
  switch(d.room){
    case 1:return [
      point('river','地下河',144,426,159,311,120,46,'‹'),
      point('hall','巡守室',839,153,842,72,135,66,'⌃'),
      point('south','炎龍殿',826,844,829,830,101,36,d.star?'⌄':'◇'),
      point('door',d.shop?'神祕商店':d.star?'星光開門':'星形石牆',1308,582,1376,d.shop?208:237,176)
    ];
    case 2:return [
      point('east','星紋大廳',1560,366,1554,192,110,48,'›'),
      ...(!d.ice?[point('ice','凝結冰橋',1060,746,1003,625,175)]:[]),
      ...(!d.opened?[point('chest','開啟寶箱',416,237,430,96,133)]:[])
    ];
    case 3:return [
      point('back','星紋大廳',830,864,829,846,86,37,'⌄'),
      point('relic',d.star?'星光祭壇':'取得星光',845,228,847,95,115)
    ];
    case 5:return [
      point('home','星紋大廳',831,856,831,844,88,41,'⌄'),
      ...(d.dead.includes('boss')?[point('clear','完成第一層',834,331,835,200,136,64,'⌃')]:[])
    ];
  }
}

const key='mage-tide-floor-1';
let d=createRun();
try{
  if(!sandbox){
    const data=JSON.parse(localStorage.getItem(key)||'{}');
    if(data.version===1&&data.run&&halls[data.run.room]&&validTile(data.run.room,data.run.ice,data.run.x,data.run.y)){
      d=data.run;Object.assign(prefs,data.prefs);
      if(d.active&&data.battle)g=data.battle;else d.active=null;
    }
  }
}catch{}
const cv=$('mapCanvas'),c=cv.getContext('2d'),root=$('dungeon');
const bg={},keyset=new Set(),pad=$('ringPad'),thumb=pad.querySelector('span');
let width,height,controlSpace=0,scale=1,ox=0,oy=0,pixel=1,now=0,clock=0;
let walking=false,steps=0,frameHandle=0,pending=false,changed=false,reveal=null;
let goal=[],task=null,joystick=null,attackTimer=0,tipTimer=0,doors=[],nearest,shieldTime=0,grace=d.safety||'';
let intro=true,mode='',foes=[],flares=[],lastMotion=0,dropped=false;
const free=(x,y)=>validTile(d.room,d.ice,x,y);
const pointOf=(x,y)=>({x:ox+x*scale,y:oy+y*scale});
function persist(){
  if(!sandbox)try{
    localStorage.setItem(key,JSON.stringify({version:1,run:{...d,safety:grace},prefs,battle:d.active?g:null}));
    changed=false;
  }catch{if(!dropped){dropped=true;note('無法存檔，這次進度只保留在分頁內。')}}
}
function note(s,duration=2700){
  $('tip').textContent=s;$('tip').classList.add('show');clearTimeout(tipTimer);
  tipTimer=setTimeout(()=>$('tip').classList.remove('show'),duration);
}
function clearMove(){
  if(joystick){joystick=null;thumb.style.transform='none'}
  keyset.clear();goal=[];task=null;walking=false;
}
function fit(){
  if(root.hidden)return;
  width=root.clientWidth;height=root.clientHeight;
  const actionStyle=getComputedStyle($('interact'));
  controlSpace=(parseFloat(actionStyle.bottom)||0)+5.25*(parseFloat(actionStyle.fontSize)||14);
  pixel=Math.min(2,devicePixelRatio||1,2400/Math.max(width,height));
  cv.width=Math.round(width*pixel);cv.height=Math.round(height*pixel);
  const ratio=width/height;
  scale=ratio<.84?Math.max(width/1000,height/1210):Math.max(width/1672,height/940);
  if(ratio>2.18)scale=height/762;
  camera();renderLabels();
}
function camera(){
  const sw=scale*1672,sh=scale*940;
  ox=sw<=width?(width-sw)/2:clamp(width*.5-d.x*scale,width-sw,0);
  oy=sh<=height?(height-sh)/2:clamp(height*.56-d.y*scale,height-sh,0);
}
async function imageAsset(k){
  if(bg[k]?.naturalWidth)return bg[k];
  const img=new Image();img.decoding='async';img.src=typeof k==='number'?'tide-'+k+'.jpg':k+'.png';
  await img.decode();bg[k]=img;return img;
}
function shade(title,sub){
  const curtain=$('curtain');
  curtain.innerHTML='<div>✦</div><strong>'+title+'</strong><small>'+sub+'</small>';
  curtain.classList.remove('clear');
}
async function assets(which){
  try{await Promise.all(which.map(imageAsset));return true}
  catch{
    shade('場景載入中斷','請確認連線後重試');
    const retry=document.createElement('button');retry.textContent='重新載入';
    retry.onclick=()=>location.reload();$('curtain').append(retry);
    return false;
  }
}
function hearts(){
  $('mapHearts').innerHTML=[0,1,2].map(i=>{
    const amount=clamp(d.hp*3/d.max-i,0,1),id='lifeGem'+i;
    const shape='M18 31L4 17C-4 5 9 -3 18 6C27 -3 40 5 32 17Z';
    return '<svg viewBox="0 0 36 34"><defs><clipPath id="'+id+'"><rect x="0" width="'+(36*amount)+'" height="34"/></clipPath></defs><path d="'+shape+'" fill="#281523" stroke="#efb758" stroke-width="2"/><g clip-path="url(#'+id+')"><path d="'+shape+'" fill="#de1237"/><path fill="#ff5470" d="M4 12L10 4L18 8L25 4L31 11L25 15L10 15Z"/><path fill="#a20227" d="M4 14L18 30L31 14L24 16L18 26L10 16Z"/><path fill="#fffbc4" d="M5 10L11 5L16 7L11 7Z"/></g><path d="'+shape+'" fill="none" stroke="#ffd980" stroke-width="2"/></svg>';
  }).join('');
  $('mapHP').textContent=d.hp+' / '+d.max;$('gold').textContent=d.gold;
  $('hpLine').setAttribute('aria-label','生命 '+d.hp+' / '+d.max);
  $('placeName').textContent='1F · '+rooms[d.room];
  $('mapSound').innerHTML=icon(prefs.sound?'sound':'mute');
  $('mapSound').setAttribute('aria-pressed',String(prefs.sound));
  $('belt').lastElementChild.classList.toggle('locked',!d.star);
}
function refresh(){
  hearts();doors=markers(d);
  $('directions').replaceChildren();
  for(const m of doors){
    const el=document.createElement('button');
    el.className='mapPortal';el.setAttribute('aria-label',m.title);
    el.innerHTML='<b>'+m.arrow+'</b> '+m.title;
    el.onclick=()=>goTo(m);
    m.el=el;$('directions').append(el);
  }
  nearest=null;$('interact').hidden=true;updatePrompts();renderLabels();
}
function renderLabels(){
  if(!width)return;
  const slim=width<650||width/height<1.04, compact=width<=970||width/height<=1.2;
  const portrait=width/height<=.8, short=height<500&&!portrait;
  const pad=Math.min(67,width*.17);
  for(const m of doors){
    const p=pointOf(m.px,m.py),el=m.el;
    const off=p.x<0||p.x>width;
    const show=!off||m.auto||['door','relic','ice','chest'].includes(m.key);
    if(!show){el.hidden=true;continue}
    if(el.hidden)el.hidden=false;
    let x=clamp(p.x,pad,width-pad);
    let y=clamp(p.y,short?36:48,height-(slim||short?102:64));
    if(off){
      const edgeRows={chest:.25,river:.48,door:.37,hall:.2,ice:.69,east:.36,clear:.26};
      y=(edgeRows[m.key]||.5)*height;
    }
    if(m.key==='back'||m.key==='home'||m.key==='south'){
      const reserve=portrait?Math.max(168,width*.2+85):short?108:compact?Math.max(134,Math.min(width,height)*.10+82):100;
      y=Math.max(height*.62,height-Math.max(reserve,controlSpace));
    }
    if(m.key==='relic')y=Math.max(29,p.y-60*scale);
    if(compact&&y<80&&(x<151||x>width-174))y=short?77:Math.max(86,height*.16);
    if(slim&&height>500&&y<116)y=Math.max(y,Math.min(134,height*.19));
    const pos=[Math.round(x),Math.round(y),off,nearest===m].join('/');
    if(m.pos===pos)continue;
    m.pos=pos;
    el.style.left=Math.round(x)+'px';el.style.top=Math.round(y)+'px';
    el.style.opacity=off?'.83':'1';
    el.style.visibility=nearest===m?'hidden':'visible';
  }
}
function updatePrompts(){
  let n=doors.find(m=>len(d,m)<m.range);
  if(n?.key==='chest'&&!d.ice)n=null;
  if(n!==nearest){
    nearest=n;$('interact').hidden=!n;
    if(n)$('interact').innerHTML='<kbd>E</kbd>'+n.title;
    const rune=n?.key==='ice'?'frost':n?.key==='door'&&!d.shop&&d.star?'sun':null;
    for(const el of $('belt').children)el.classList.toggle('lit',el.dataset.rune===rune);
  }
  const line=n?'':intro&&d.room===1?(width<=760?'點地面或拖動搖桿移動':'點地面移動　·　也能用方向鍵走路'):'';
  if($('guide').textContent!==line)$('guide').textContent=line;
}
function spawn(){
  const mob=(id,kind,x,y,size)=>({id,kind,x,y,size,homeX:x,homeY:y,phase:0,alert:0,flip:false});
  const population={1:[mob('lookout','bat',841,280,143)],2:[],
    3:[mob('sleeper','bat',336,307,128),mob('patrol','wolf',1225,477,176)],
    5:[mob('boss','dragon',835,510,329)]};
  foes=population[d.room].filter(m=>!d.dead.includes(m.id));
}
async function travel(room,x,y,face,flip=false){
  if(pending)return;
  pending=true;clearMove();intro=false;
  shade(rooms[room],'地下 1 層　·　潮汐遺跡');
  const next={...d,room};
  if(!await assets([keyFor(next),...(room===1&&d.shop&&!d.opened?[1]:[])]))return;
  await wait(195);Object.assign(d,{room,x,y,face,flip});
  if(!d.seen.includes(room))d.seen.push(room);
  grace='';shieldTime=0;flares=[];reveal=null;spawn();fit();refresh();persist();
  pending=false;$('curtain').classList.add('clear');
  if(room===2)note(d.ice?'冰橋還在，可以原路折返。':'沿河往左下走，用冰魔法搭橋。');
  if(room===3)note(d.star?'走到底部可回到大廳。':'繞開霜狼的視線，取得北邊的星光。',3300);
  if(room===5)note(d.dead.includes('boss')?'走向北方階梯，完成這一層。':'靠近炎龍才會開戰。');
  if(room===1&&d.star&&!d.shop)note('星光正呼應東側的石牆。',3100);
}
function stopIfPaused(){return pending||d.active||$('sheet').open||document.hidden}
function goTo(m){
  if(stopIfPaused())return;
  clearMove();intro=false;
  if(m.key==='chest'&&!d.ice)m=doors.find(x=>x.key==='ice');
  if(len(d,m)<=m.range){interact(m);return}
  goal=route({x:d.x,y:d.y},m,free);
  if(!goal.length||len(goal.at(-1),m)>m.range){note('這裡走不通，從另一邊繞過去。');goal=[];return}
  task=m;
}
function interact(m){
  if(!m||stopIfPaused()||len(d,m)>m.range+3)return;
  clearMove();intro=false;
  switch(m.key){
    case 'river':return travel(2,1510,445,1,true);
    case 'east':return travel(1,256,493,1);
    case 'hall':return travel(3,821,788,0);
    case 'back':return travel(1,832,249,2);
    case 'south':
      if(!d.star)return note('南門缺少星光，先到北方的巡守室。');
      return travel(5,835,757,0);
    case 'home':return travel(1,822,703,0);
    case 'relic':
      if(d.star)return note('星光已點亮。回大廳，照亮東牆或挑戰南方的炎龍。');
      d.star=true;d.face=0;shieldTime=clock+2700;
      flash(846,122,'#ffda66');tone('win');note('取得星光！回到大廳，照亮東牆或開啟南門。',4000);break;
    case 'door':
      if(d.shop)return panel('shop');
      if(!d.star)return note('牆上有星形凹槽。北方祭壇似乎有相同的記號。',3800);
      return castField('sun');
    case 'ice':return castField('frost');
    case 'chest':
      if(d.opened)return;
      d.opened=true;d.gold+=15;d.hp=Math.min(d.max,d.hp+6);d.face=0;
      flash(424,167,'#ffd353');tone('win');note('寶箱　✦ 15 金幣　·　回復 6 點生命');break;
    case 'clear':d.done=true;persist();return panel('clear');
  }
  refresh();persist();
}
async function variant(k,flag,x,y,color){
  pending=true;clearMove();
  if(!await assets([k]))return;
  d.face=0;flash(x,y,color);reveal={old:keyFor(d),t:clock,flag};
  d[flag]=true;persist();
  await wait(720);pending=false;refresh();
  note(flag==='ice'?'冰橋已凝結，現在可以走到寶箱旁。':'密室開啟！靠近商人可以交易。');
}
function castField(type){
  if(stopIfPaused())return;
  clearMove();intro=false;
  if(type==='frost'){
    if(d.room!==2||d.ice)return note(d.ice?'河上的冰橋已經成形。':'在地下河岸邊施放，讓水面結冰。');
    const m=doors.find(o=>o.key==='ice');if(len(d,m)>m.range)return goTo(m);
    tone('ice');return variant(6,'ice',510,295,'#6feaff');
  }
  if(type==='sun'){
    if(!d.star)return note('先取得巡守室北側祭壇的星光。');
    if(d.room!==1||d.shop)return note(d.shop?'星牆後的商店已開啟。':'回到大廳，對東方的星牆施放。');
    const m=doors.find(o=>o.key==='door');if(len(d,m)>m.range)return goTo(m);
    tone('win');return variant(4,'shop',1408,271,'#ffdf78');
  }
  if(type==='flame'){
    const fire=torches[d.room];
    if(d.flame)return note('暖焰已用過，還能到商店購買藥水。');
    if(!fire.length||!fire.some(p=>Math.hypot(d.x-p[0],d.y-p[1])<242))return note('靠近火盆引燃暖焰，每次探險可回復 8 點生命。',3500);
    if(d.hp===d.max)return note('生命已滿，受傷後再來引燃暖焰。');
    d.flame=true;d.hp=Math.min(d.max,d.hp+8);tone('fire');flash(d.x,d.y-83,'#ffae57');
    hearts();persist();note('暖焰恢復了生命。');return;
  }
  if(type==='gust'){
    if(clock<attackTimer)return note('疾風冷卻中，還有 '+Math.ceil((attackTimer-clock)/1000)+' 秒');
    tone('wind');flash(d.x,d.y-52,'#69ffde');shieldTime=clock+3700;attackTimer=clock+10500;
    foes.forEach(m=>m.alert=0);
    note('疾風隱去腳步，可以暫時躲過霜狼的視線。');return;
  }
}

function direction(dx,dy){
  if(Math.abs(dx)>Math.abs(dy)*.94){d.face=1;d.flip=dx<0}
  else if(Math.abs(dy)>.001){d.face=dy<0?0:2;d.flip=false}
}
function tickPlayer(dt){
  let dx=+keyset.has('right')-keyset.has('left'),dy=+keyset.has('down')-keyset.has('up');
  if(joystick){dx=joystick.x;dy=joystick.y}
  const via=goal[0];
  walking=false;
  if(via){dx=via.x-d.x;dy=via.y-d.y}
  const n=Math.hypot(dx,dy);
  if(n<.001){if(via)goal.shift();return}
  const amt=Math.min(via?n:Infinity,dt*318*(joystick?Math.min(1,n*1.4):1));
  dx*=amt/n;dy*=amt/n;
  const x=d.x,y=d.y;
  direction(dx,dy);
  if(free(x+dx,y+dy)){d.x+=dx;d.y+=dy}
  else if(free(x+dx,y))d.x+=dx;
  else if(free(x,y+dy))d.y+=dy;
  else{
    const alternate=Math.abs(dx)>Math.abs(dy)?[[dx*.64,-amt*.74],[dx*.64,amt*.74]]:[[-amt*.74,dy*.64],[amt*.74,dy*.64]];
    for(let [a,b] of alternate)if(free(x+a,y+b)){d.x+=a;d.y+=b;break}
  }
  const step=Math.hypot(d.x-x,d.y-y);
  if(step>.01){steps+=step;walking=true;changed=true;intro=false;lastMotion=clock}
  if(via){
    if(len(d,via)<1.2)goal.shift();
    if(step<.01){goal=[];task=null}
  }
}
function stepEnemies(dt){
  for(const m of foes){
    m.phase+=dt;
    if(m.id==='lookout'){
      m.x=838+Math.sin(m.phase*1.45)*47;
      m.y=294+Math.sin(m.phase*.92)*33;
    }
    if(m.id==='patrol'){
      let oldX=m.x,oldY=m.y;
      const intended={x:1165+Math.sin(m.phase*.85)*162,y:494+Math.sin(m.phase*1.7)*79};
      if(shieldTime>clock||grace||!line(m,d,free))m.alert=0;
      const want=m.alert>0?d:intended;
      const delta=Math.min(1,(m.alert>0?186:131)*dt/(len(m,want)||1));
      const nx=m.x+(want.x-m.x)*delta,ny=m.y+(want.y-m.y)*delta;
      if(free(nx,ny)){m.x=nx;m.y=ny}
      else {m.alert=0;m.phase+=dt}
      if(Math.abs(m.x-oldX)>.05)m.flip=m.x>oldX;
      m.angle=m.alert>0?Math.atan2(d.y-m.y,d.x-m.x):m.flip?.92:Math.PI-.92;
      m.alert=Math.max(0,m.alert-dt);
      if(shieldTime<clock&&!grace&&len(d,m)<300&&line(m,d,free)&&
        Math.cos(Math.atan2(d.y-m.y,d.x-m.x)-m.angle)>.86)m.alert=1.1;
    }
    const radius=m.id==='boss'?165:m.id==='sleeper'?78:m.id==='patrol'?95:87;
    if(grace===m.id){
      if(len(d,m)>radius+84){grace='';changed=true}
      else continue;
    }
    if(len(d,m)<=radius&&line(d,m,free)){startBattle(m.id);return}
  }
}
function update(dt){
  tickPlayer(dt);stepEnemies(dt);
  if(stopIfPaused())return;
  updatePrompts();
  if(task&&!goal.length){const m=task;task=null;interact(m)}
  else if(walking&&nearest?.auto&&len(d,nearest)<nearest.auto){
    if(nearest.key!=='south'||d.star)interact(nearest);
  }
  if(changed&&clock-lastMotion>180)persist();
}
function loop(time){
  // Idle rooms need only a light animation pass. Input and combat stay at display speed.
  if(!d.active&&!walking&&!keyset.size&&!joystick&&!goal.length&&!reveal&&!flares.length&&time-now<31){
    frameHandle=requestAnimationFrame(loop);return;
  }
  const elapsed=clamp((time-now)/1000,0,.35);now=time;
  if(!d.active&&!root.hidden&&bg[keyFor(d)]&&!document.hidden&&!$('sheet').open){
    // Integrate a delayed frame in short steps so the mage never skips walls or encounters.
    const count=Math.max(1,Math.ceil(elapsed/.034)),dt=elapsed/count;
    for(let i=0;i<count&&!d.active&&!$('sheet').open;i++){
      clock+=dt*1000;
      if(!pending)update(dt);
    }
    if(!d.active){camera();draw();renderLabels()}
  }
  if(!d.active)frameHandle=requestAnimationFrame(loop);else frameHandle=0;
}
function wake(){if(!frameHandle){now=performance.now();frameHandle=requestAnimationFrame(loop)}}
function targetPoint(x,y){
  const dist=(p)=>Math.hypot(p.x-x,p.y-y);
  let m=doors.find(o=>Math.hypot(x-o.px,y-o.py)<105||Math.hypot(x-o.x,y-o.y)<79);
  if(d.room===1){
    if(x<267&&y<489&&y>175)m=doors[0];
    if(x>1150&&y<540)m=doors[3];
    if(x>325&&x<525&&y<220)m=doors[0];
    if(x>666&&x<989&&y<189)m=doors[1];
  }
  if(d.room===2&&x<677&&y<301&&!d.opened)m=doors.find(o=>o.key==='chest');
  if(d.room===2&&!d.ice&&x<1320&&y<700&&!m)m=doors.find(o=>o.key==='ice');
  if(d.room===3&&y<187&&x>717&&x<983)m=doors[1];
  const boss=foes.find(o=>o.id==='boss');
  if(boss&&y<340&&x>639&&x<997){x=boss.x;y=boss.y;m=null}
  if(m)return goTo(m);
  const monster=foes.find(o=>Math.hypot(o.x-x,o.y-y-o.size*.42)<o.size*.62);
  if(monster){x=monster.x;y=monster.y;if(grace===monster.id)grace=''}
  goal=route({x:d.x,y:d.y},{x,y},free);task=null;
}
const dirs={KeyW:'up',ArrowUp:'up',KeyS:'down',ArrowDown:'down',KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right'};
window.addEventListener('keydown',ev=>{
  if(stopIfPaused()||ev.metaKey||ev.ctrlKey||ev.altKey)return;
  const k=ev.code;
  if(dirs[k]){ev.preventDefault();goal=[];task=null;keyset.add(dirs[k]);intro=false;return}
  if(ev.repeat)return;
  if(k==='KeyE'||k==='Space'){
    ev.preventDefault();if(nearest)interact(nearest);else note('靠近寶箱、門或祭壇，再按 E。');
  }else if(['Digit1','Digit2','Digit3','Digit4'].includes(k))castField(['flame','frost','gust','sun'][+k.slice(-1)-1]);
  else if(k==='Escape'||k==='KeyM')panel('help');
});
window.addEventListener('keyup',ev=>{
  const dir=dirs[ev.code];
  if(!dir||!keyset.has(dir))return;
  if(!stopIfPaused()&&!walking&&!goal.length&&!joystick&&!ev.repeat)tickPlayer(.025);
  keyset.delete(dir);
});
window.addEventListener('blur',()=>{clearMove();if(!busy)persist()});
window.addEventListener('pagehide',()=>{if(!busy)persist()});
document.addEventListener('visibilitychange',()=>{clearMove();now=performance.now();if(!busy)persist()});
window.addEventListener('resize',fit);
cv.addEventListener('pointerdown',ev=>{
  if(stopIfPaused()||joystick||ev.button!==0)return;
  intro=false;targetPoint((ev.clientX-ox)/scale,(ev.clientY-oy)/scale);
});
function updateStick(ev){
  if(!joystick||joystick.id!==ev.pointerId)return;
  const b=pad.getBoundingClientRect(),x=ev.clientX-b.left-b.width/2,y=ev.clientY-b.top-b.height/2,
    m=Math.hypot(x,y),l=b.width*.35,r=Math.max(l,m);
  joystick.x=m>5?x/r:0;joystick.y=m>5?y/r:0;
  thumb.style.transform='translate('+joystick.x*l+'px,'+joystick.y*l+'px)';
}
pad.onpointerdown=e=>{
  if(stopIfPaused()||joystick)return;clearMove();intro=false;joystick={id:e.pointerId};
  pad.setPointerCapture(e.pointerId);updateStick(e);
};
pad.onpointermove=updateStick;
pad.onlostpointercapture=pad.onpointerup=pad.onpointercancel=e=>{if(joystick?.id===e.pointerId)clearMove()};
$('interact').onclick=()=>interact(nearest);
$('journal').onclick=()=>{if(!stopIfPaused())panel('help')};
$('mapSound').onclick=()=>{prefs.sound=!prefs.sound;tone('pick');hearts();persist()};
$('belt').onclick=e=>{const el=e.target.closest('[data-rune]');if(el)castField(el.dataset.rune)};

const wares=[
  ['potion',4,'回復藥水','回復 12 點生命'],
  ['torch',8,'烈焰卷軸','火球傷害 +5'],
  ['star',10,'星光吊墜','每場戰鬥首回合多 1 點魔力'],
  ['aegis',8,'翠晶護符','每回合自動獲得 2 點護盾']
];
function quest(){
  if(d.dead.includes('boss'))return '已擊退炎龍。可以繼續探索，或由炎龍殿北側的階梯結束冒險。';
  if(d.room===5)return '擊敗炎龍，再走上北邊的階梯。';
  if(!d.star)return '從大廳往北走，在巡守室的祭壇取得星光。';
  return '大廳南門已解鎖。'+(!d.shop?'可先用星光照亮大廳東側的石牆。':'')+'準備好就去挑戰炎龍。';
}
function panel(k){
  mode=k;clearMove();
  const title=t=>'<h2 id="dialogTitle">'+t+'</h2>';
  const button=(text,act,cls='primary')=>'<button class="'+cls+'" data-map="'+act+'">'+text+'</button>';
  const dismiss='<button class="close" aria-label="關閉" data-map="close">'+icon('close')+'</button>';
  const intro=txt=>'<div class="eyebrow">✦　'+txt+'　✦</div>';
  const back=button('繼續探索','close');
  let html='';
  if(k==='gift'){
    html=intro('戰鬥勝利　·　已回到原地')+title('選一項強化')+'<p>帶著這份力量繼續探索第一層。</p><div class="choices">'+d.reward.map(s=>{
      const [a,n,t]=GIFTS[s];
      return '<button class="choice '+a+'" data-map="reward-'+s+'"><span class="giftArt"></span><span><strong>'+n+'</strong>'+t.replace('每波','每場戰鬥')+'</span>'+icon('arrow')+'</button>';
    }).join('')+'</div>';
  }else if(k==='help'){
    html=dismiss+intro('地下 1 層')+title('潮汐遺跡')+'<p><b>'+quest()+'</b></p>'+
      '<ul><li>點地面、拖動搖桿，或用 WASD／方向鍵移動。按 E 或點地標互動。</li>'+
      '<li>靠近怪物才進入戰鬥，勝利後原地繼續。霜狼看見你會追上來，可以繞開視線。</li>'+
      '<li>用冰在西側地下河搭橋，用星光打開東側商店。疾風能藏起腳步，火盆可以用火焰療傷一次。</li></ul>'+
      '<p>生命 '+d.hp+' / '+d.max+'　·　金幣 '+d.gold+'　·　擊破 '+d.dead.length+' / 4</p>'+
      (d.gifts.length?'<p>已獲得　'+d.gifts.map(key=>GIFTS[key][1]).join('、')+'</p>':'')+
      button('重開本層','reset','minor')+back;
  }else if(k==='shop'){
    html=dismiss+intro('星光密室')+title('神祕商店')+'<p>持有 '+d.gold+' 金幣　·　生命 '+d.hp+' / '+d.max+'</p><div class="itemRows">'+wares.map(([k,cost,n,t])=>{
      const got=d.gifts.includes(k),full=k==='potion'&&d.hp===d.max;
      return '<button data-map="buy-'+k+'" '+(got||cost>d.gold||full?'disabled':'')+'><span>'+n+'<label>'+t+'</label></span><b>'+(got?'已擁有':full?'生命已滿':cost+' 金幣')+'</b></button>';
    }).join('')+'</div>'+(!d.opened?'<p>西側河岸的寶箱裡藏著金幣。</p>':'')+back;
  }else if(k==='loss'){
    html=intro('已回到遇敵處')+title('先喘口氣')+'<p>生命已回滿，怪物仍在原處。可以先離開整備，再回來挑戰。</p>'+back;
  }else if(k==='win'){
    html=intro('取得 15 金幣')+title('擊退炎龍')+'<p>北側階梯已開放。走上階梯完成第一層，或回大廳找齊寶物。</p>'+back;
  }else if(k==='clear'){
    html=intro('地下 1 層　·　潮汐遺跡')+title('第一層通關')+'<p>戰鬥 '+d.turns+' 回合　·　擊破 '+d.dead.length+' / 4 組怪物</p><p>'+[d.ice?'已搭起冰橋':'尚未結冰',d.opened?'已取得寶箱':'尚有寶箱',d.shop?'已找到商人':'尚有密室'].join('　·　')+'</p>'+back+button('重新探險','new','minor')+button(d.hard?'挑戰標準':'挑戰困難','hard','minor');
  }else if(k==='reset'){
    html=title('重開第一層？')+'<p>會重設目前這次探險的進度。</p>'+button('取消','close','minor')+button('重新開始','new');
  }else if(k==='retreat'){
    html=title('離開戰鬥？')+'<p>這場戰鬥會重設。返回遇敵的位置，保留先前的探索進度。</p>'+button('繼續戰鬥','close','minor')+button('返回地下城','leave');
  }
  $('inside').innerHTML=html;
  if(!$('sheet').open)$('sheet').showModal();$('sheet').scrollTop=0;
}
function mapAction(action){
  if(!action)return;
  tone('pick');
  if(action==='close'){hideSheet();mode='';return}
  if(action==='reset')return panel('reset');
  if(action==='new'||action==='hard'){
    hideSheet();mode='';d=createRun(action==='hard'?!d.hard:d.hard);persist();location.reload();return;
  }
  if(action==='leave'){hideSheet();d.active=null;returnMap('retreat');return}
  if(action.startsWith('buy-')){
    const id=action.slice(4);
    const item=wares.find(row=>row[0]===id);
    if(!item||d.gold<item[1]||d.gifts.includes(id))return;
    if(id==='potion'){if(d.hp===d.max)return;d.hp=Math.min(d.max,d.hp+12)}
    else upgrade(d,id);
    d.gold-=item[1];tone('win');persist();hearts();panel('shop');
  }
  if(action.startsWith('reward-')&&d.reward){
    const id=action.slice(7);
    if(!d.reward.includes(id))return;
    upgrade(d,id);d.reward=null;persist();hearts();hideSheet();mode='';
    flash(d.x,d.y-50,'#ffe687');note('獲得「'+GIFTS[id][1]+'」　·　繼續探索');
  }
}
$('sheet').addEventListener('click',e=>mapAction(e.target.closest('[data-map]')?.dataset.map));
$('sheet').addEventListener('cancel',e=>{if(d.reward)e.preventDefault()});
async function startBattle(id){
  if(pending||d.active||d.dead.includes(id))return;
  intro=false;pending=true;clearMove();grace=id;
  d.active=id;g=buildBattle(d,id,seed());persist();
  tone('bad');shade('遇見'+fights[id].name,'準備施法');
  await wait(390);battleScreen();
}
function battleScreen(){
  clearTimeout(tipTimer);$('tip').classList.remove('show');clearTimeout(hintTimer);
  root.hidden=true;$('game').hidden=false;mode='';pending=false;
  soundIcon();size();stage();render(true);
}
function returnMap(result){
  if(!grace)grace=d.room===5?'boss':d.room===1?'lookout':'patrol';
  mode='';selected=-1;busy=false;lockClick=false;clearTimeout(hintTimer);clearMove();
  $('game').hidden=true;root.hidden=false;pending=false;intro=false;
  $('curtain').classList.add('clear');$('floaters').replaceChildren();shots=[];aim=null;
  g.phase='play';shieldTime=clock+2800;
  foes=foes.filter(m=>!d.dead.includes(m.id));
  for(const m of foes)m.alert=0;
  if(d.dead.includes(grace))grace='';
  fit();refresh();persist();wake();draw();
  if(result==='retreat')note('已撤回，離開怪物後可再次挑戰。');
  else panel(result);
}
function finish(){
  if(g.hp&&alive(g).length)return false;
  const result=finishEncounter(d,g);
  if(result!=='loss')tone('win');
  returnMap(result);return true;
}

const torches={1:[[657,155],[1006,154]],2:[[279,159]],3:[[189,253],[1460,361],[858,632],[682,136],[1011,136]],5:[[114,685],[1542,686],[632,261],[1040,261]]};
const twopi=Math.PI*2;
function circle(x,y,r,fill){
  c.fillStyle=fill;c.beginPath();c.arc(x,y,r,0,twopi);c.fill();
}
function light(x,y,r,color,power=.6){
  const gr=c.createRadialGradient(x,y,0,x,y,r);
  gr.addColorStop(0,color);gr.addColorStop(1,color+'00');
  c.save();c.globalCompositeOperation='lighter';c.globalAlpha=power;circle(x,y,r,gr);c.restore();
}
function ellipse(x,y,w,h,fill,stroke,thin=2){
  c.beginPath();c.ellipse(x,y,w,h,0,0,twopi);
  if(fill){c.fillStyle=fill;c.fill()}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=thin;c.stroke()}
}
function sparkle(x,y,s,col){
  c.save();c.translate(x,y);c.fillStyle=col;c.beginPath();
  for(let i=0;i<8;i++){const r=i%2?.23*s:s;c.lineTo(Math.cos(i*Math.PI/4)*r,Math.sin(i*Math.PI/4)*r)}
  c.closePath();c.fill();c.restore();
}
function dust(x,y,t,color){
  for(let i=0;i<13;i++){
    const u=(t*.45+i*.73)%1;
    const a=x+Math.sin(22*i+u*1.6)*45,b=y-u*94,r=Math.sin(u*Math.PI);
    if(i%4===0)sparkle(a,b,6*r,color);else circle(a,b,2.1*r,color);
  }
}
function flash(x,y,col){flares.push({x,y,col,at:clock,ax:d.x+27,ay:d.y-132})}
function spells(){
  flares=flares.filter(p=>clock-p.at<1150);
  for(const p of flares){
    const u=(clock-p.at)/1150;
    if(!reduced())for(let i=0;i<23;i++){
      const t=clamp(2*u-i/52,0,1),x=p.ax+(p.x-p.ax)*t,y=p.ay+(p.y-p.ay)*t-65*Math.sin(t*Math.PI);
      light(x,y,26-i*.82,p.col,(1-i/23)*.7*(1-u));sparkle(x,y,9*(1-u),'#fffad1');
    }
    light(p.x,p.y,120,p.col,Math.sin(u*Math.PI));
    dust(p.x,p.y,u*3,'#fff2c0');
  }
}
function player(t){
  const sprite=bg['mage-walk'],x=d.x,y=d.y,walkingFrame=walking&&!reduced()?[1,0,1,2][Math.floor(steps/30)%4]:1;
  const crop=[[0,403],[437,799],[842,1222]][d.face],frameW=sprite.width/3;
  const h=clamp(180-(560-y)*.051,148,185),w=h*frameW/(crop[1]-crop[0]);
  const moving=walking?Math.sin(steps*.105)*2:Math.sin(t*2)*1.6;
  c.save();c.translate(x,y);
  ellipse(0,0,48,16,'#07122169');ellipse(0,0,34,11,'#05112180');
  if(clock<shieldTime){
    const q=clock/300;
    for(let i=0;i<3;i++)ellipse(Math.sin(q+i)*9,-6-i*14,64-i*6,18,null,'#8dfff0aa',2.6);
  }else ellipse(0,-2,49,17,null,'#9efff57d',2);
  if(d.flip)c.scale(-1,1);
  c.drawImage(sprite,walkingFrame*frameW+3,crop[0],frameW-6,crop[1]-crop[0],-w/2,-h+6+moving,w,h);
  c.restore();
}
function monster(m,t){
  const imm=m.id==='sleeper',boss=m.id==='boss',bat=m.kind==='bat',wolf=m.kind==='wolf';
  const y=m.y,x=m.x,size=m.size,fall=bat?(imm?-8:-23+Math.sin(t*3.8)*7):Math.sin(t*(wolf?9:2))*2.8;
  const cell=bg.familiars.width/2;
  c.save();c.translate(x,y);
  ellipse(0,0,size*.39,size*.107,'#0206165e');ellipse(0,0,size*.28,size*.075,'#08111f61');
  if(m.flip)c.scale(-1,1);
  c.drawImage(bg.familiars,bat?0:cell,boss||bat?cell:0,cell-1,cell-1,-size/2,-size+fall+(bat?22:7),size,size);
  c.restore();
  if(imm){
    c.fillStyle='#fff0c7';
    for(let i=0;i<2;i++){
      c.beginPath();const a=x-29+i*23,b=y-111-i*22+4*Math.cos(t*2);
      c.arc(a,b,9+i*2,.7,4.5);c.arc(a+4,b-3,8+i*1.3,4.45,.7,true);c.fill();
    }
  }
  if(m.alert||len(m,d)<m.size*.8+74&&grace!==m.id&&!imm){
    const ay=y-size-16+Math.sin(t*4)*3;
    circle(x,ay,16,'#a9201e');c.fillStyle='white';c.font='bold 24px system-ui';c.textAlign='center';c.fillText('!',x,ay+9);
  }
}
function sight(m){
  const x=m.x+(m.flip?26:-26),y=m.y-32;
  c.beginPath();c.moveTo(x,y);
  for(let i=-16;i<=16;i++){
    const theta=m.angle+i*.033;
    let r=0;
    while(r<266&&free(x+(r+10)*Math.cos(theta),y+(r+10)*Math.sin(theta)))r+=10;
    c.lineTo(x+r*Math.cos(theta),y+r*Math.sin(theta));
  }
  c.closePath();
  c.fillStyle=m.alert?'#ff3f364d':'#ffc04d36';c.strokeStyle=m.alert?'#ff6440':'#ffcf738f';c.lineWidth=2;c.fill();c.stroke();
}
function ground(){
  const image=bg[keyFor(d)];
  c.drawImage(image,0,0,1672,940);
  if(reveal){
    const t=clamp((clock-reveal.t)/670,0,1);
    if(t<1&&!reduced()){
      c.save();
      if(reveal.flag==='ice'){
        const x=1250-1030*t;
        c.beginPath();c.rect(0,0,x,940);c.clip();
      }else c.globalAlpha=1-t;
      c.drawImage(bg[reveal.old],0,0,1672,940);c.restore();
    }else reveal=null;
  }
  // Match the chest visible in both rooms to the same persistent treasure.
  if(d.room===1&&d.shop!==d.opened){
    const img=bg[d.opened?4:1];
    if(img)c.drawImage(img,397,58,119,116,397,58,119,116);
  }
  if(d.room===2&&d.opened&&bg[4]){
    c.drawImage(bg[4],401,64,113,105,365,80,110,108);
  }
}
function draw(){
  if(!bg[keyFor(d)]||!width)return;
  const t=reduced()?0:clock*.001;
  c.setTransform(pixel,0,0,pixel,0,0);
  c.fillStyle='#071321';c.fillRect(0,0,width,height);
  c.translate(ox,oy);c.scale(scale,scale);
  ground();
  for(const [x,y] of torches[d.room])light(x,y,69+Math.sin(x+t*8)*12,'#ff8729',.19+.04*Math.sin(t*7+x));
  if(d.room===1){
    if(!d.shop&&d.star){light(1400,265,120,'#ffdc5e',.43);dust(1400,320,t,'#ffe387')}
    if(d.shop)dust(1405,166,t,'#ffdb8f');
  }
  if(d.room===3){
    light(847,88,85,'#ffda6f',d.star?.24:.6);if(!d.star)dust(852,165,t,'#ffe290');
  }
  if(d.room===2&&!d.ice){light(1042,697,78,'#53dfff',.39);dust(1034,697,t,'#b7f3ff')}
  if((d.room===1||d.room===2)&&!d.opened)dust(d.room===1?453:423,159,t,'#ffe3a9');
  if(d.room===5){dust(732,335,t,'#ff9d4d');dust(962,340,t,'#ff9549')}
  if(goal.length){
    const p=goal.at(-1);
    ellipse(p.x,p.y,24+5*Math.cos(t*6),11,null,'#ffedb1',2.7);sparkle(p.x,p.y,11,'#fff6bd');
  }
  for(const m of foes)if(m.kind==='wolf'&&m.angle!=null)sight(m);
  for(const a of [d,...foes].sort((a,b)=>a.y-b.y)){if(a===d)player(t);else monster(a,t)}
  if(d.room===3&&d.y>290&&d.y<444&&d.x>439&&d.x<993){
    // The dwarf wall in front of the upper passage hides the character's boots.
    c.drawImage(bg[3],563,454,420,165,563,454,420,165);
  }
  spells();
}
async function boot(){
  root.hidden=false;$('game').hidden=true;fit();pending=true;
  const need=[keyFor(d),'mage-walk','familiars'];
  if(d.opened||d.shop)need.push(d.opened?4:1);
  if(!await assets([...new Set(need)]))return;
  intro=d.room===1&&!d.star&&!d.dead.length&&!d.ice;
  spawn();refresh();draw();pending=false;
  $('curtain').classList.add('clear');
  if(d.active){grace=d.active;battleScreen()}
  else {wake();if(d.reward)panel('gift')}
  // Prepare neighbouring rooms after the playable scene is visible.
  for(const id of [1,2,3,4,5,6])if(!bg[id])imageAsset(id).catch(()=>{});
}
return {boot,persist,finish,panel,name:()=>fights[d.active]?.name,locked:()=>!!d.reward};
}
if(!arena){
  dive=tideAdventure();
  dive.boot();
}
