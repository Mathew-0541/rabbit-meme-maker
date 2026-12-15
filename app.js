'use strict';
const el=id=>document.getElementById(id);
const canvas=el('art'),ctx=canvas.getContext('2d');
const paths={
  tick:'M5 12l4.5 4.5L19 7', copy:'M9 9h11v12H9z M5 15H3V3h11v2',
  save:'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',reset:'M4 4v6h6M4 10a8 8 0 1 1 1.8 8',
  undo:'M9 4l-6 6 6 6M4 10h10a6 6 0 0 1 6 6v3',redo:'M15 4l6 6-6 6M20 10H10a6 6 0 0 0-6 6v3',
  image:'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2M3 17l5-5 4 4 4-5 5 5M9 8a1.3 1.3 0 1 1-2.6 0 1.3 1.3 0 1 1 2.6 0',
  type:'M4 8V4h16v4M12 4v16M8 20h8', trash:'M3 6h18M5 6l1 15h12l1-15M9 6V3h6v3M10 10v7M14 10v7',
  pointer:'M4 3l6 18 3-7 7-4zM14 14l6 6', upload:'M12 16V3m-5 5 5-5 5 5M3 15v6h18v-6',
  lock:'M6 10h12q2 0 2 2v7q0 2-2 2H6q-2 0-2-2v-7q0-2 2-2M8 10V7a4 4 0 1 1 8 0v3M12 15v2',
  flip:'M12 2v3m0 5v4m0 5v3M8 5v14H2zM16 5v14h6z',
  dots:'M9 6h.1m5.9 0h.1M9 12h.1m5.9 0h.1M9 18h.1m5.9 0h.1'
};
function icon(name) {
  const i=document.createElement('i');
  i.dataset.icon=name; i.setAttribute('aria-hidden','true');
  i.innerHTML='<svg fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="'+(name==='dots'?3:2)+'" viewBox="0 0 24 24"><path d="'+paths[name]+'"/></svg>';
  return i;
}
document.querySelectorAll('i[data-icon]').forEach(i=>i.replaceWith(icon(i.dataset.icon)));
if(/Mac|iPhone|iPad/.test(navigator.platform))el('pasteKey').textContent='⌘ + V';
const tabs=[...document.querySelectorAll('button[role=tab]')];
const ink='#24232d';
const templates={
  rise:{name:'이거 뜬다.',w:1254,h:1254,x:.295,y:.715,sz:72},
  star:{name:'별말씀을!',w:1050,h:738,x:.5,y:.79,sz:58},
  rabbit:{name:'하아?하아???',w:734,h:800,x:.325,y:.35,sz:52}
};
const boxes={left:{x:52,y:38,width:101,height:94},right:{x:420,y:28,width:94,height:120}};
const font='"Malgun Gothic","Apple SD Gothic Neo","Noto Sans CJK KR",sans-serif';
const palette=[ink,'#ffffff','#f25c63','#ffa525','#ffd737','#38c18d','#4089ff','#9a61ec'];
let state, layers, selected, drag=null, timer, copying=false, currentId=0;
const textLayer=(t,value,props={})=>({type:'text',id:++currentId,value,x:t.w*t.x,y:t.h*t.y,angle:0,color:ink,size:t.sz,outline:false,outlineColor:'#ffffff',...props});
function initial(t){
  if(t===templates.star)return ['right','left'].map(side=>textLayer(t,side==='left'?'오늘도\n반짝반짝!':'내가 바로\n오늘의 별!',{side,size:19,dir:'horizontal',color:'#191919'}));
  if(t===templates.rabbit)return [textLayer(t,'지금 뭐라고?')];
  return [];
}
function notify(msg){
  clearTimeout(timer); el('status').textContent=msg;
  timer=setTimeout(()=>el('status').textContent='',3400);
}
// The speech balloon and its original two-line lettering are part of the locked backdrop.
// Outlined lettering keeps the shape and punctuation consistent without installing a font.
function drawLettering(g) {
  g.save();
  g.strokeStyle='#050505';g.fillStyle='#050505';g.lineJoin=g.lineCap='round';g.lineWidth=13;
  g.stroke(new Path2D('M544 84C522 84 522 141 544 141S565 84 544 84Z M581 83V145 M600 86H626V141 M657 83V145 M644 112H657 M539 178H519V195H539 M573 178H553V195H573 M513 211H579 M520 230V241H571 M620 179H594V236H622 M641 176V242 M641 207H653'));
  g.beginPath();g.arc(669,244,6.6,0,Math.PI*2);g.fill();g.restore();
}
function makeBase(t,img){
  const surface=document.createElement('canvas');surface.width=t.w;surface.height=t.h;
  const g=surface.getContext('2d');g.drawImage(img,0,0,t.w,t.h);
  if(t===templates.rise)drawLettering(g);
  t.base=surface;
  const thumb=document.createElement('canvas');thumb.width=80;thumb.height=80;
  const s=Math.min(80/t.w,80/t.h);
  thumb.getContext('2d').drawImage(surface,(80-t.w*s)/2,(80-t.h*s)/2,t.w*s,t.h*s);
  t.thumb=thumb.toDataURL();
}
function activate(k){
  const next=templates[k];if(!next || next===state)return;
  if(state)state.selection=selected?.id;
  state=next;layers=state.layers;drag=null;
  for(const tab of tabs){
    const on=tab.dataset.id===k;
    tab.setAttribute('aria-selected',String(on)); tab.tabIndex=on?0:-1;
  }
  el('editor').setAttribute('aria-labelledby','tab-'+k);
  canvas.width=state.w;canvas.height=state.h;
  canvas.setAttribute('aria-label',state.name+' 미리보기');
  el('dimensions').textContent=state.w+' × '+state.h+' px';
  board.style.setProperty('--ratio',state.w/state.h);
  el('mini').src=state.thumb;
  el('baseName').textContent=state.name+' 배경';
  select(layers.find(i=>i.id===state.selection));
  updateHistory();draw();
}
function snapshot(t){
  return {layers:t.layers.map(({colorCache,...o})=>({...o})),id:t===state?selected?.id:t.selection};
}
function checkpoint(key='',t=state){
  const now=Date.now();
  if(!key || key!==t.key || now-t.time>750){
    t.past.push(snapshot(t));
    if(t.past.length>30)t.past.shift();
  }
  t.key=key;t.time=now;t.future.length=0;updateHistory();
}
function updateHistory(){
  el('undo').disabled=!state.past.length;el('redo').disabled=!state.future.length;
}
function restore(from,to){
  if(!state[from].length)return;
  drag=null;state.key='';state[to].push(snapshot(state));const s=state[from].pop();
  state.layers=layers=s.layers;select(layers.find(i=>i.id===s.id));draw();updateHistory();
}
el('undo').onclick=()=>restore('past','future');
el('redo').onclick=()=>restore('future','past');
el('reset').onclick=()=>{
  checkpoint();drag=null;state.draft=textLayer(state,'');layers=state.layers=initial(state);
  if(state===templates.star)layers.forEach(l=>l.value='');
  select(layers.at(-1));draw();notify('이 짤만 초기화했어요. 실행 취소로 되돌릴 수 있어요.');
};
function metrics(item){
  if(item.side){
    const b=boxes[item.side];return {w:b.width*2,h:b.height*2};
  }
  if(item.type==='image'){
    const w=item.size*canvas.width/100;
    return {w,h:w*item.source.height/item.source.width};
  }
  ctx.font='900 '+item.size+'px '+font;
  const lines=item.value.split('\n'),step=item.size*1.22;
  return {w:Math.max(item.size,...lines.map(line=>ctx.measureText(line).width)),h:lines.length*step,lines,step};
}
function draw(){
  ctx.drawImage(state.base,0,0);const overflow=[];
  for(const item of layers){
    ctx.save();
    if(item.type==='text'){
      ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=item.color;
      ctx.strokeStyle=item.outlineColor;ctx.lineJoin='round';ctx.lineWidth=item.size*.115;
    }
    function write(value,x,y){if(item.outline)ctx.strokeText(value,x,y);ctx.fillText(value,x,y);}
    if(item.side){
      const b=boxes[item.side];ctx.scale(2,2);ctx.font='900 '+item.size+'px '+font;
      const layout=StarLayout.layoutText(item.value,item.size,item.dir,b,v=>ctx.measureText(v).width);
      if(layout.overflow)overflow.push(item.side==='left'?'왼쪽':'오른쪽');
      ctx.beginPath();ctx.rect(b.x,b.y,b.width,b.height);ctx.clip();
      for(const p of layout.items)write(p.text,p.x,p.y);
    }else{
      const m=metrics(item);
      ctx.translate(item.x,item.y);ctx.rotate(item.angle*Math.PI/180);
      ctx.scale((item.sx??1)*(item.flipX?-1:1),(item.sy??1)*(item.flipY?-1:1));
      if(item.type==='image')ctx.drawImage(colorAdjustedImage(item),-m.w/2,-m.h/2,m.w,m.h);
      else m.lines.forEach((line,i)=>write(line,0,-m.h/2+(i+.5)*m.step));
    }
    ctx.restore();
  }
  el('save').disabled=!!overflow.length; el('copyImage').disabled=!!overflow.length||copying;
  el('warning').hidden=!overflow.length;
  el('warning').textContent=overflow.length?overflow.join('과 ')+' 말풍선이 꽉 찼어요. 글자 크기나 문구를 줄여 주세요.':'';
  syncFrame();
}
function list(){
  const nodes=[...layers].reverse().map(item=>{
    const b=document.createElement('button');b.className='layer';
    b.setAttribute('aria-pressed',String(item===selected));
    const label=document.createElement('span');
    label.textContent=(item.side?(item.side==='left'?'왼쪽 · ':'오른쪽 · '):'')+(item.value.replace(/\n/g,' ')||'빈 문구');
    b.append(icon(item.type==='text'?'type':'image'),label);
    b.onclick=()=>select(item);
    const row=document.createElement('div');row.className='layer-row'+(item===selected?' active':'');
    const handle=document.createElement('button');handle.className='layer-handle';
    handle.append(icon('dots'));handle.title='끌거나 위아래 방향키로 순서 변경';
    handle.setAttribute('aria-label',label.textContent+' 순서 변경');
    handle.onpointerdown=e=>startLayerDrag(e,row,item);
    handle.onkeydown=e=>{
      if(!['ArrowUp','ArrowDown'].includes(e.key))return;
      e.preventDefault();
      const index=layers.indexOf(item)+(e.key==='ArrowUp'?1:-1);
      if(index<0||index>=layers.length)return;
      moveLayer(item,index);
      el('layers').children[layers.length-1-index].querySelector('.layer-handle').focus();
    };
    row.append(handle,b);return row;
  });
  el('layers').replaceChildren(...nodes);
}
function moveLayer(item, index) {
  if(layers.indexOf(item)===index)return;
  checkpoint();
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

function reflectRange(id,suffix){
  const input=el(id);
  input.style.setProperty('--fill',100*(input.value-input.min)/(input.max-input.min)+'%');
  el(id+'Value').textContent=input.value+suffix;
}
function showColors(){
  const selectedColor=el('color').value;
  el('colors').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.color===selectedColor)));
  const custom=!palette.includes(selectedColor);
  el('color').parentElement.classList.toggle('on',custom);
  el('color').parentElement.style.setProperty('--custom',custom?selectedColor:'#ffffff');
}
function select(item,showFrame=true){
  selected=item||null;state.selection=selected?.id;
  state.frame=showFrame;
  syncFrame();list();
  const image=item?.type==='image',side=item?.side;
  el('del').disabled=!item||!!side&&!item.value;
  el('del').querySelector('span').textContent=side?'문구 지우기':'선택 삭제';
  el('imageColors').hidden=!image;el('textOptions').hidden=image;
  el('hint').textContent=side?'말풍선을 누르면 해당 대사를 편집할 수 있어요.':
    item?'끌어서 이동 · 모서리로 크기 조절 · 위쪽 원으로 회전':'문구나 이미지를 추가한 뒤 원하는 위치로 끌어 보세요.';
  el('bubbleSwitch').hidden=state!==templates.star;
  el('textLabel').textContent=side?'말풍선 문구':'문구';
  el('count').hidden=state===templates.star;
  el('directionRow').hidden=!side;
  if(image){
    syncColorControls(item);el('removeBg').checked=!!item.clean;
    el('imageSize').value=item.size;reflectRange('imageSize','%');return;
  }
  const data=item||state.draft;
  el('caption').value=data.value;
  el('count').textContent=data.value.length+' / 300';
  el('size').min=side?10:12;el('size').max=side?40:Math.round(state.w*.19);
  el('size').value=data.size;reflectRange('size',' px');
  el('color').value=data.color;showColors();
  el('outline').checked=data.outline;
  el('outlineOptions').hidden=!data.outline;
  el('outlineColor').value=data.outlineColor;
  for(const b of document.querySelectorAll('[data-dir]'))b.setAttribute('aria-pressed',String(b.dataset.dir===data.dir));
  for(const b of document.querySelectorAll('[data-side]'))b.setAttribute('aria-pressed',String(b.dataset.side===side));
}
// Try nearby open space first. The fixed balloon stays above the editable area.
function place(t,item){
  const images=t.layers.filter(o=>!o.side);
  if(!images.length)return;
  const bounds=o=>{
    const m=metrics(o);
    const w=m.w*(o.sx??1)/t.w,h=m.h*(o.sy??1)/t.h;
    const r=o.angle*Math.PI/180,c=Math.abs(Math.cos(r)),s=Math.abs(Math.sin(r));
    return {x:o.x/t.w,y:o.y/t.h,w:w*c+h*s,h:h*c+w*s};
  };
  const rect=bounds(item),others=images.map(bounds);
  const offsets=t===templates.rise?[.715,.51,.905,.43,.815,.615]:
    t===templates.star?[.79,.54,.33,.91,.15]:[.35,.55,.15,.77,.25,.45];
  for(const y of offsets){
    if(y-rect.h/2<.015||y+rect.h/2>.99)continue;
    if(others.every(o=>Math.abs(rect.x-o.x)>(o.w+rect.w)/2+.02||Math.abs(y-o.y)>(o.h+rect.h)/2+.015)){
      item.y=y*t.h;return;
    }
  }
}
function addText(value='문구 입력',focus=true){
  const t=state;checkpoint();
  const n=layers.filter(i=>!i.side&&i.type==='text').length;
  const item={...t.draft,id:++currentId,value,y:t.h*(t.y+(n%3)*(t.y>.5?-.12:.12))};
  place(t,item);layers.push(item);select(item);draw();
  if(focus){el('caption').focus();el('caption').select();}
}
el('addText').onclick=()=>addText();
el('caption').oninput=e=>{
  if(!selected){
    addText(e.target.value,false);
  }else if(selected.type==='text'){
    checkpoint('caption'+selected.id);selected.value=e.target.value;
    state.frame=true;list();draw();
    el('count').textContent=selected.value.length+' / 300';
    el('del').disabled=!!selected.side&&!selected.value;
  }
};
function change(prop,value){
  if(selected)checkpoint(prop+selected.id);
  const target=selected||state.draft;target[prop]=value;
  if(!selected)return;
  draw();
}
el('size').oninput=e=>{change('size',+e.target.value);reflectRange('size',' px');};
el('imageSize').oninput=e=>{change('size',+e.target.value);reflectRange('imageSize','%');};
el('color').oninput=e=>{change('color',e.target.value);showColors();};
el('outline').onchange=e=>{change('outline',e.target.checked);el('outlineOptions').hidden=!e.target.checked;};
el('outlineColor').oninput=e=>change('outlineColor',e.target.value);
palette.forEach((c,i)=>{
  const b=document.createElement('button'); b.dataset.color=c;b.style.backgroundColor=c;
  b.title=['검정','흰색','빨강','주황','노랑','초록','파랑','보라'][i];b.setAttribute('aria-label',b.title);
  if([1,3,4].includes(i))b.className='light';
  b.append(icon('tick')); b.onclick=()=>{el('color').value=c;change('color',c);showColors();};
  el('colors').insertBefore(b,el('color').parentElement);
});
document.querySelectorAll('[data-side]').forEach(b=>b.onclick=()=>{
  select(layers.find(i=>i.side===b.dataset.side));el('caption').focus();
});
document.querySelectorAll('[data-dir]').forEach(b=>b.onclick=()=>{change('dir',b.dataset.dir);select(selected);});
el('flip').onclick=()=>change('flipX',!selected.flipX);
el('del').onclick=()=>{
  if(!selected)return;
  checkpoint();
  if(selected.side){selected.value='';select(selected);}
  else{layers.splice(layers.indexOf(selected),1);select(layers.at(-1));}
  draw();
};
function syncColorControls(item) {
  el('hue').value = item.hue ?? 0;
  el('saturation').value = item.saturation ?? 100;
  reflectRange('hue','°');reflectRange('saturation','%');
  el('hueValue').value = el('hue').value + '°';
  el('saturationValue').value = el('saturation').value + '%';
  el('resetColors').disabled = !item.hue && (item.saturation ?? 100) === 100;
}
let colorFrame = 0;
function setColors(hue, saturation) {
  if (selected?.type !== 'image') return;
  checkpoint('colors'+selected.id);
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
    checkpoint('grip'+selected.id);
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
  canvas.classList.toggle('editable',layers.some(i=>!i.side));
  frame.hidden=!selected||!!selected.side||!state.frame;
  if(frame.hidden)return;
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
      if(item.side){const b=boxes[item.side];return Math.abs(p.x/2-b.x-b.width/2)<=b.width/2+12&&Math.abs(p.y/2-b.y-b.height/2)<=b.height/2+12;}
      const local = turn(p.x-item.x,p.y-item.y,-item.angle*Math.PI/180), m = metrics(item);
      return Math.abs(local.x) <= m.w*(item.sx ?? 1)/2+4 && Math.abs(local.y) <= m.h*(item.sy ?? 1)/2+4;
    });
    canvas.focus({preventScroll:true});select(hit);
    if (!hit) return;
    if(hit.side){el('caption').focus({preventScroll:true});el('caption').select();return;}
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
  if(!d.changed){if(Math.hypot(p.x-d.p.x,p.y-d.p.y)<2)return;checkpoint();d.changed=true;}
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
  const failures=[], t=state;
  for (const file of files) {
    const url=URL.createObjectURL(file);
    try {
      const img=new Image(); img.src=url; await img.decode();
      const surface=document.createElement('canvas'), ratio=Math.min(1,1600/Math.max(img.width,img.height));
      surface.width=Math.max(1,Math.round(img.width*ratio)); surface.height=Math.max(1,Math.round(img.height*ratio));
      surface.getContext('2d').drawImage(img,0,0,surface.width,surface.height);
      const w=Math.min(.44*t.w,.42*t.h*surface.width/surface.height);
      const item={type:'image',id:++currentId,value:file.name||'붙여넣은 이미지',source:surface,size:Math.max(1,w/t.w*100),angle:0,x:t.w*t.x,y:t.h*t.y};
      place(t,item);checkpoint('',t);
      t.layers.push(item);t.selection=item.id;
      if(state===t){select(item);draw();}
    } catch {failures.push(file.name);} finally {URL.revokeObjectURL(url);}
  }
  if(failures.length)notify('이미지를 열 수 없어요. '+failures.join(', '));
}
el('file').onchange=e=>{insert([...e.target.files]);e.target.value='';};
el('addImage').onclick=()=>el('file').click();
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
  el('dropCover').hidden=false;
});
document.addEventListener('dragleave', e => {
  if (!e.relatedTarget) el('dropCover').hidden=true;
});
document.addEventListener('drop', e => {
  el('dropCover').hidden=true;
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

el('removeBg').onchange=e=>{
  checkpoint();selected.clean=e.target.checked?clearBackground(selected.source):null;selected.colorCache=null;draw();
};
function exportPng(){
  cancelAnimationFrame(colorFrame);draw();
  return new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error()),'image/png'));
}
function manual(){
  el('result').src=canvas.toDataURL('image/png');
  el('manual').showModal();
}
el('save').onclick=async()=>{
  const name=state.name.replace(/[?.]/g,'');
  try{
    const url=URL.createObjectURL(await exportPng());
    const a=document.createElement('a');a.href=url;a.download=name+'.png';
    document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
    if(/iPad|iPhone/.test(navigator.userAgent))manual();
    else notify('PNG 파일을 만들었어요.');
  }catch{manual();}
};
el('copyImage').onclick=async()=>{
  if(!navigator.clipboard?.write||typeof ClipboardItem==='undefined'){manual();return;}
  copying=true;el('copyImage').disabled=true;
  try{
    await navigator.clipboard.write([new ClipboardItem({'image/png':exportPng()})]);
    notify('이미지를 복사했어요. 원하는 곳에 붙여넣으세요.');
  }catch{manual();}finally{copying=false;el('copyImage').disabled=el('save').disabled;}
};
document.addEventListener('keydown',e=>{
  if(!state||e.isComposing||el('manual').open)return;
  const entry=e.target.closest('textarea,input');
  if(entry&&e.key!=='Escape')return;
  if((e.metaKey||e.ctrlKey)&&['z','y'].includes(e.key.toLowerCase())){
    e.preventDefault();el(e.shiftKey||e.key.toLowerCase()==='y'?'redo':'undo').click();return;
  }
  if(e.key==='Escape'){e.target.blur();select(null);return;}
  if(!selected)return;
  if(['Delete','Backspace'].includes(e.key)){e.preventDefault();el('del').click();return;}
  if(e.target!==canvas||selected.side)return;
  const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
  if(delta){
    e.preventDefault();checkpoint('move'+selected.id);
    selected.x=Math.max(0,Math.min(state.w,selected.x+delta[0]*(e.shiftKey?10:1)));
    selected.y=Math.max(0,Math.min(state.h,selected.y+delta[1]*(e.shiftKey?10:1)));draw();
  }
});
function route(){
  const hash=location.hash.slice(1);
  activate(Object.hasOwn(templates,hash)?hash:'rise');
}
async function init(){
  await Promise.all(tabs.map(async tab=>{
    const t=templates[tab.dataset.id], img=tab.querySelector('img');
    await img.decode();makeBase(t,img);
    t.layers=initial(t);t.selection=t.layers.at(-1)?.id;
    t.draft=textLayer(t,'');t.past=[];t.future=[];
  }));
  tabs.forEach((tab,i)=>{
    tab.onclick=()=>{
      const k=tab.dataset.id;
      if(location.hash!=='#'+k)location.hash=k;
      activate(k);
    };
    tab.onkeydown=e=>{
      const next={ArrowRight:(i+1)%3,ArrowLeft:(i+2)%3,Home:0,End:2}[e.key];
      if(next!==undefined){e.preventDefault();tabs[next].focus();tabs[next].click();}
    };
  });
  window.addEventListener('hashchange',route);route();
}
init().catch(error=>{console.error(error);el('status').textContent='배경을 불러오지 못했어요. 페이지를 새로고침해 주세요.';});
