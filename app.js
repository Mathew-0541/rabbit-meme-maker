'use strict';
const el = id => document.getElementById(id);
const canvas = el('art'), ctx = canvas.getContext('2d');
const base = new Image(), layers = [];
let selected = null, drag = null;
const scale = 2;
function metrics(item) {
  if (item.type === 'image') {
    const w = canvas.width * .48 * item.size / 100;
    return { w, h: w * item.source.height / item.source.width };
  }
  const font = item.size * scale;
  ctx.font = '900 ' + font + 'px "Malgun Gothic", sans-serif';
  const lines = item.value.split('\n'), step = font * 1.2;
  return {w: Math.max(font, ...lines.map(line => ctx.measureText(line).width)), h: lines.length * step, lines, step};
}
function draw(target = ctx) {
  target.drawImage(base, 0, 0, canvas.width, canvas.height);
  for (const item of layers) {
    const m = metrics(item);
    target.save();
    target.translate(item.x, item.y);
    target.rotate(item.angle * Math.PI / 180);
    if (item.type === 'image') {
      target.drawImage(item.clean || item.source, -m.w/2, -m.h/2, m.w, m.h);
    } else {
      target.font = ctx.font;
      target.textAlign = 'center';
      target.textBaseline = 'middle';
      target.fillStyle = item.color;
      m.lines.forEach((line,i) => target.fillText(line, 0, -m.h/2 + (i+.5)*m.step));
    }
    target.restore();
  }
}
function list() {
  el('layers').replaceChildren(...[...layers].reverse().map(item => {
    const b = document.createElement('button');
    b.className = 'layer' + (selected === item ? ' active' : '');
    b.setAttribute('aria-pressed', String(selected === item));
    b.textContent = (item.type === 'text' ? 'Ｔ　' : '▧　') + (item.value || '빈 문구');
    b.onclick = () => select(item);
    return b;
  }));
}
function select(item) {
  selected = item;
  list();
  el('properties').hidden = !item;
  el('del').disabled = !item;
  if (!item) return;
  const isText = item.type === 'text';
  el('textOptions').hidden = !isText;
  el('removeBgRow').hidden = isText;
  el('removeBg').checked = !!item.clean;
  el('size').max = isText ? 120 : 300;
  el('size').value = item.size;
  el('rotation').value = item.angle;
  el('angleOut').value = item.angle + '°';
  el('sizeOut').value = item.size + (isText ? ' px' : '%');
  if (isText) {
    el('caption').value = item.value;
    el('color').value = item.color;
    el('hex').value = item.color.toUpperCase();
  }
}
function addText(value = '문구 입력') {
  const item = {type:'text', value, x:canvas.width*.34, y:canvas.height*.35, size:26, angle:0, color:'#262129'};
  layers.push(item);
  select(item);
  draw();
}
base.onload = () => {
  canvas.width = base.width * scale;
  canvas.height = base.height * scale;
  el('dimensions').textContent = canvas.width + ' × ' + canvas.height + ' px';
  addText('지금 뭐라고?');
  el('save').disabled = false;
};
base.src = templateURL;
el('addText').onclick = () => {addText(); el('caption').focus(); el('caption').select();};
el('caption').oninput = e => { selected.value = e.target.value; list(); draw(); };
el('color').oninput = e => { selected.color = e.target.value; el('hex').value = selected.color.toUpperCase(); draw(); };
for (const [id,key] of [['size','size'],['rotation','angle']]) {
  el(id).oninput = e => {selected[key] = Number(e.target.value); select(selected); draw();};
}
el('del').onclick = () => {layers.splice(layers.indexOf(selected),1); select(layers.at(-1)); draw();};
function point(e) {
  const r = canvas.getBoundingClientRect();
  return {x:(e.clientX-r.left)*canvas.width/r.width,y:(e.clientY-r.top)*canvas.height/r.height};
}
canvas.onpointerdown = e => {
  const p = point(e);
  const hit = [...layers].reverse().find(item => {
    const dx=p.x-item.x, dy=p.y-item.y, a=item.angle*Math.PI/180, m=metrics(item);
    return Math.abs(dx*Math.cos(a)+dy*Math.sin(a)) <= m.w/2+5 && Math.abs(dy*Math.cos(a)-dx*Math.sin(a)) <= m.h/2+5;
  });
  if (hit) { select(hit); drag={x:p.x-hit.x,y:p.y-hit.y,id:e.pointerId}; canvas.setPointerCapture(e.pointerId); }
};
canvas.onpointermove = e => {
  if (drag?.id !== e.pointerId) return;
  const p=point(e);
  selected.x=Math.max(0,Math.min(canvas.width,p.x-drag.x));
  selected.y=Math.max(0,Math.min(canvas.height,p.y-drag.y)); draw();
};
canvas.onlostpointercapture = () => {drag=null;};
async function insert(files) {
  const failures=[];
  for (const file of files) {
    const url=URL.createObjectURL(file);
    try {
      const img=new Image(); img.src=url; await img.decode();
      const surface=document.createElement('canvas'), ratio=Math.min(1,1600/Math.max(img.width,img.height));
      surface.width=Math.max(1,Math.round(img.width*ratio)); surface.height=Math.max(1,Math.round(img.height*ratio));
      surface.getContext('2d').drawImage(img,0,0,surface.width,surface.height);
      const item={type:'image',value:file.name,source:surface,size:100,angle:0,x:canvas.width/2,y:canvas.height/2};
      layers.push(item); select(item); draw();
    } catch {failures.push(file.name);} finally {URL.revokeObjectURL(url);}
  }
  el('status').textContent=failures.length ? '이미지를 열 수 없습니다 · '+failures.join(', ') : '';
}
el('file').onchange = e => {insert([...e.target.files]); e.target.value='';};
for (const id of ['drop','addImage']) el(id).onclick=()=>el('file').click();
for (const id of ['drop','stage']) {
  const zone=el(id);
  zone.ondragover=e=>{e.preventDefault();zone.classList.add('over');};
  zone.ondragleave=()=>zone.classList.remove('over');
  zone.ondrop=e=>{e.preventDefault();zone.classList.remove('over');insert([...e.dataTransfer.files]);};
}
function clearBackground(src) {
  const out=document.createElement('canvas'), w=out.width=src.width, h=out.height=src.height;
  const g=out.getContext('2d'); g.drawImage(src,0,0);
  const pixels=g.getImageData(0,0,w,h), d=pixels.data, bins=new Map(), edges=[];
  function edge(p) {
    edges.push(p); const i=p*4;
    if(d[i+3]<20) return;
    const key=(d[i]>>4)*256+(d[i+1]>>4)*16+(d[i+2]>>4);
    const bin=bins.get(key)||[0,0,0,0];
    bin[0]++; for(let k=0;k<3;k++) bin[k+1]+=d[i+k];
    bins.set(key,bin);
  }
  for(let x=0;x<w;x++){edge(x);edge((h-1)*w+x);}
  for(let y=1;y<h-1;y++){edge(y*w);edge(y*w+w-1);}
  const top=[...bins.values()].sort((a,b)=>b[0]-a[0])[0];
  if(!top) return out;
  const rgb=top.slice(1).map(v=>v/top[0]), seen=new Uint8Array(w*h), queue=new Int32Array(w*h);
  let head=0,tail=0;
  function visit(p){
    if(seen[p]) return;
    seen[p]=1; const i=p*4;
    if(d[i+3]>20 && Math.max(Math.abs(d[i]-rgb[0]),Math.abs(d[i+1]-rgb[1]),Math.abs(d[i+2]-rgb[2]))>42) return;
    d[i+3]=0; queue[tail++]=p;
  }
  edges.forEach(visit);
  while(head<tail){
    const p=queue[head++],x=p%w;
    if(x>0) visit(p-1);
    if(x<w-1) visit(p+1);
    if(p>=w) visit(p-w);
    if(p+w<w*h) visit(p+w);
  }
  g.putImageData(pixels,0,0); return out;
}
el('removeBg').onchange=e=>{selected.clean=e.target.checked?clearBackground(selected.source):null;draw();};
el('save').onclick=()=>canvas.toBlob(blob=>{
  if(!blob){el('status').textContent='PNG를 저장할 수 없습니다.';return;}
  const a=document.createElement('a'),url=URL.createObjectURL(blob);
  a.href=url;a.download='토끼짤.png';a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);
},'image/png');
