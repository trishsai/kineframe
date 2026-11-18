// Two keyed, connected poses for each study. Coordinates share a fixed 260×200 stage.
// Every limb is drawn between joints so the figure cannot tear apart mid-rep.
const standing = {head:[132,31], neck:[131,48], shoulder:[128,60], elbow:[137,89], hand:[139,116], hip:[127,112], knee:[131,148], ankle:[132,179]};
const P = {
 squat:[{...standing},{head:[145,53],neck:[139,66],shoulder:[140,76],elbow:[157,100],hand:[161,119],hip:[116,123],knee:[151,143],ankle:[135,179]}],
 goblet:[{...standing,elbow:[146,83],hand:[147,97]},{head:[145,53],neck:[139,66],shoulder:[140,76],elbow:[151,91],hand:[147,103],hip:[116,123],knee:[151,143],ankle:[135,179]}],
 hinge:[{...standing},{head:[177,79],neck:[166,84],shoulder:[155,85],elbow:[162,111],hand:[171,134],hip:[119,115],knee:[131,148],ankle:[132,179]}],
 row:[{head:[177,79],neck:[166,84],shoulder:[155,85],elbow:[177,109],hand:[181,139],hip:[119,115],knee:[131,148],ankle:[132,179]},{head:[177,79],neck:[166,84],shoulder:[155,85],elbow:[148,103],hand:[129,105],hip:[119,115],knee:[131,148],ankle:[132,179]}],
 lateral:[{...standing},{...standing,elbow:[160,69],hand:[184,59]}],
 press:[{...standing,elbow:[146,80],hand:[140,66]},{...standing,elbow:[137,42],hand:[142,16]}],
 curl:[{...standing},{...standing,elbow:[137,89],hand:[145,70]}],
 calf:[{...standing},{...standing,head:[132,23],neck:[131,40],shoulder:[128,52],elbow:[137,81],hand:[139,108],hip:[127,104],knee:[131,140],ankle:[132,171]}],
 pushup:[{head:[51,98],neck:[67,102],shoulder:[78,105],elbow:[89,141],hand:[76,174],hip:[140,105],knee:[180,116],ankle:[218,171]},{head:[52,123],neck:[67,126],shoulder:[78,129],elbow:[88,151],hand:[76,174],hip:[140,129],knee:[181,139],ankle:[218,171]}],
 plank:[{head:[51,103],neck:[67,106],shoulder:[78,109],elbow:[89,145],hand:[76,174],hip:[140,109],knee:[180,121],ankle:[218,171]}],
 bridge:[{head:[52,151],neck:[69,153],shoulder:[79,155],elbow:[96,163],hand:[111,172],hip:[133,153],knee:[171,112],ankle:[187,175]},{head:[52,151],neck:[69,153],shoulder:[79,155],elbow:[96,163],hand:[111,172],hip:[133,121],knee:[171,112],ankle:[187,175]}],
 dbpress:[{head:[52,150],neck:[69,151],shoulder:[79,150],elbow:[104,130],hand:[115,111],hip:[136,151],knee:[167,121],ankle:[186,175]},{head:[52,150],neck:[69,151],shoulder:[79,150],elbow:[104,102],hand:[115,63],hip:[136,151],knee:[167,121],ankle:[186,175]}],
 bench:[{head:[52,139],neck:[69,140],shoulder:[79,140],elbow:[104,118],hand:[116,100],hip:[136,141],knee:[167,115],ankle:[186,175]},{head:[52,139],neck:[69,140],shoulder:[79,140],elbow:[106,91],hand:[116,55],hip:[136,141],knee:[167,115],ankle:[186,175]}]
};
const round=n=>Math.round(n*10)/10;
const mix=(a,b,t)=>[round(a[0]+(b[0]-a[0])*t),round(a[1]+(b[1]-a[1])*t)];
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function bend(a,b,guide,l1,l2){
 const dx=b[0]-a[0],dy=b[1]-a[1],d=Math.max(.001,Math.hypot(dx,dy));
 const reach=Math.min(d,l1+l2-.001),u=[dx/d,dy/d],along=(l1*l1-l2*l2+reach*reach)/(2*reach),height=Math.sqrt(Math.max(0,l1*l1-along*along));
 const x=a[0]+u[0]*along,y=a[1]+u[1]*along,c1=[x-u[1]*height,y+u[0]*height],c2=[x+u[1]*height,y-u[0]*height];
 return (distance(c1,guide)<distance(c2,guide)?c1:c2).map(round);
}
export function joints(id,t){
 const [a,b=a]=P[id]||P.squat;
 const j=Object.fromEntries(Object.keys(a).map(k=>[k,mix(a[k],b[k],t)]));
 const legA=Math.max(distance(a.hip,a.knee),distance(b.hip,b.knee)),legB=Math.max(distance(a.knee,a.ankle),distance(b.knee,b.ankle));
 const armA=Math.max(distance(a.shoulder,a.elbow),distance(b.shoulder,b.elbow)),armB=Math.max(distance(a.elbow,a.hand),distance(b.elbow,b.hand));
 j.knee=['pushup','plank'].includes(id)?mix(j.hip,j.ankle,.52):bend(j.hip,j.ankle,j.knee,legA,legB);
 j.elbow=bend(j.shoulder,j.hand,j.elbow,armA,armB);
 return j;
}
const seg=(a,b,w,shade='url(#limb)')=>`<path d="M${a.join(' ')} L${b.join(' ')}" fill="none" stroke="${shade}" stroke-width="${w}" stroke-linecap="round"/>`;
const circle=(p,r,fill='url(#skin)')=>`<circle cx="${p[0]}" cy="${p[1]}" r="${r}" fill="${fill}"/>`;
export function figure(id,t){const j=joints(id,t),floor=['pushup','plank','bridge','dbpress','bench'].includes(id),equipment=id==='bench'||id==='dbpress'||id==='goblet'||id==='curl'||id==='lateral'||id==='press'||id==='row';
 const [h,n,s,e,w,p,k,a]=['head','neck','shoulder','elbow','hand','hip','knee','ankle'].map(x=>j[x]);
 const backLeg={knee:[k[0]-10,k[1]+3],ankle:[a[0]-12,a[1]]};
 const backArm={elbow:[e[0]-10,e[1]+3],hand:[w[0]-10,w[1]+4]};
 let svg=`<defs><linearGradient id="skin" x2="1" y2="1"><stop stop-color="#e2b19b"/><stop offset="1" stop-color="#b97d70"/></linearGradient><linearGradient id="limb" x2="1" y2="1"><stop stop-color="#d9a895"/><stop offset="1" stop-color="#a96e64"/></linearGradient><linearGradient id="torso" x2="1" y2="1"><stop stop-color="#d7e7e1"/><stop offset="1" stop-color="#91b8b0"/></linearGradient></defs>`;
 svg+=`<path d="M18 183H242" stroke="#91a5a3" stroke-opacity=".4" stroke-width="1.2"/>`;
 if(id==='bench')svg+=`<path d="M46 151H151M60 151V180M148 151V180" stroke="#566b69" stroke-width="7" stroke-linecap="round"/>`;
 if(id==='dbpress')svg+=`<path d="M42 175H191" stroke="#d3dcd7" stroke-opacity=".5" stroke-width="2"/>`;
 svg+=seg(p,backLeg.knee,20,'#8f6761')+seg(backLeg.knee,backLeg.ankle,13,'#8f6761')+seg(s,backArm.elbow,15,'#9d7770')+seg(backArm.elbow,backArm.hand,10,'#9d7770');
 svg+=seg(p,k,24)+circle(k,10)+seg(k,a,15)+seg(a,[a[0]+(floor?13:14),a[1]+2],8,'#475e5b');
 svg+=seg(p,s,31,'#b4d4c9')+circle(p,13,'#a6c6bd')+circle(s,15,'#c4dcd3');
 svg+=seg(s,n,10)+seg(n,h,9)+circle(h,14)+`<path d="M${h[0]+5} ${h[1]-2} l5 1" stroke="#6f554f" stroke-width="1.4" stroke-linecap="round"/>`;
 svg+=seg(s,e,16)+circle(e,7)+seg(e,w,11)+circle(w,6);
 if(equipment){if(id==='bench')svg+=`<path d="M${w[0]-30} ${w[1]-3}h60" stroke="#435956" stroke-width="5" stroke-linecap="round"/><path d="M${w[0]-25} ${w[1]-12}v18M${w[0]+25} ${w[1]-12}v18" stroke="#435956" stroke-width="9"/>`;else svg+=`<rect x="${w[0]-7}" y="${w[1]-7}" width="14" height="14" rx="3" fill="#526864" stroke="#dae6df" stroke-width="1"/>`}
 return svg;
}
