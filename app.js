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
    target.scale(item.sx ?? 1, item.sy ?? 1);
    if (item.type === 'image') {
      target.scale(item.flipX ? -1 : 1, item.flipY ? -1 : 1);
      target.drawImage(colorAdjustedImage(item), -m.w/2, -m.h/2, m.w, m.h);
    } else {
      target.font = ctx.font;
      target.textAlign = 'center';
      target.textBaseline = 'middle';
      target.fillStyle = item.color;
      target.strokeStyle = item.outlineColor ?? '#ffffff';
      target.lineWidth = m.step / 10;
      target.lineJoin = 'round';
      m.lines.forEach((line,i) => {
        const y = -m.h/2 + (i+.5)*m.step;
        if (item.outline) target.strokeText(line, 0, y);
        target.fillText(line, 0, y);
      });
    }
    target.restore();
  }
  syncFrame();
}
function list() {
  el('layers').replaceChildren(...[...layers].reverse().map(item => {
    const b = document.createElement('button');
    b.className = 'layer' + (selected === item ? ' active' : '');
    b.setAttribute('aria-pressed', String(selected === item));
    b.textContent = (item.type === 'text' ? 'Ｔ　' : '▧　') + (item.value || '빈 문구');
    b.onclick = () => select(item);
    const row = document.createElement('div');
    row.className = 'layer-row';
    const handle = document.createElement('button');
    handle.className = 'layer-handle';
    handle.textContent = '⠿';
    handle.title = '끌거나 위아래 방향키로 순서 변경';
    handle.setAttribute('aria-label', (item.value || '빈 문구') + ' 순서 변경');
    handle.onpointerdown = e => startLayerDrag(e, row, item);
    handle.onkeydown = e => {
      if (!['ArrowUp','ArrowDown'].includes(e.key)) return;
      e.preventDefault();
      const index = layers.indexOf(item) + (e.key === 'ArrowUp' ? 1 : -1);
      if (index < 0 || index >= layers.length) return;
      moveLayer(item, index);
      el('layers').children[layers.length-1-index].querySelector('.layer-handle').focus();
    };
    row.append(handle, b);
    return row;
  }));
}
function moveLayer(item, index) {
  layers.splice(layers.indexOf(item), 1);
  layers.splice(index, 0, item);
  select(item);
  draw();
}
function startLayerDrag(e, row, item) {
  if (!e.isPrimary || e.button !== 0) return;
  const handle = e.currentTarget;
  const container = el('layers');
  const rows = [...container.children].filter(other => other !== row);
  function insertionIndex(event) {
    const bounds = container.getBoundingClientRect();
    if (event.clientX < bounds.left-12 || event.clientX > bounds.right+12 ||
        event.clientY < bounds.top-24 || event.clientY > bounds.bottom+24) return -1;
    return rows.filter(other => {
      const r = other.getBoundingClientRect();
      return event.clientY >= r.top + r.height/2;
    }).length;
  }
  function clearMarkers() {
    for (const other of rows) other.classList.remove('insert-before','insert-after');
  }
  row.classList.add('reordering');
  handle.setPointerCapture(e.pointerId);
  handle.onpointermove = event => {
    if (event.pointerId !== e.pointerId) return;
    clearMarkers();
    const index = insertionIndex(event);
    if (index < 0 || !rows.length) return;
    if (index === rows.length) rows.at(-1).classList.add('insert-after');
    else rows[index].classList.add('insert-before');
  };
  function finish(event) {
    if (event.pointerId !== e.pointerId) return;
    clearMarkers();
    row.classList.remove('reordering');
    handle.onpointerup = handle.onpointermove = handle.onlostpointercapture = null;
    const index = insertionIndex(event);
    if (event.type === 'pointerup' && index >= 0 && row.isConnected)
      moveLayer(item, rows.length-index);
  }
  handle.onpointerup = handle.onlostpointercapture = finish;
}
function select(item) {
  selected = item;
  syncFrame();
  list();
  el('properties').hidden = !item;
  el('del').disabled = !item;
  if (!item) return;
  const isText = item.type === 'text';
  el('textOptions').hidden = !isText;
  el('imageColors').hidden = isText;
  if (!isText) syncColorControls(item);
  el('removeBgRow').hidden = isText;
  el('removeBg').checked = !!item.clean;
  if (isText) {
    el('outline').checked = !!item.outline;
    el('outlineOptions').hidden = !item.outline;
    el('outlineColor').value = item.outlineColor ?? '#ffffff';
    el('outlineHex').value = el('outlineColor').value.toUpperCase();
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
  el('copyImage').disabled = false;
};
base.src = templateURL;
el('addText').onclick = () => {addText(); el('caption').focus(); el('caption').select();};
el('caption').oninput = e => { selected.value = e.target.value; list(); draw(); };
el('color').oninput = e => { selected.color = e.target.value; el('hex').value = selected.color.toUpperCase(); draw(); };
el('outline').onchange = e => {
  selected.outline = e.target.checked;
  el('outlineOptions').hidden = !selected.outline;
  draw();
};
el('outlineColor').oninput = e => {
  selected.outlineColor = e.target.value;
  el('outlineHex').value = selected.outlineColor.toUpperCase();
  draw();
};
el('del').onclick = () => {layers.splice(layers.indexOf(selected),1); select(layers.at(-1)); draw();};
function syncColorControls(item) {
  el('hue').value = item.hue ?? 0;
  el('saturation').value = item.saturation ?? 100;
  el('hueValue').value = el('hue').value + '°';
  el('saturationValue').value = el('saturation').value + '%';
  el('resetColors').disabled = !item.hue && (item.saturation ?? 100) === 100;
}
let colorFrame = 0;
function setColors(hue, saturation) {
  if (selected?.type !== 'image') return;
  selected.hue = hue;
  selected.saturation = saturation;
  selected.colorCache = null;
  syncColorControls(selected);
  cancelAnimationFrame(colorFrame);
  colorFrame = requestAnimationFrame(() => draw());
}
for (const id of ['hue', 'saturation']) {
  el(id).oninput = () => setColors(Number(el('hue').value), Number(el('saturation').value));
}
el('resetColors').onclick = () => setColors(0, 100);

function colorAdjustedImage(item) {
  const source = item.clean || item.source;
  const saturation = (item.saturation ?? 100) / 100;
  if (!item.hue && saturation === 1) return source;
  if (item.colorCache?.source === source) return item.colorCache.surface;
  const surface = document.createElement('canvas');
  surface.width = source.width;
  surface.height = source.height;
  const g = surface.getContext('2d');
  if ('filter' in g) {
    g.filter = 'hue-rotate(' + (item.hue || 0) + 'deg) saturate(' + saturation + ')';
    g.drawImage(source, 0, 0);
  } else {
    // Rotate hue around luminance using the CSS hue-rotate coefficients.
    const angle = (item.hue || 0) * Math.PI / 180;
    const c = Math.cos(angle), s = Math.sin(angle);
    const pixels = source.getContext('2d').getImageData(0, 0, source.width, source.height);
    const d = pixels.data;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i], green = d[i+1], b = d[i+2];
      const luma = .213*r + .715*green + .072*b;
      d[i] = luma + saturation*(c*(r-luma) + s*(b-luma));
      d[i+1] = luma + saturation*(c*(green-luma) + s*(.143*r+.14*green-.283*b));
      d[i+2] = luma + saturation*(c*(b-luma) + s*(luma-r));
    }
    g.putImageData(pixels, 0, 0);
  }
  item.colorCache = { source, surface };
  return surface;
}
function point(e) {
  const r = canvas.getBoundingClientRect();
  return {x:(e.clientX-r.left)*canvas.width/r.width,y:(e.clientY-r.top)*canvas.height/r.height};
}
const board = el('board'), frame = el('frame');
const axes = [[-1,-1],[0,-1],[1,-1],[-1,0],[1,0],[-1,1],[0,1],[1,1]];
const cursors = ['ew-resize','nwse-resize','ns-resize','nesw-resize'];
for (const [x,y] of [...axes,[0,-2]]) {
  const grip = document.createElement('button');
  const rotate = y === -2;
  grip.className = 'grip';
  grip.dataset.mode = rotate ? 'rotate' : 'resize';
  grip.dataset.x = x;
  grip.dataset.y = y;
  grip.setAttribute('aria-label', rotate ? '회전' : [y<0?'위':y>0?'아래':'',x<0?'왼쪽':x>0?'오른쪽':'','크기 조절'].filter(Boolean).join(' '));
  if (!rotate) {
    grip.style.left = (x+1)*50+'%';
    grip.style.top = (y+1)*50+'%';
  }
  grip.onkeydown = e => {
    if (!selected || !['ArrowUp','ArrowRight','ArrowDown','ArrowLeft'].includes(e.key)) return;
    e.preventDefault();
    const sign = ['ArrowUp','ArrowRight'].includes(e.key) ? 1 : -1;
    if (rotate) selected.angle += sign * (e.shiftKey ? 15 : 1);
    else {
      const factor = 1.05 ** sign;
      if (x) selected.sx = limit((selected.sx ?? 1)*factor);
      if (y) selected.sy = limit((selected.sy ?? 1)*factor);
    }
    draw();
  };
  if (!rotate && x && y) {
    const zone = document.createElement('span');
    zone.className = 'corner-rotate';
    zone.dataset.mode = 'rotate';
    zone.setAttribute('aria-hidden','true');
    zone.style.left = grip.style.left;
    zone.style.top = grip.style.top;
    zone.style.transform = 'translate(-50%, -50%) scale(' + x + ',' + y + ')';
    frame.append(zone);
  }
  frame.append(grip);
}
function syncFrame() {
  frame.hidden = !selected;
  if (!selected) return;
  const {w,h} = metrics(selected);
  frame.style.left = selected.x / canvas.width * 100 + '%';
  frame.style.top = selected.y / canvas.height * 100 + '%';
  frame.style.width = w * (selected.sx ?? 1) / canvas.width * 100 + '%';
  frame.style.height = h * (selected.sy ?? 1) / canvas.height * 100 + '%';
  frame.style.transform = 'translate(-50%,-50%) rotate(' + selected.angle + 'deg)';
  for (const grip of frame.children) {
    if (grip.dataset.mode === 'rotate') continue;
    const angle = selected.angle + Math.atan2(+grip.dataset.y,+grip.dataset.x)*180/Math.PI;
    grip.style.cursor = cursors[(Math.round(angle/45)%4+4)%4];
  }
}
function turn(x,y,a) {
  return {x:x*Math.cos(a)-y*Math.sin(a), y:x*Math.sin(a)+y*Math.cos(a)};
}
const limit = value => Math.max(.06,Math.min(15,value));
board.onpointerdown = e => {
  if (e.button !== 0 || drag) return;
  const p = point(e), grip = e.target.closest('[data-mode]');
  if (!grip) {
    const hit = [...layers].reverse().find(item => {
      const local = turn(p.x-item.x,p.y-item.y,-item.angle*Math.PI/180), m = metrics(item);
      return Math.abs(local.x) <= m.w*(item.sx ?? 1)/2+4 && Math.abs(local.y) <= m.h*(item.sy ?? 1)/2+4;
    });
    select(hit);
    if (!hit) return;
  }
  const item = selected;
  drag = {item,id:e.pointerId,mode:grip?.dataset.mode ?? 'move',p,x:item.x,y:item.y,
    sx:item.sx ?? 1,sy:item.sy ?? 1,angle:item.angle*Math.PI/180,
    flipX:!!item.flipX,flipY:!!item.flipY,
    hx:Number(grip?.dataset.x),hy:Number(grip?.dataset.y),...metrics(item)};
  board.setPointerCapture(e.pointerId);
  e.preventDefault();
};
board.onpointermove = e => {
  if (!drag || drag.id !== e.pointerId) return;
  const d=drag, item=d.item, p=point(e);
  if (d.mode === 'move') {
    item.x=Math.max(0,Math.min(canvas.width,d.x+p.x-d.p.x));
    item.y=Math.max(0,Math.min(canvas.height,d.y+p.y-d.p.y));
  } else if (d.mode === 'rotate') {
    const delta=Math.atan2(p.y-d.y,p.x-d.x)-Math.atan2(d.p.y-d.y,d.p.x-d.x);
    const degrees=(d.angle+delta)*180/Math.PI;
    item.angle=e.shiftKey ? Math.round(degrees/15)*15 : degrees;
  } else {
    const local=turn(p.x-d.p.x,p.y-d.p.y,-d.angle);
    const vx=d.hx*d.w*d.sx, vy=d.hy*d.h*d.sy;
    const widthRatio = vx ? 1 + local.x/vx : 1;
    const heightRatio = vy ? 1 + local.y/vy : 1;
    const crossX = item.type === 'image' && widthRatio < 0;
    const crossY = item.type === 'image' && heightRatio < 0;
    const signedX = crossX ? -widthRatio : widthRatio;
    const signedY = crossY ? -heightRatio : heightRatio;
    let factor=(signedX*vx*vx+signedY*vy*vy)/(vx*vx+vy*vy);
    if (item.type === 'image') {
      item.flipX = d.flipX !== crossX;
      item.flipY = d.flipY !== crossY;
    }
    const scales=[...(d.hx?[d.sx]:[]),...(d.hy?[d.sy]:[])];
    factor=Math.max(.06/Math.min(...scales),Math.min(15/Math.max(...scales),factor));
    item.sx=d.hx ? d.sx*factor : d.sx;
    item.sy=d.hy ? d.sy*factor : d.sy;
    // Keep the opposite grip anchored even when the dragged grip crosses it.
    const spanX = crossX ? -item.sx : item.sx;
    const spanY = crossY ? -item.sy : item.sy;
    const offset=turn(d.hx*d.w*(spanX-d.sx)/2,d.hy*d.h*(spanY-d.sy)/2,d.angle);
    item.x=d.x+offset.x;
    item.y=d.y+offset.y;
  }
  draw();
};
board.onlostpointercapture = () => {drag=null;};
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
document.addEventListener('paste', e => {
  const data = e.clipboardData;
  if (!data) return;
  let images = [...data.files].filter(file => file.type.startsWith('image/'));
  if (!images.length) {
    images = [...data.items]
      .filter(item => item.kind === 'file' && item.type.startsWith('image/'))
      .map(item => item.getAsFile())
      .filter(Boolean);
  }
  if (!images.length) return;
  e.preventDefault();
  insert(images);
});
document.addEventListener('dragover', e => {
  if (!e.dataTransfer.types.includes('Files')) return;
  e.preventDefault();
  e.dataTransfer.dropEffect = 'copy';
  el('stage').classList.add('over');
});
document.addEventListener('dragleave', e => {
  if (!e.relatedTarget) el('stage').classList.remove('over');
});
document.addEventListener('drop', e => {
  el('stage').classList.remove('over');
  if (!e.dataTransfer.files.length) return;
  e.preventDefault();
  insert([...e.dataTransfer.files]);
});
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
function exportPng() {
  cancelAnimationFrame(colorFrame);
  draw();
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('PNG 변환 실패')), 'image/png');
  });
}
el('save').onclick = async () => {
  try {
    const url = URL.createObjectURL(await exportPng());
    const link = document.createElement('a');
    link.href = url;
    link.download = '토끼짤.png';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  } catch {
    el('status').textContent = 'PNG를 저장할 수 없습니다.';
  }
};
let copyNoticeTimer;
function showCopyNotice(message) {
  clearTimeout(copyNoticeTimer);
  el('copyStatus').textContent = message;
  copyNoticeTimer = setTimeout(() => { el('copyStatus').textContent = ''; }, 6000);
}
el('copyImage').onclick = async () => {
  if (!navigator.clipboard?.write || typeof ClipboardItem === 'undefined') {
    showCopyNotice('이 브라우저에서는 이미지 복사를 지원하지 않아요. PNG 저장을 이용해 주세요.');
    return;
  }
  const button = el('copyImage');
  button.disabled = true;
  try {
    // Start the clipboard write during the click, before PNG encoding completes.
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': exportPng() })]);
    showCopyNotice('이미지를 복사했어요. 원하는 곳에 붙여넣으세요.');
  } catch (error) {
    showCopyNotice(error.name === 'NotAllowedError'
      ? '브라우저에서 클립보드 접근을 허용한 뒤 다시 눌러 주세요.'
      : '이미지를 복사하지 못했어요. 다시 시도해 주세요.');
  } finally {
    button.disabled = false;
  }
};
