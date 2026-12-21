import {regions,moves} from './data.js';
const $=id=>document.getElementById(id);
let view='front',selected='chest',playing=!matchMedia('(prefers-reduced-motion: reduce)').matches,phase=50;
const shapes={
 chest:'M91 78 Q105 69 118 81 L116 109 Q105 117 92 105 Q86 97 91 78 Z',
 shoulders:'M84 75 Q68 74 64 95 L77 109 91 91 Z',
 arms:'M64 103 Q55 117 55 145 L68 155 80 113 Z',
 core:'M94 116 L117 115 116 174 99 181 90 154 Z',
 quads:'M92 191 Q106 184 115 197 Q117 222 108 252 Q104 277 96 286 Q83 274 85 253 Q85 220 92 191 Z',
 back:'M88 76 L117 72 117 149 96 161 83 114 Z',
 glutes:'M87 165 Q103 159 118 175 L117 202 91 207 79 193 Z',
 hamstrings:'M87 209 L113 207 109 271 94 288 82 260 Z',
 calves:'M93 292 Q108 284 110 306 Q114 326 102 355 Q91 357 88 340 Q85 314 93 292 Z'
};
function drawBody(){
 const base='<path d="M120 8 C106 8 99 18 100 32 Q101 44 108 50 L106 61 Q90 64 78 72 Q63 77 59 97 Q55 115 50 137 L39 170 Q35 186 33 204 Q33 214 40 216 Q46 217 49 208 L57 186 Q70 164 76 140 L87 113 Q89 135 92 151 Q91 168 82 186 Q78 200 83 221 Q88 245 86 263 Q85 281 91 293 Q87 306 88 326 Q88 354 94 379 L96 404 Q94 415 83 424 Q76 430 82 435 L100 435 Q106 431 108 418 L110 392 Q114 369 116 343 Q119 319 115 297 Q113 284 118 266 L120 229 L122 266 Q127 284 125 297 Q121 319 124 343 Q126 369 130 392 L132 418 Q134 431 140 435 L158 435 Q164 430 157 424 Q146 415 144 404 L146 379 Q152 354 152 326 Q153 306 149 293 Q155 281 154 263 Q152 245 157 221 Q162 200 158 186 Q149 168 148 151 Q151 135 153 113 L164 140 Q170 164 183 186 L191 208 Q194 217 200 216 Q207 214 207 204 Q205 186 201 170 L190 137 Q185 115 181 97 Q177 77 162 72 Q150 64 134 61 L132 50 Q139 44 140 32 C141 18 134 8 120 8 Z"/>';
 let svg='<g fill="#735342" stroke="#9e7159" stroke-width="1.5">'+base+'</g>';
 for(const [id,r] of Object.entries(regions)) if(r.view===view){
  for(const mirror of [false,true]) svg+=`<path d="${shapes[id]}" transform="${mirror?'translate(240 0) scale(-1 1)':''}" class="region ${selected===id?'active':''}" data-region="${id}" role="button" tabindex="0" aria-label="${r.name}" aria-pressed="${selected===id}"/>`;
 }
 $('body').innerHTML=svg;
 $('body').querySelectorAll('[data-region]').forEach(el=>{
 const pick=()=>select(el.dataset.region);
 el.addEventListener('click',pick);el.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();pick()}});
 });
}
function select(id){selected=id;view=regions[id].view;render()}
function render(){
 $('front').setAttribute('aria-pressed',view==='front');$('back').setAttribute('aria-pressed',view==='back');
 $('region').textContent=regions[selected].name;$('description').textContent=regions[selected].description;$('muscle').value=selected;
 drawBody();renderCards();
 $('regionList').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.id===selected));
 document.querySelector('.figure-label span').textContent=view==='front'?'01 / 02':'02 / 02';
}
function renderCards(){
 const eq=$('equipment').value;
 const ids=regions[selected].moves.filter(id=>eq==='all'||moves[id].equipment==='bodyweight'||moves[id].equipment===eq);
 $('cards').replaceChildren();
 if(!ids.length){$('cards').textContent='No matching movements in this starter catalog.';return}
 ids.forEach(id=>{const b=document.createElement('button');b.className='card';b.textContent=moves[id].name;const s=document.createElement('small');s.textContent=moves[id].equipment+' · Compare movement';b.append(s);b.onclick=()=>{$('left').value=id;paint();document.querySelector('.compare').scrollIntoView({behavior:'auto'})};$('cards').append(b)});
}
function pose(id,t){
 const m=moves[id],a=m.a.map((v,i)=>v+(m.b[i]-v)*t);
 const rad=v=>v*Math.PI/180;
 const end=(p,len,ang)=>[p[0]+Math.sin(rad(ang))*len,p[1]+Math.cos(rad(ang))*len];
 let hip=[125,102],shoulder=end(hip,42,a[0]+180),head=end(shoulder,15,a[0]+180);
 let knee=end(hip,38,a[1]),ankle=end(knee,35,a[3]),elbow=end(shoulder,27,a[2]),hand=end(elbow,24,a[2]+35);
 if(m.floor){
  if(id==='pushup'||id==='plank'){
   const drop=id==='plank'?15:20*(1-t);
   hip=[130,118+drop];shoulder=[75,110+drop];head=[57,107+drop];
   knee=[163,130+drop];ankle=[205,151];elbow=[87+18*(1-t),146];hand=[74,171];
  }else if(id==='bridge'){
   hip=[125,151-32*t];shoulder=[72,151];head=[54,151];knee=[157,104];ankle=[177,170];
   elbow=[95,158];hand=[115,163];
  }else{
   hip=[127,143];shoulder=[77,141];head=[57,141];knee=[157,150];ankle=[187,163];
   elbow=[92,151-30*t];hand=[81,123-44*t];
  }
 }
 if(m.calf){ankle=[ankle[0],ankle[1]-8*t]}
 const line=(p,q,w,c)=>`<line x1="${p[0]}" y1="${p[1]}" x2="${q[0]}" y2="${q[1]}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;
 const dot=(p,r)=>`<circle cx="${p[0]}" cy="${p[1]}" r="${r}" fill="#ffc3a0" stroke="#8f563c" stroke-width="1.5"/>`;
 return '<path d="M20 180H240" stroke="#765b4c" stroke-width="1.5"/>'+line(hip,knee,11,'#9e654c')+line(knee,ankle,9,'#9e654c')+line(hip,shoulder,14,'#e6a17b')+line(shoulder,head,8,'#e6a17b')+dot(head,10)+line(shoulder,elbow,8,'#bc785a')+line(elbow,hand,7,'#bc785a')+[hip,knee,ankle,shoulder,elbow,hand].map(p=>dot(p,4)).join('');
}
function paint(){for(const [sel,svg,note] of [['left','motionA','noteA'],['right','motionB','noteB']]){const id=$(sel).value;$(svg).innerHTML=pose(id,phase/100);$(note).textContent=moves[id].note}$('phase').value=phase;$('percent').textContent=Math.round(phase)+'%'}
for(const [id,r] of Object.entries(regions)) {
 $('muscle').add(new Option(r.name,id));
 const b=document.createElement('button');b.dataset.id=id;b.textContent=r.name;b.onclick=()=>select(id);$('regionList').append(b);
}
for(const id of ['left','right']) for(const [key,m] of Object.entries(moves)) $(id).add(new Option(m.name,key));
$('left').value='squat';$('right').value='goblet';
$('front').onclick=()=>select('chest');$('back').onclick=()=>select('back');
$('muscle').onchange=()=>select($('muscle').value);$('equipment').onchange=renderCards;
$('left').onchange=$('right').onchange=paint;
$('phase').oninput=()=>{playing=false;$('play').textContent='Play';phase=+$('phase').value;paint()};
$('play').onclick=()=>{playing=!playing;$('play').textContent=playing?'Pause':'Play'};
$('play').textContent=playing?'Pause':'Play';
let start=performance.now();function tick(now){if(playing){phase=(1-Math.cos((now-start)/800))/2*100;paint()}requestAnimationFrame(tick)}
render();paint();requestAnimationFrame(tick);
