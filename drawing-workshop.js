/* C4.5.36.4.14 | Background convert/clear and exact background placement. */
(()=>{'use strict';
const $=id=>document.getElementById(id),W=640,H=640,C=$('dwCanvas');if(!C)return;
const X=C.getContext('2d',{willReadFrequently:true});C.width=1280;C.height=1280;X.setTransform(2,0,0,2,0,0);X.imageSmoothingEnabled=true;X.imageSmoothingQuality='high';
const cv=()=>{const c=document.createElement('canvas');c.width=W;c.height=H;return c},paint=cv(),under=cv(),stage=cv();
// Lightweight live-ink surface. Pencil strokes are drawn at once, independently of
// the 1280px scene (which is repainted only when the stroke finishes).
const live=cv();live.id='dwLiveInk';live.setAttribute('aria-hidden','true');
Object.assign(live.style,{position:'absolute',left:'0',top:'0',width:'100%',height:'100%',pointerEvents:'none',zIndex:'1'});
C.parentElement.appendChild(live);const L=live.getContext('2d');
function clearLive(){L.clearRect(0,0,W,H)}
const P=paint.getContext('2d',{willReadFrequently:true}),U=under.getContext('2d',{willReadFrequently:true}),S=stage.getContext('2d',{willReadFrequently:true});
// Cache the 2x-resolution scenery once per stroke; do not redraw every princess on every Pencil point.
const inkBackdrop=document.createElement('canvas');inkBackdrop.width=1280;inkBackdrop.height=1280;
const B=inkBackdrop.getContext('2d');B.setTransform(2,0,0,2,0,0);
let inkFrame=0,inkCacheReady=false;
// Actual compositing priority, shared by the canvas, live eraser, export and layer list.
function layerBand(e){return e.isDrawingBackground?0:e.traceGuide&&e.traceBehind!==true?3:e.aboveInk?2:1;}
function orderedLayers(){return els.slice().sort((a,b)=>layerBand(a)-layerBand(b));}
function prepareInk(){B.clearRect(0,0,W,H);if($('dwShowBackground').checked){B.fillStyle='#fff';B.fillRect(0,0,W,H)}drawDrawingBackground(B);B.drawImage(under,0,0);orderedLayers().forEach(e=>{if(e.visible!==false&&layerBand(e)===1)drawEl(B,e)});inkCacheReady=true}
function drawInkFrame(){inkFrame=0;if(!inkCacheReady)return;X.save();X.setTransform(1,0,0,1,0,0);X.clearRect(0,0,C.width,C.height);X.drawImage(inkBackdrop,0,0);X.drawImage(paint,0,0,C.width,C.height);X.restore();X.save();X.setTransform(2,0,0,2,0,0);orderedLayers().forEach(e=>{if(e.visible!==false&&layerBand(e)>=2)drawEl(X,e)});X.restore()}
function scheduleInk(){if(tool==='eraser'&&!inkFrame)inkFrame=requestAnimationFrame(drawInkFrame)}
function stopInk(){if(inkFrame){cancelAnimationFrame(inkFrame);inkFrame=0}inkCacheReady=false;clearLive()}
let els=[],sel=null,cache=new Map(),tool='pen',ink='#d76eab',thick=11,drag=null,active=null,last=null,currentId=null,history=[],redo=[];
let cutoutEdit=null;
const touchPoints=new Map();let gesture=null;
// Character extraction is only enabled inside the comic editor, never in free drawing.
let precise=null, precisePointer=null, preciseBusy=false;
let assetDraft=null;let comicSelectBox=null;const comicGuide=cv();comicGuide.id='dwComicSelectionGuide';comicGuide.setAttribute('aria-hidden','true');Object.assign(comicGuide.style,{position:'absolute',left:'0',top:'0',width:'100%',height:'100%',pointerEvents:'none',zIndex:'2'});C.parentElement.appendChild(comicGuide);const CG=comicGuide.getContext('2d');
function clearComicGuide(){CG.clearRect(0,0,W,H)}
function showComicGuide(){
 clearComicGuide();if(!comicSelectBox)return;
 CG.strokeStyle='#7b39bc';CG.lineWidth=3;CG.setLineDash([9,5]);
 if(comicSelectBox.mode==='lasso'){
  const points=comicSelectBox.points;if(!points.length)return;
  CG.beginPath();CG.moveTo(points[0].x,points[0].y);
  points.slice(1).forEach(p=>CG.lineTo(p.x,p.y));
  if(points.length>2){CG.lineTo(points[0].x,points[0].y);CG.fillStyle='rgba(176,115,226,.13)';CG.fill()}
  CG.stroke();CG.setLineDash([]);
  CG.beginPath();CG.arc(points[0].x,points[0].y,5,0,Math.PI*2);CG.fillStyle='#7936ac';CG.fill();
 }else{
  const a=comicSelectBox.start,b=comicSelectBox.end;
  CG.strokeRect(Math.min(a.x,b.x),Math.min(a.y,b.y),Math.abs(a.x-b.x),Math.abs(a.y-b.y));CG.setLineDash([])
 }
}
let activePointerType=null,lastPencilAt=0,lastPointerActivity=0;
const emotions=['기뻐요','놀랐어요','슬퍼요','화났어요','생각해요','신나요'];
const names={'princess_strawberry':'🍓 딸기공주','princess_emerald':'💚 에메랄드공주','princess_starlight':'🌙 달빛요정','princess_pearl':'🤍 진주공주','princess_bob_story':'🌷 단발머리공주','princess_flower':'🌺 꽃공주','princess_moon':'🌙 달빛공주','princess_rainbow':'🌈 무지개공주','princess_fairy':'🧚 반짝이요정','princess_sea':'🌊 바다공주','princess_snow':'❄️ 눈꽃공주','dog':'🐶 몽이','cat':'🐱 루루','rabbit':'🐰 보송이','fairy':'🧚 요정'};
const shapeNames={circle:'원',ellipse:'타원',rect:'네모',round:'둥근네모',triangle:'세모',star:'별',heart:'하트',cloud:'구름',bubble:'말풍선'};
const HQ={'princess_fairy|신나요':'hq-princess-fairy-excited.png','princess_strawberry|기뻐요':'hq-princess-strawberry-happy.png','princess_flower|기뻐요':'hq-princess-flower-happy.png'};
const eId=()=>`layer-${Date.now()}-${Math.random().toString(36).slice(2,8)}`,clone=o=>JSON.parse(JSON.stringify(o));
function msg(t){if(typeof toast==='function')toast(t);else alert(t)}
function imload(src){return new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>no(new Error('그림 파일을 열 수 없어요'));i.src=src})}
async function ensureDrawingHeroArt(id){if(!id||!window.webtoonEnsureArt)return; if(id==='fairy')await window.webtoonEnsureArt(['animal']);else if(id.startsWith('princess_')&&id!=='princess_bob_story')await window.webtoonEnsureArt(['princess']);}
function heroSrc(id,emotion){if(HQ[id+'|'+emotion])return HQ[id+'|'+emotion];try{if(['dog','cat','rabbit','fairy'].includes(id))return friendImageSource(id,emotion);if(id==='princess_bob_story')return 'bob-'+({기뻐요:'happy',놀랐어요:'surprised',슬퍼요:'sad',화났어요:'angry',생각해요:'thinking',신나요:'excited'}[emotion]||'happy')+'.png';if(typeof dedicatedFullBodyExpressions!=='undefined'&&dedicatedFullBodyExpressions[id]?.[emotion])return dedicatedFullBodyExpressions[id][emotion];
// For costume princesses, original base artwork is high resolution; never use its thumbnail.
// If there is no separate expression, use the existing full original (do not fabricate one).
if(typeof premiumPrincessImages!=='undefined'&&premiumPrincessImages[id]?.base)return premiumPrincessImages[id].base;
const hero=heroes.find(q=>q.id===id);return hero?princessThumb(hero):null}catch(e){console.warn(e);return null}}
function propSrc(key){try{return typeof premiumPropImages!=='undefined'?premiumPropImages[key]:null}catch(e){return null}}
function layerName(e){if(e.isDrawingBackground)return '🖼 그림판 배경';if(e.createdAsset)return '🎨 '+(e.assetName||'만든 객체');if(e.traceGroup)return '✍️ 따라선 묶음 ('+e.traceGroup.length+'개)';if(e.traceGuide)return '✍️ 따라그리기 선';if(e.premiumKey)return '💎 '+e.premiumKey;if(e.origin)return (names[e.origin]||'주인공')+' · '+(e.expression||'기뻐요');if(e.kind==='shape')return (shapeNames[e.shape]||'도형')+' 도형';return e.comicCutout?'🎨 내가 그린 주인공':e.template?'연습 밑그림':'가져온 그림'}
function activeCutoutElement(){const e=selected();return e&&e.kind==='image'&&e.comicCutout?e:null}
function selectedImageElement(){const e=selected();return e&&e.kind==='image'?e:null}
async function elementImage(e){
 if(!e||e.kind!=='image')throw new Error('그림을 먼저 선택해 주세요.');
 if(cache.get(e.id))return cache.get(e.id);
 if(e.origin)await ensureDrawingHeroArt(e.origin);
 let src=e.premiumKey?propSrc(e.premiumKey):e.origin?heroSrc(e.origin,e.expression||'기뻐요'):e.src;
 if(!src)throw new Error('그림 파일을 찾지 못했어요.');
 let im=await imload(src);
 if(e.variant==='outline'&&e.origin)im=await imload(await outline(im));
 cache.set(e.id,im);return im;
}
function imageLocalPt(e,p){const a=localPt(e,p);return {x:e.flip?-a.x:a.x,y:a.y}}
function precisePoints(){return precise?precise.strokes.flat():[]}
function preciseAction(){return precise?.action||'crop'}
function preciseUi(){
 const title=$('dwPreciseTitle'),help=$('dwPreciseHelp'),done=$('dwPreciseDone'),show=$('dwPreciseShow'),preview=$('dwPrecisePreviewImage');
 const trace=preciseAction()==='trace';
 const background=trace&&!!els.find(e=>e.id===precise?.id)?.isDrawingBackground;
 $('dwTraceHideSource').disabled=background;
 $('dwTraceHideSource').parentElement.hidden=background;
 $('dwTraceBgHint').hidden=!background;
 const home=$(precise&&!trace?'dwCropPanelHome':'dwTracePanelHome');for(const id of ['dwPreciseTools','dwPrecisePreview'])if($(id).parentElement!==home)home.append($(id));
 $('dwTraceSettings').hidden=!trace;traceInkLabel();
 if(title)title.textContent=trace?'✍️ 범위 안 따라선 만들기':'✂ 펜슬 정밀 오리기';
 if(help)help.textContent=trace
  ? '선택한 그림을 자동으로 고정해 둔 상태에서, 도움을 받고 싶은 부분만 펜슬로 둘러 주세요. 완료하면 그 범위 안에 따라 그릴 윤곽선을 새 그림으로 만들어 줘요.'
  : '그림은 오리기 동안 자동 고정됩니다. 마지막 점부터 이어 그려 시작점까지 돌아오세요. 확대·화면 이동 중에도 선이 유지돼요.';
 if(done)done.textContent=trace?'✅ 따라선 만들기':'✅ 오리기 완료';
 if(show)show.textContent='👁 미리보기';
 if(preview)preview.alt=trace?'따라그리기 윤곽선 미리보기':'오려낼 그림 미리보기';
}
function preciseGuide(){
 clearComicGuide();if(!precise)return;const pts=precisePoints();if(!pts.length)return;
 const k=640/Math.max(1,C.getBoundingClientRect().width);
 CG.save();CG.strokeStyle='#7529b6';CG.lineWidth=Math.max(.25,2*k);CG.lineJoin='round';CG.lineCap='round';CG.setLineDash([5*k,3*k]);CG.beginPath();CG.moveTo(pts[0].x,pts[0].y);for(const p of pts.slice(1))CG.lineTo(p.x,p.y);CG.stroke();CG.setLineDash([]);
 for(const p of [pts[0],pts.at(-1)]){CG.beginPath();CG.arc(p.x,p.y,4*k,0,Math.PI*2);CG.fillStyle='#fff';CG.fill();CG.stroke()}CG.restore();
}
function preciseSample(ev){const stroke=precise?.strokes.at(-1);if(!stroke)return;const samples=ev.getCoalescedEvents?.()||[];for(const v of [...samples,ev]){const p=pt(v);const q=stroke.at(-1);if(!q||Math.hypot(p.x-q.x,p.y-q.y)>.06)stroke.push(p)}}
function preciseStart(ev){if(!precise||preciseBusy||precisePointer!==null)return;if(ev.pointerType==='touch'&&Date.now()-lastPencilAt<650)return;if(ev.pointerType==='pen')lastPencilAt=Date.now();ev.preventDefault();const p=pt(ev),last=precisePoints().at(-1);const tolerance=Math.max(2,18*640/C.getBoundingClientRect().width);if(last&&Math.hypot(p.x-last.x,p.y-last.y)>tolerance){msg('마지막 보라색 점 근처에서 이어 그려 주세요.');return}precise.strokes.push([p]);precisePointer=ev.pointerId;try{C.setPointerCapture(ev.pointerId)}catch(_){}preciseGuide();imageActionUi()}
function preciseEnd(ev){if(ev.pointerId!==precisePointer)return;if(ev.type==='pointerup')preciseSample(ev);precisePointer=null;preciseGuide();imageActionUi()}
function releasePreciseLock(){const e=els.find(q=>q.id===precise?.id);if(e)e.locked=precise.wasLocked;}
function preciseCancel(){releasePreciseLock();precise=null;precisePointer=null;clearComicGuide();$('dwPrecisePreview').hidden=true;preciseUi();setMode('select')}
async function preciseResult(){
 const session=precise,e=els.find(x=>x.id===session?.id),pts=precisePoints();if(!e||pts.length<8)throw Error('외곽선을 한 바퀴 따라 그려 주세요.');
 const tolerance=Math.max(3,20*640/C.getBoundingClientRect().width);if(Math.hypot(pts[0].x-pts.at(-1).x,pts[0].y-pts.at(-1).y)>tolerance)throw Error('시작점까지 이어서 외곽선을 닫아 주세요.');
 const im=await elementImage(e);if(precise!==session)throw Error('오리기가 취소됐어요.');const iw=im.naturalWidth||im.width,ih=im.naturalHeight||im.height;
 const ps=pts.map(p=>{const q=imageLocalPt(e,p);return {x:(q.x/e.w+.5)*iw,y:(q.y/e.h+.5)*ih}});let l=iw,r=0,t=ih,b=0;for(const q of ps){l=Math.min(l,q.x);r=Math.max(r,q.x);t=Math.min(t,q.y);b=Math.max(b,q.y)}l=Math.max(0,Math.floor(l));t=Math.max(0,Math.floor(t));r=Math.min(iw,Math.ceil(r));b=Math.min(ih,Math.ceil(b));if(r-l<2||b-t<2)throw Error('조금 더 큰 영역을 선택해 주세요.');
 const out=document.createElement('canvas');out.width=r-l;out.height=b-t;const g=out.getContext('2d');g.beginPath();g.moveTo(ps[0].x-l,ps[0].y-t);for(const q of ps.slice(1))g.lineTo(q.x-l,q.y-t);g.closePath();g.clip();g.drawImage(im,-l,-t);const pixels=g.getImageData(0,0,out.width,out.height).data;let visible=false;for(let i=3;i<pixels.length;i+=4)if(pixels[i]){visible=true;break}if(!visible)throw Error('선택한 부분에 그림이 없어요.');
 const dx=((l+r)/2/iw-.5)*e.w*(e.flip?-1:1),dy=((t+b)/2/ih-.5)*e.h,a=e.rotation||0;
 return {session,e,out,x:e.x+dx*Math.cos(a)-dy*Math.sin(a),y:e.y+dx*Math.sin(a)+dy*Math.cos(a),w:(r-l)/iw*e.w,h:(b-t)/ih*e.h};
}
// Extract edges from the unmasked source in drawing coordinates. The lasso is
// applied only AFTER edge detection, so its own boundary never becomes a line.
function traceInkLabel(){const b=$('dwTraceInk');if(b){b.textContent='현재 연필 색 '+ink+' · 굵기 '+thick;b.style.color='#604781';}}
async function traceOutlineCanvas(session){
 const e=els.find(x=>x.id===session.id),pts=precisePoints();
 if(!e||pts.length<4)throw Error('도움을 받을 부분을 한 바퀴 둘러 주세요.');
 const tolerance=Math.max(3,20*640/C.getBoundingClientRect().width);
 if(Math.hypot(pts[0].x-pts.at(-1).x,pts[0].y-pts.at(-1).y)>tolerance)throw Error('시작점까지 이어서 범위를 닫아 주세요.');
 const im=await elementImage(e);if(precise!==session)throw Error('선택이 취소됐어요.');
 const source=cv(),g=source.getContext('2d',{willReadFrequently:true});drawImageElementToCanvas(g,e,im);
 const mask=cv(),m=mask.getContext('2d');m.beginPath();m.moveTo(pts[0].x,pts[0].y);for(const p of pts.slice(1))m.lineTo(p.x,p.y);m.closePath();m.fill();
 const level=$('dwTraceLevel').value,clean=$('dwTraceClean').checked,color=ink,width=Math.min(thick,level==='detail'?4:level==='basic'?6:thick);
 const frame={l:Math.max(0,Math.floor(Math.min(...pts.map(p=>p.x)))-8),t:Math.max(0,Math.floor(Math.min(...pts.map(p=>p.y)))-8),r:Math.min(W,Math.ceil(Math.max(...pts.map(p=>p.x)))+8),b:Math.min(H,Math.ceil(Math.max(...pts.map(p=>p.y)))+8)};
 const recipe={source:source.toDataURL(),mask:mask.toDataURL(),frame,background:!!e.isDrawingBackground};
 const q=makeTraceMask(source,mask,frame,level,clean,recipe.background);const art=await styleTraceMask(q,color,width);
 return {session,e,out:art,x:(frame.l+frame.r)/2,y:(frame.t+frame.b)/2,w:frame.r-frame.l,h:frame.b-frame.t,traceBase:q.toDataURL(),traceWidth:width,traceColor:color,traceRecipe:recipe,traceLevel:level,traceClean:clean};
}
function makeTraceMask(source,mask,frame,level,clean,background=false){
 const allowed=mask.getContext('2d').getImageData(0,0,W,H).data,raw=source.getContext('2d').getImageData(0,0,W,H).data,n=W*H;
 const a=new Float32Array(n),r=new Float32Array(n),b=new Float32Array(n),c=new Float32Array(n);
 for(let j=0;j<n;j++){const i=j*4,op=raw[i+3]/255;a[j]=raw[i+3];r[j]=raw[i]*op+255*(1-op);b[j]=raw[i+1]*op+255*(1-op);c[j]=raw[i+2]*op+255*(1-op);}
 // Smooth colors before detecting edges. Stronger smoothing suppresses texture.
 function blur(v,rad){let tmp=new Float32Array(n),out=new Float32Array(n);for(let y=0;y<H;y++){let sum=0;for(let x=-rad;x<=rad;x++)sum+=v[y*W+Math.max(0,x)];for(let x=0;x<W;x++){tmp[y*W+x]=sum/(2*rad+1);sum+=v[y*W+Math.min(W-1,x+rad+1)]-v[y*W+Math.max(0,x-rad)];}}for(let x=0;x<W;x++){let sum=0;for(let y=-rad;y<=rad;y++)sum+=tmp[Math.max(0,y)*W+x];for(let y=0;y<H;y++){out[y*W+x]=sum/(2*rad+1);sum+=tmp[Math.min(H-1,y+rad+1)*W+x]-tmp[Math.max(0,y-rad)*W+x];}}return out;}
 const radius=level==='detail'?1:2,channels=[blur(r,radius),blur(b,radius),blur(c,radius)],aa=blur(a,1),mag=new Float32Array(n),dir=new Uint8Array(n),edge=new Uint8Array(n);
 for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){const i=y*W+x;let gx=0,gy=0,best=0;for(const v of channels){const dx=v[i+1]-v[i-1],dy=v[i+W]-v[i-W],z=dx*dx+dy*dy;if(z>best){best=z;gx=dx;gy=dy;}}const dx=aa[i+1]-aa[i-1],dy=aa[i+W]-aa[i-W],z=dx*dx+dy*dy;if(z>best||(level==='outer'&&!background)){best=z;gx=dx;gy=dy;}mag[i]=Math.sqrt(best);const angle=(Math.atan2(gy,gx)*180/Math.PI+180)%180;dir[i]=Math.round(angle/45)%4;}
 const threshold=level==='outer'?(background?47:18):level==='basic'?30:20,offset=[1,W+1,W,W-1];
 for(let y=2;y<H-2;y++)for(let x=2;x<W-2;x++){const i=y*W+x,d=offset[dir[i]],v=mag[i];if(v>=threshold&&v>=mag[i-d]&&v>mag[i+d]&&allowed[i*4+3]>127)edge[i]=1;}
 if(clean){const seen=new Uint8Array(n),queue=new Int32Array(n),minimum=level==='detail'?5:level==='basic'?12:8;for(let i=0;i<n;i++){if(!edge[i]||seen[i])continue;let head=0,tail=1;queue[0]=i;seen[i]=1;while(head<tail){const k=queue[head++],x=k%W,y=(k/W)|0;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dy)continue;const xx=x+dx,yy=y+dy;if(xx<0||xx>=W||yy<0||yy>=H)continue;const j=yy*W+xx;if(edge[j]&&!seen[j]){seen[j]=1;queue[tail++]=j;}}}if(tail<minimum)for(let j=0;j<tail;j++)edge[queue[j]]=0;}}
 const base=document.createElement('canvas');base.width=frame.r-frame.l;base.height=frame.b-frame.t;const bg=base.getContext('2d'),d=bg.createImageData(base.width,base.height);let count=0;for(let y=0;y<base.height;y++)for(let x=0;x<base.width;x++)if(edge[(y+frame.t)*W+x+frame.l]){d.data[(y*base.width+x)*4+3]=255;count++;}if(!count)throw Error('이 범위에 해당 수준의 선이 없어요. 다른 수준을 선택해 주세요.');bg.putImageData(d,0,0);return base;
}
async function styleTraceMask(base,color,width){const c=document.createElement('canvas');c.width=base.width;c.height=base.height;const g=c.getContext('2d');const d=base.getContext('2d').getImageData(0,0,base.width,base.height).data;g.fillStyle=color;g.beginPath();for(let i=0;i<d.length;i+=4)if(d[i+3]>0){const j=i/4,x=j%base.width+.5,y=(j/base.width|0)+.5;g.moveTo(x+width/2,y);g.arc(x,y,width/2,0,Math.PI*2);}g.fill();return c;}
async function regenerateTrace(q,level,clean,color,width){if(!q.traceRecipe)throw Error('이전 버전 따라선은 수준 변경용 원본이 없어요.');const rec=q.traceRecipe;const [im,mi]=await Promise.all([imload(rec.source),imload(rec.mask)]);const source=cv(),mask=cv();source.getContext('2d').drawImage(im,0,0);mask.getContext('2d').drawImage(mi,0,0);let base=makeTraceMask(source,mask,rec.frame,level,clean,!!rec.background);let art=await styleTraceMask(base,color,width);if(rec.transforms){for(const tr of rec.transforms){const transform=pic=>{const c=document.createElement('canvas');c.width=tr.cw;c.height=tr.ch;const g=c.getContext('2d');g.setTransform(c.width/tr.w,0,0,c.height/tr.h,c.width/2,c.height/2);g.transform(...tr.matrix);g.drawImage(pic,-tr.qw/2,-tr.qh/2,tr.qw,tr.qh);return c;};base=transform(base);art=transform(art);}}return {...q,src:art.toDataURL(),traceBase:base.toDataURL(),traceLevel:level,traceClean:clean,traceColor:color,traceWidth:width};}

function trimTrace(out){const d=out.getContext('2d').getImageData(0,0,W,H).data;let l=W,r=-1,t=H,b=-1;for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(d[(y*W+x)*4+3]>0){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);}if(r<l)throw Error('선택 범위에 선이 없어요.');const c=document.createElement('canvas');c.width=r-l+1;c.height=b-t+1;c.getContext('2d').drawImage(out,l,t,c.width,c.height,0,0,c.width,c.height);return {out:c,x:l+c.width/2,y:t+c.height/2,w:c.width,h:c.height};}
function traceObjects(){return els.filter(e=>e.traceGuide&&e.visible!==false)}
// Keep original member images and transforms in the saved group record.
function traceBounds(items){let l=Infinity,t=Infinity,r=-Infinity,b=-Infinity;for(const e of items){const a=e.rotation||0,dx=(Math.abs(Math.cos(a))*e.w+Math.abs(Math.sin(a))*e.h)/2,dy=(Math.abs(Math.sin(a))*e.w+Math.abs(Math.cos(a))*e.h)/2;l=Math.min(l,e.x-dx);r=Math.max(r,e.x+dx);t=Math.min(t,e.y-dy);b=Math.max(b,e.y+dy);}return {l,t,w:Math.max(1,r-l),h:Math.max(1,b-t)}}
async function mergeTraceObjects(){
 if(precise||cutoutEdit)return msg('현재 편집을 먼저 끝내 주세요.');const items=traceObjects();if(items.some(e=>e.traceGroup))return msg('기존 묶음을 먼저 풀어 주세요.');if(items.length<2)return msg('보이는 따라선이 두 개 이상 필요해요.');if(!confirm('보이는 따라선을 하나로 묶을까요? 나중에 풀 수 있어요.'))return;
 const refs=els;await Promise.all(items.map(elementImage));if(els!==refs||precise)return;
 const box=traceBounds(items),out=document.createElement('canvas'),scale=Math.min(1,1600/Math.max(box.w,box.h));out.width=Math.ceil(box.w*scale);out.height=Math.ceil(box.h*scale);const g=out.getContext('2d');g.scale(out.width/box.w,out.height/box.h);g.translate(-box.l,-box.t);items.forEach(e=>drawEl(g,e));
 const members=items.map(e=>({...clone(e),x:e.x-box.l-box.w/2,y:e.y-box.t-box.h/2}));remember();els=els.filter(e=>!items.includes(e));items.forEach(e=>cache.delete(e.id));const n={id:eId(),kind:'image',src:out.toDataURL(),x:box.l+box.w/2,y:box.t+box.h/2,w:box.w,h:box.h,rotation:0,flip:false,opacity:1,visible:true,locked:false,aboveInk:true,traceGuide:true,traceGroup:members,groupW:box.w,groupH:box.h};els.push(n);cache.set(n.id,out);sel=n.id;setMode('select');msg('따라선을 묶었어요. 저장 후에도 묶기 해제가 가능해요.');
}
async function ungroupTrace(){
 const e=selected();if(precise||!e?.traceGroup)return;const members=clone(e.traceGroup),sx=e.w/e.groupW*(e.flip?-1:1),sy=e.h/e.groupH,a=e.rotation||0,co=Math.cos(a),si=Math.sin(a);const images=await Promise.all(members.map(q=>imload(q.src)));const layers=await Promise.all(members.map(async q=>Object.fromEntries(await Promise.all(["traceLineSrc","traceFillSrc","traceBase","traceStyleOriginal"].filter(k=>q[k]).map(async k=>[k,await imload(q[k])])))));if(selected()!==e||precise)return;
 // Render each member independently through the group affine transform, including non-uniform scaling.
 const result=members.map((q,i)=>{const ca=Math.cos(q.rotation||0),sa=Math.sin(q.rotation||0),fx=q.flip?-1:1;const A=(co*sx*ca-si*sy*sa)*fx,B=(si*sx*ca+co*sy*sa)*fx,D=co*sx*(-sa)-si*sy*ca,E=si*sx*(-sa)+co*sy*ca;const x=e.x+co*sx*q.x-si*sy*q.y,y=e.y+si*sx*q.x+co*sy*q.y,w=Math.max(1,Math.abs(A)*q.w+Math.abs(D)*q.h),h=Math.max(1,Math.abs(B)*q.w+Math.abs(E)*q.h);const c=document.createElement('canvas'),k=Math.min(2,1600/Math.max(w,h));c.width=Math.ceil(w*k);c.height=Math.ceil(h*k);const g=c.getContext('2d');g.setTransform(c.width/w,0,0,c.height/h,c.width/2,c.height/2);g.transform(A,B,D,E,0,0);g.drawImage(images[i],-q.w/2,-q.h/2,q.w,q.h);const n={...q,id:eId(),src:c.toDataURL(),x,y,w,h,rotation:0,flip:false,opacity:(q.opacity??1)*(e.opacity??1),visible:e.visible!==false,locked:e.locked,aboveInk:e.aboveInk,traceBehind:e.traceBehind===true};delete n.traceGroup;delete n.groupW;delete n.groupH;delete n.traceBase;for(const [key,pic] of Object.entries(layers[i])){const z=document.createElement('canvas');z.width=c.width;z.height=c.height;const zg=z.getContext('2d');zg.setTransform(c.width/w,0,0,c.height/h,c.width/2,c.height/2);zg.transform(A,B,D,E,0,0);zg.drawImage(pic,-q.w/2,-q.h/2,q.w,q.h);n[key]=z.toDataURL();}if(n.traceRecipe){n.traceRecipe.transforms=[...(n.traceRecipe.transforms||[]),{cw:c.width,ch:c.height,w,h,qw:q.w,qh:q.h,matrix:[A,B,D,E,0,0]}];}n.traceStyleOriginal=n.traceStyleOriginal||n.traceLineSrc||n.src;n.traceOriginalWidth=n.traceWidth||2;return {n,c};});
 remember();const pos=els.indexOf(e);els.splice(pos,1,...result.map(v=>v.n));cache.delete(e.id);result.forEach(v=>cache.set(v.n.id,v.c));sel=result[0].n.id;setMode('select');msg('묶기 전의 개별 그림으로 나눴어요.');
}
let traceStyleId=null,traceStyleBusy=false;
function traceStyleUi(){const e=selected(),panel=$('dwTraceStyle');panel.hidden=!(e?.traceGuide&&!precise&&tool==='select');if(panel.hidden){traceStyleId=null;return;}if(traceStyleId===e.id)return;traceStyleId=e.id;fillDraft=null;$('dwTraceFillMode').value='keep';$('dwTraceFillColor').value=e.traceFillColor||e.traceGroup?.[0]?.traceFillColor||'#f6b9db';$('dwTraceFillAlpha').value=Math.round((e.traceFillAlpha??e.traceGroup?.[0]?.traceFillAlpha??1)*100);$('dwTraceFillLabel').textContent=$('dwTraceFillAlpha').value+'%';$('dwTraceStylePreviewImage').hidden=true;$('dwTraceStyleName').textContent=e.traceGroup?'묶음 전체 선 수정':'선택한 따라선 수정';$('dwTraceStyleColor').value=e.traceColor||e.traceGroup?.[0]?.traceColor||'#303038';$('dwTraceStyleWidth').value=e.traceWidth||e.traceGroup?.[0]?.traceWidth||2;$('dwTraceStyleOpacity').value=Math.round((e.traceLineAlpha??e.traceGroup?.[0]?.traceLineAlpha??e.opacity??1)*100);const items=e.traceGroup||[e],supported=items.every(q=>q.traceRecipe);$('dwTraceStyleLevel').disabled=!supported;$('dwTraceStyleClean').disabled=!supported;$('dwTraceStyleLevel').value='keep';$('dwTraceStyleClean').checked=items.every(q=>q.traceClean!==false);$('dwTraceStyleNotice').textContent=supported?'수준을 변경해도 현재 위치와 크기는 유지돼요.':'이전 버전의 따라선은 색·굵기만 변경할 수 있어요.';traceStyleLabels();}
function traceStyleLabels(){$('dwTraceStyleWidthLabel').textContent=$('dwTraceStyleWidth').value;$('dwTraceStyleOpacityLabel').textContent=$('dwTraceStyleOpacity').value+'%';}
async function restyleTrace(q,color,width){
 const base=await imload(q.traceBase||q.traceStyleOriginal||q.src),c=document.createElement('canvas');c.width=base.width;c.height=base.height;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(base,0,0);const d=g.getImageData(0,0,c.width,c.height),w=c.width,h=c.height,a=new Uint8Array(w*h);for(let i=0;i<a.length;i++)a[i]=d.data[i*4+3];
 const delta=q.traceBase?(width-1)/2:(width-(q.traceOriginalWidth||q.traceWidth||2))/2,rad=Math.min(6,Math.round(Math.abs(delta)*w/Math.max(1,q.w))),rgb=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16));
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){let v=a[y*w+x];for(let dy=-rad;dy<=rad;dy++)for(let dx=-rad;dx<=rad;dx++){if(dx*dx+dy*dy>rad*rad)continue;const xx=x+dx,yy=y+dy,k=xx>=0&&xx<w&&yy>=0&&yy<h?a[yy*w+xx]:0;v=delta>=0?Math.max(v,k):Math.min(v,k);}const i=(y*w+x)*4;d.data[i]=rgb[0];d.data[i+1]=rgb[1];d.data[i+2]=rgb[2];d.data[i+3]=v;}g.putImageData(d,0,0);
 return {...q,traceStyleOriginal:q.traceBase?undefined:(q.traceStyleOriginal||q.src),traceOriginalWidth:q.traceOriginalWidth||q.traceWidth||2,src:c.toDataURL(),traceColor:color,traceWidth:width};
}
// Fill masks are local to each trace object; never modify the free drawing or original image.
let fillDraft=null;
function canvasOf(im){const c=document.createElement('canvas');c.width=im.width;c.height=im.height;c.getContext('2d').drawImage(im,0,0);return c;}
function enclosedFill(base,seed){
 const w=base.width,h=base.height,n=w*h,a=base.getContext('2d').getImageData(0,0,w,h).data;
 const wall=new Uint8Array(n);for(let i=0;i<n;i++)wall[i]=a[i*4+3]>80?1:0;
 // A small dilation bridges tiny gaps. Flood outside from every edge; never fill outside.
 for(const rad of [1,2,3]){
  const barrier=new Uint8Array(n);for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(wall[y*w+x])for(let dy=-rad;dy<=rad;dy++)for(let dx=-rad;dx<=rad;dx++){const xx=x+dx,yy=y+dy;if(xx>=0&&xx<w&&yy>=0&&yy<h&&dx*dx+dy*dy<=rad*rad)barrier[yy*w+xx]=1;}
  const seen=new Uint8Array(n),queue=new Int32Array(n);let head=0,tail=0;
  function push(i){if(i>=0&&i<n&&!barrier[i]&&!seen[i]){seen[i]=1;queue[tail++]=i;}}
  for(let x=0;x<w;x++){push(x);push((h-1)*w+x);}for(let y=0;y<h;y++){push(y*w);push(y*w+w-1);}
  function walk(){while(head<tail){const i=queue[head++],x=i%w;if(x)push(i-1);if(x<w-1)push(i+1);push(i-w);push(i+w);}}walk();
  const result=new Uint8Array(n);if(seed){const x=Math.floor(seed.x*w),y=Math.floor(seed.y*h);if(x<0||x>=w||y<0||y>=h)continue;const i=y*w+x;if(seen[i]||barrier[i])continue;head=tail=0;push(i);walk();for(let j=0;j<tail;j++)result[queue[j]]=1;}else for(let i=0;i<n;i++)if(!seen[i]&&!barrier[i])result[i]=1;
  let count=0;for(const v of result)count+=v;if(count<4)continue;
  // Extend under the actual stroke to avoid a white gap along the contour.
  const expanded=result.slice();for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(result[y*w+x])for(let dy=-rad;dy<=rad;dy++)for(let dx=-rad;dx<=rad;dx++){const xx=x+dx,yy=y+dy;if(xx>=0&&xx<w&&yy>=0&&yy<h&&dx*dx+dy*dy<=rad*rad&&!seenOutside(xx,yy))expanded[yy*w+xx]=1;}function seenOutside(x,y){return !barrier[y*w+x]&&!result[y*w+x];}return expanded;
 }return null;
}
async function fillTraceMember(q,mode,color,alpha,seed){
 const line=await imload(q.traceLineSrc||q.src),c=canvasOf(line),w=c.width,h=c.height;
 const f=document.createElement('canvas');f.width=w;f.height=h;const g=f.getContext('2d');
 if(q.traceFillSrc&&mode!=='none'&&mode!=='all')g.drawImage(await imload(q.traceFillSrc),0,0,w,h);
 if(mode==='all'||mode==='part'&&seed){let base=canvasOf(await imload(q.traceBase||q.traceLineSrc||q.src));if(mode==='all'&&q.traceRecipe){try{const outer=await regenerateTrace(q,'outer',false,'#000000',1);base=canvasOf(await imload(outer.traceBase));}catch(_){/* fall back to current closed contours */}}
  if(base.width!==w||base.height!==h){const t=document.createElement('canvas');t.width=w;t.height=h;t.getContext('2d').drawImage(base,0,0,w,h);base=t;}
  const mask=enclosedFill(base,mode==='part'?seed:null);if(!mask)throw Error('닫힌 내부 영역을 찾지 못했어요. 외곽선을 확인하거나 다른 부분을 눌러 주세요.');
  const d=g.getImageData(0,0,w,h),rgb=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16));for(let i=0;i<mask.length;i++)if(mask[i]){d.data.set([...rgb,255],i*4);}g.putImageData(d,0,0);
 }
 const out=document.createElement('canvas');out.width=w;out.height=h;const og=out.getContext('2d');og.globalAlpha=alpha;og.drawImage(f,0,0);og.globalAlpha=q.traceLineAlpha??1;og.drawImage(line,0,0);return {...q,src:out.toDataURL(),traceLineSrc:q.traceLineSrc||q.src,traceFillSrc:mode==='none'?null:f.toDataURL(),traceFillAlpha:alpha,traceFillColor:color};
}
async function groupTraceImage(e,members){const images=await Promise.all(members.map(q=>imload(q.src))),old=await elementImage(e),c=document.createElement('canvas');c.width=old.width;c.height=old.height;const g=c.getContext('2d');g.scale(c.width/e.groupW,c.height/e.groupH);g.translate(e.groupW/2,e.groupH/2);members.forEach((q,i)=>{g.save();g.globalAlpha=q.opacity??1;g.translate(q.x,q.y);g.rotate(q.rotation||0);g.scale(q.flip?-1:1,1);g.drawImage(images[i],-q.w/2,-q.h/2,q.w,q.h);g.restore()});return c.toDataURL();}
function fillSignature(){return ['dwTraceStyleColor','dwTraceStyleWidth','dwTraceStyleOpacity','dwTraceStyleLevel','dwTraceStyleClean','dwTraceFillMode','dwTraceFillColor','dwTraceFillAlpha'].map(id=>$(id).type==='checkbox'?$(id).checked:$(id).value).join('|');}
async function applyTraceStyle(preview=false){const e=selected();if(!e?.traceGuide||precise||traceStyleBusy)return;traceStyleBusy=true;const button=$('dwTraceStyleApply');button.disabled=true;try{
 const color=$('dwTraceStyleColor').value,width=Number($('dwTraceStyleWidth').value),opacity=Number($('dwTraceStyleOpacity').value)/100,level=$('dwTraceStyleLevel').value,clean=$('dwTraceStyleClean').checked,mode=$('dwTraceFillMode').value,fc=$('dwTraceFillColor').value,fa=Number($('dwTraceFillAlpha').value)/100,sig=fillSignature();
 const change=async q=>{const original={...q,src:q.traceLineSrc||q.src};const line=q.traceRecipe&&(level!=='keep'||clean!==q.traceClean)?await regenerateTrace(original,level==='keep'?(q.traceLevel||'basic'):level,clean,color,width):await restyleTrace(original,color,width);const next={...line,traceLineSrc:line.src,traceLineAlpha:opacity};return fillTraceMember(next,mode,fc,mode==='keep'?(q.traceFillAlpha??1):fa);};
 let next;if(mode==='part'&&fillDraft?.id===e.id&&fillDraft.sig===sig)next=fillDraft.next;else if(e.traceGroup){const members=await Promise.all(e.traceGroup.map(change));next={...e,traceGroup:members,src:await groupTraceImage(e,members),traceColor:color,traceWidth:width};}else next=await change(e);
 if(selected()!==e||precise)return;if(preview===true){fillDraft={id:e.id,sig,next};$('dwTraceStylePreviewImage').src=next.src;$('dwTraceStylePreviewImage').style.opacity=1;$('dwTraceStylePreviewImage').hidden=false;return;}
 const im=await imload(next.src);if(selected()!==e||precise)return;remember();Object.assign(e,next,{opacity:1});cache.set(e.id,im);fillDraft=null;traceStyleId=null;render();msg('따라선과 채우기 설정을 적용했어요.');
 }catch(err){msg(err.message)}finally{traceStyleBusy=false;button.disabled=false;}}
async function traceFillTap(ev){const e=selected(),draft=fillDraft,img=$('dwTraceStylePreviewImage');if(traceStyleBusy||!draft||draft.id!==e?.id||draft.sig!==fillSignature()||$('dwTraceFillMode').value!=='part')return;const r=img.getBoundingClientRect(),p={x:(ev.clientX-r.left)/r.width,y:(ev.clientY-r.top)/r.height};traceStyleBusy=true;try{const next=draft.next,fc=$('dwTraceFillColor').value,fa=Number($('dwTraceFillAlpha').value)/100;let n;if(next.traceGroup){let members=next.traceGroup.slice(),ok=false;for(let i=members.length-1;i>=0;i--){const q=members[i],dx=(p.x-.5)*next.groupW-q.x,dy=(p.y-.5)*next.groupH-q.y,a=-(q.rotation||0),x=(dx*Math.cos(a)-dy*Math.sin(a))*(q.flip?-1:1)/q.w+.5,y=(dx*Math.sin(a)+dy*Math.cos(a))/q.h+.5;if(x<0||x>1||y<0||y>1)continue;try{members[i]=await fillTraceMember(q,'part',fc,fa,{x,y});ok=true;break;}catch(_){}}if(!ok)throw Error('닫힌 영역 안을 눌러 주세요.');n={...next,traceGroup:members,src:await groupTraceImage(e,members)};}else n=await fillTraceMember(next,'part',fc,fa,p);if(fillDraft!==draft||selected()!==e)return;draft.next=n;img.src=n.src;}catch(err){msg(err.message)}finally{traceStyleBusy=false;}}
async function commitTraceObject(){
 if(precise||cutoutEdit)return msg('현재 편집을 먼저 끝내 주세요.');const e=selected();if(!e?.traceGuide||e.visible===false)return msg('그림 층 관리에서 확정할 따라선을 선택해 주세요.');if(!confirm('선택한 따라선을 일반 연필 그림으로 확정할까요? 이후 개별 이동은 할 수 없지만 되돌리기는 가능해요.'))return;await elementImage(e);if(selected()!==e||precise)return;remember();drawEl(P,e);els=els.filter(q=>q!==e);cache.delete(e.id);const next=orderedLayers().reverse().find(q=>q.traceGuide&&canSelect(q));sel=next?.id||null;setMode(next?'select':'pen');msg(next?'선택한 따라선만 확정했어요. 다른 따라선은 계속 선택·조절할 수 있어요.':'연필 그림으로 확정했어요. 지우개와 연필로 수정할 수 있어요.');
}
async function preciseFinish(preview){if(preciseBusy||precisePointer!==null)return;preciseBusy=true;imageActionUi();try{const trace=preciseAction()==='trace';const q=trace?await traceOutlineCanvas(precise):await preciseResult();if(precise!==q.session)return;const art=q.out;const src=art.toDataURL('image/png');if(preview){$('dwPrecisePreviewImage').src=src;$('dwPrecisePreview').hidden=false;return}releasePreciseLock();remember();if(trace){const hideSource=!q.e.isDrawingBackground&&$('dwTraceHideSource').checked;if(hideSource)q.e.visible=false;const n={id:eId(),kind:'image',src,x:q.x,y:q.y,w:q.w,h:q.h,rotation:0,flip:false,opacity:1,visible:true,locked:false,aboveInk:true,traceGuide:true,traceBase:q.traceBase,traceWidth:q.traceWidth,traceColor:q.traceColor,traceRecipe:q.traceRecipe,traceLevel:q.traceLevel,traceClean:q.traceClean};els.push(n);cache.set(n.id,art);sel=n.id;preciseCancel();setMode('select');msg(hideSource?'따라선을 맨앞에 만들고 밑그림을 숨겼어요. 그림 층 관리에서 다시 볼 수 있어요.':'따라선을 맨앞에 만들었어요. 밑그림은 그대로 남아 있어요.');}else{if(!q.e.isDrawingBackground)q.e.visible=false;const n={id:eId(),kind:'image',src,x:q.x,y:q.y,w:q.w,h:q.h,rotation:q.e.rotation||0,flip:!!q.e.flip,opacity:1,visible:true,locked:false,aboveInk:!!q.e.aboveInk};els.push(n);cache.set(n.id,q.out);sel=n.id;preciseCancel();msg('오려낸 그림을 추가했어요. 원본은 보존했어요.')}}catch(e){msg(e.message)}finally{preciseBusy=false;imageActionUi()}}
function imageActionUi(){
 $('dwAssetSave').disabled=!!precise||!!cutoutEdit||tool!=='select'||!selected()||!!selected()?.isDrawingBackground||selected()?.visible===false;
 $('dwAssetCancel').hidden=tool!=='assetLasso';
 const chosen=selectedImageElement(),cropping=(tool==='imageCropRect'||tool==='imageCropLasso');
 const free=$('dwCropImageFree'),rect=$('dwCropImageRect'),traceBtn=$('dwTraceAssist'),done=$('dwFinishCrop'),bg=$('dwSetSelectedAsBg'),reg=$('dwRegisterBg'),status=$('dwImageActionStatus');
 if(free)free.disabled=!chosen||!!precise;
 if(rect)rect.disabled=!chosen||!!precise;
 if(traceBtn){traceBtn.disabled=!!precise;traceBtn.classList.toggle('active',preciseAction()==='trace'&&!els.find(e=>e.id===precise?.id)?.isDrawingBackground);}
 if(bg)bg.disabled=!chosen||!!precise;
 if(reg)reg.disabled=!chosen||!!precise;
 if(done)done.hidden=tool!=='imageCropRect';
 $('dwTraceBgQuick').disabled=$('dwTraceBg').disabled=!!precise||!drawingBackground()||drawingBackground().visible===false;
 $('dwTraceBgQuick').classList.toggle('active',preciseAction()==='trace'&&!!els.find(e=>e.id===precise?.id)?.isDrawingBackground);
 const panel=$('dwPreciseTools');if(panel){panel.hidden=tool!=='imageCropLasso';for(const b of panel.querySelectorAll('button'))b.disabled=preciseBusy; $('dwPreciseUndo').disabled=preciseBusy||!precise?.strokes.length;preciseUi();}
 if(status){
  status.textContent=cropping
   ? (tool==='imageCropLasso'
      ? (preciseAction()==='trace'?'펜슬로 도움을 받고 싶은 부분만 둘러 그린 뒤 따라선 만들기를 눌러 주세요.':'펜슬로 외곽선을 따라 그린 뒤 그림판 위의 오리기 완료를 눌러 주세요.')
      : '가져온 그림의 남길 부분을 네모로 둘러 주세요. 손을 떼면 오려집니다.')
   : (chosen?'선택한 그림을 오리거나, 범위 안 따라선을 만들거나, 그림판 배경/웹툰 배경으로 쓸 수 있어요.':'가져온 그림을 선택하면 부분 오리기·범위 안 따라선 만들기·배경 등록을 사용할 수 있어요.');
 }
}
function beginImageCrop(mode){
 const e=selectedImageElement();
 if(!e)return msg('먼저 가져온 그림을 하나 선택해 주세요.');
 if(cutoutEdit)return msg('주인공 부분 수정을 먼저 끝내 주세요.');
 if(mode==='imageCropLasso'){if(precise)return;precise={id:e.id,strokes:[],wasLocked:!!e.locked,action:'crop'};e.locked=true;$('dwPrecisePreview').hidden=true;preciseUi();}
 setMode(mode);
 msg(mode==='imageCropLasso'?'남길 부분을 자유선으로 둘러 그려 주세요.':'남길 부분을 네모로 둘러 주세요.');
 imageActionUi();
}
function beginTraceAssist(source=null){
 $('dwTraceFold').open=true;
 const candidates=els.filter(q=>q.kind==='image'&&q.visible!==false&&!q.traceGuide);
 let e=source||selectedImageElement();
 if(!candidates.includes(e))e=candidates.length===1?candidates[0]:null;
 if(!e)return msg(candidates.length?'선택·이동 또는 그림 층 관리에서 밑그림을 선택하거나 배경에서 따라그리기를 눌러 주세요.':'주인공이나 가져온 그림, 그림판 배경을 먼저 추가해 주세요.');
 sel=e.id;
 panMode=false;panPointer=null;navTouches.clear();pinch=null;
 if(panButton){panButton.setAttribute('aria-pressed','false');panButton.textContent='✋ 확대 화면 이동';}
 if(cutoutEdit)return msg('주인공 부분 수정을 먼저 끝내 주세요.');
 if(precise)return msg('지금 진행 중인 정밀 선택을 먼저 끝내 주세요.');
 precise={id:e.id,strokes:[],wasLocked:!!e.locked,action:'trace'};
 e.locked=true;$('dwPrecisePreview').hidden=true;preciseUi();
 setMode('imageCropLasso');
 msg('도움을 받고 싶은 부분만 펜슬로 둘러 주세요. 완료하면 그 범위 안에 따라 그릴 윤곽선을 새 그림으로 만들어 줘요.');
 imageActionUi();
}
function finishImageCrop(cancel){
 comicSelectBox=null;clearComicGuide();
 if(tool==='imageCropRect'||tool==='imageCropLasso'){setMode('select');if(cancel)msg('오리기를 취소했어요.');}
 imageActionUi();
}
async function cropSelectedImage(box){
 const e=selectedImageElement();
 if(!e)return msg('먼저 가져온 그림을 선택해 주세요.');
 const srcImage=await elementImage(e);
 const iw=Math.max(1,Math.round(srcImage.naturalWidth||srcImage.width||e.w||1));
 const ih=Math.max(1,Math.round(srcImage.naturalHeight||srcImage.height||e.h||1));
 const stagePts=box.mode==='lasso'?box.points:[box.start,{x:box.end.x,y:box.start.y},box.end,{x:box.start.x,y:box.end.y}];
 if(stagePts.length<3)return msg('조금 더 크게 둘러 그려 주세요.');
 const imgPts=stagePts.map(p=>{const lp=imageLocalPt(e,p);return {x:Math.max(0,Math.min(iw,(lp.x/Math.max(1,e.w)+0.5)*iw)),y:Math.max(0,Math.min(ih,(lp.y/Math.max(1,e.h)+0.5)*ih))}});
 const minX=Math.floor(Math.min(...imgPts.map(p=>p.x))),maxX=Math.ceil(Math.max(...imgPts.map(p=>p.x)));
 const minY=Math.floor(Math.min(...imgPts.map(p=>p.y))),maxY=Math.ceil(Math.max(...imgPts.map(p=>p.y)));
 const cropW=maxX-minX,cropH=maxY-minY;
 if(cropW<8||cropH<8)return msg('오릴 영역이 너무 작아요. 조금 더 크게 선택해 주세요.');
 const out=document.createElement('canvas');out.width=Math.max(1,cropW);out.height=Math.max(1,cropH);
 const g=out.getContext('2d',{willReadFrequently:true});
 g.save();g.beginPath();g.moveTo(imgPts[0].x-minX,imgPts[0].y-minY);imgPts.slice(1).forEach(p=>g.lineTo(p.x-minX,p.y-minY));g.closePath();g.clip();g.drawImage(srcImage,-minX,-minY,iw,ih);g.restore();
 const data=g.getImageData(0,0,out.width,out.height).data;let visible=false;for(let i=3;i<data.length;i+=4){if(data[i]>10){visible=true;break}}
 if(!visible)return msg('선택한 부분에서 그림을 찾지 못했어요. 다시 둘러 그려 주세요.');
 const stageMinX=Math.min(...stagePts.map(p=>p.x)),stageMaxX=Math.max(...stagePts.map(p=>p.x));
 const stageMinY=Math.min(...stagePts.map(p=>p.y)),stageMaxY=Math.max(...stagePts.map(p=>p.y));
 remember();
 e.src=out.toDataURL('image/png');e.origin=null;e.premiumKey=null;e.template=null;e.comicCutout=false;
 e.w=Math.max(18,stageMaxX-stageMinX);e.h=Math.max(18,stageMaxY-stageMinY);e.x=(stageMinX+stageMaxX)/2;e.y=(stageMinY+stageMaxY)/2;
 cache.set(e.id,out);render();msg('선택한 부분만 오렸어요. 이제 옮기거나 배경으로 사용할 수 있어요.');
}
function drawCoverImage(g,im){
 const sw=Math.max(1,im.naturalWidth||im.width||W),sh=Math.max(1,im.naturalHeight||im.height||H);
 const scale=Math.max(W/sw,H/sh),dw=sw*scale,dh=sh*scale,dx=(W-dw)/2,dy=(H-dh)/2;
 g.clearRect(0,0,W,H);g.drawImage(im,dx,dy,dw,dh);
}
function drawImageElementToCanvas(g,e,im){
 g.save();
 g.clearRect(0,0,W,H);
 g.translate(e.x,e.y);
 g.rotate(e.rotation||0);
 g.scale(e.flip?-1:1,1);
 g.imageSmoothingEnabled=true;
 g.imageSmoothingQuality='high';
 g.drawImage(im,-e.w/2,-e.h/2,e.w,e.h);
 g.restore();
}
function contextHasPixels(ctx){
 const d=ctx.getImageData(0,0,W,H).data;
 for(let i=3;i<d.length;i+=4)if(d[i]>0)return true;
 return false;
}
// Keep imported backgrounds separate from the flood-fill and ink canvases.
function drawingBackground(){return els.find(e=>e.isDrawingBackground)}
function drawDrawingBackground(ctx){const e=drawingBackground();if(e&&e.visible!==false)drawEl(ctx,e)}
async function setSelectedImageAsBackground(){
 const e=selectedImageElement();if(!e||e.isDrawingBackground)return msg('먼저 가져온 그림을 선택해 주세요.');
 const im=await elementImage(e);if(selected()!==e)return;
 const iw=im.naturalWidth||im.width,ih=im.naturalHeight||im.height;
 const scale=Math.max(W/iw,H/ih);
 // Preserve source pixels and aspect ratio; center-cover the square canvas.
 const bg={id:eId(),kind:'image',src:e.src,origin:e.origin,premiumKey:e.premiumKey,expression:e.expression,variant:e.variant,x:W/2,y:H/2,w:iw*scale,h:ih*scale,rotation:0,flip:!!e.flip,opacity:1,visible:true,locked:true,aboveInk:false,isDrawingBackground:true};
 if(!bg.src&&!bg.origin&&!bg.premiumKey)bg.src=im.toDataURL('image/png');
 remember();for(const old of els.filter(x=>x.isDrawingBackground))cache.delete(old.id);
 els=els.filter(x=>!x.isDrawingBackground);e.visible=false;els.unshift(bg);cache.set(bg.id,im);sel=null;
 resetDrawingZoom();setMode('select');msg('그림판 전체에 배경을 채웠어요. 원본은 그림 층 관리에서 다시 볼 수 있어요.');
}
async function convertBackgroundToImage(){
 const bg=drawingBackground();
 if(!bg)return msg('관리할 새 배경이 없어요. 이전 버전의 배경은 색칠과 합쳐져 있어요.');
 await elementImage(bg);remember();bg.isDrawingBackground=false;bg.locked=false;bg.visible=true;sel=bg.id;setMode('select');msg('배경을 일반 그림으로 바꿨어요.');
}
function clearDrawingBackground(){
 const bg=drawingBackground();if(!bg)return msg('관리할 새 배경이 없어요. 이전 버전의 배경은 색칠과 합쳐져 있어요.');
 remember();els=els.filter(e=>e!==bg);cache.delete(bg.id);if(sel===bg.id)sel=null;render();msg('배경만 지웠어요. 색칠과 다른 그림은 남아 있어요.');
}
function traceDrawingBackground(){
 const bg=drawingBackground();if(!bg||bg.visible===false)return msg('먼저 배경을 표시해 주세요.');
 if(precise||cutoutEdit)return msg('현재 편집을 먼저 끝내 주세요.');
 beginTraceAssist(bg);
}
function cropDrawingBackground(){
 const bg=drawingBackground();if(!bg||bg.visible===false)return msg('먼저 배경을 표시해 주세요.');
 if(precise||cutoutEdit)return msg('현재 편집을 먼저 끝내 주세요.');
 sel=bg.id;beginImageCrop('imageCropLasso');
}
async function registerSelectedAsBackground(){
 const e=selectedImageElement();if(!e)return msg('먼저 가져온 그림을 선택해 주세요.');
 const im=await elementImage(e),bg=cv(),g=bg.getContext('2d');drawCoverImage(g,im);
 const name=prompt('배경 이름',layerName(e));if(name===null||!name.trim())return;
 const out=document.createElement('canvas');const scale=Math.min(1,960/Math.max(im.width,im.height));out.width=Math.max(1,Math.round(im.width*scale));out.height=Math.max(1,Math.round(im.height*scale));const ctx=out.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,out.width,out.height);ctx.drawImage(im,0,0,out.width,out.height);
 window.webtoonRegisterBackground({name:name.trim(),src:out.toDataURL('image/jpeg',.86)});
 msg('웹툰 배경으로 등록했어요. 웹툰 만들기/꾸미기에서 배경 선택 목록의 「내가 넣은 배경」에서 고를 수 있어요.');
}
function syncCutoutElement(){
 if(!cutoutEdit)return;
 const e=els.find(q=>q.id===cutoutEdit.id);
 if(!e)return;
 e.src=cutoutEdit.canvas.toDataURL('image/png');
 e.origin=null;e.premiumKey=null;e.template=null;
 cache.set(e.id,cutoutEdit.canvas);
}
function stopCutoutEdit(announce){
 if(!cutoutEdit)return;
 syncCutoutElement();cutoutEdit=null;
 comicEditUi();
 if(announce)msg('주인공 부분 수정을 마쳤어요. 이제 이동하거나 다음 컷으로 이어 갈 수 있어요.');
}
async function startCutoutEdit(){
 if(!comic){msg('먼저 내 그림으로 웹툰 만들기를 시작해 주세요.');return}
 const e=activeCutoutElement();
 if(!e){msg('먼저 오려낸 주인공을 하나 선택해 주세요.');return}
 const existing=cache.get(e.id)||await imload(e.src);
 const base=document.createElement('canvas');
 base.width=Math.max(1,Math.round(existing.naturalWidth||existing.width||e.w||1));
 base.height=Math.max(1,Math.round(existing.naturalHeight||existing.height||e.h||1));
 base.getContext('2d',{willReadFrequently:true}).drawImage(existing,0,0,base.width,base.height);
 cutoutEdit={id:e.id,canvas:base,ctx:base.getContext('2d',{willReadFrequently:true})};
 cache.set(e.id,base);syncCutoutElement();setMode('pen');comicEditUi();render();
 msg('선택한 주인공만 부분 수정할 수 있어요. 위쪽의 연필·붓·지우개를 골라서 고쳐 보세요.');
}
function editingCutout(){return !!(cutoutEdit&&['pen','brush','eraser'].includes(tool)&&els.some(q=>q.id===cutoutEdit.id))}
function drawOnCutout(a,b){
 if(!cutoutEdit)return false;
 const e=els.find(q=>q.id===cutoutEdit.id);
 if(!e)return false;
 const g=cutoutEdit.ctx,iw=cutoutEdit.canvas.width,ih=cutoutEdit.canvas.height;
 const la=localPt(e,a),lb=localPt(e,b);
 const ax=(la.x/Math.max(1,e.w)+0.5)*iw, ay=(la.y/Math.max(1,e.h)+0.5)*ih;
 const bx=(lb.x/Math.max(1,e.w)+0.5)*iw, by=(lb.y/Math.max(1,e.h)+0.5)*ih;
 const baseWidth=tool==='brush'&&thick>1?thick*1.8:thick;
 const scale=((iw/Math.max(1,e.w))+(ih/Math.max(1,e.h)))/2;
 const width=Math.max(1,baseWidth*scale);
 g.save();g.globalCompositeOperation=tool==='eraser'?'destination-out':'source-over';
 g.lineWidth=width;g.strokeStyle=ink;g.fillStyle=ink;g.lineCap='round';g.lineJoin='round';
 g.beginPath();g.moveTo(ax,ay);g.lineTo(bx,by);g.stroke();
 if(ax===bx&&ay===by){g.beginPath();g.arc(ax,ay,width/2,0,Math.PI*2);g.fill()}
 g.restore();
 cache.set(e.id,cutoutEdit.canvas);scheduleObjectRender();
 return true;
}
function comicEditUi(){
 if(cutoutEdit){const chosen=selected();if(!chosen||chosen.id!==cutoutEdit.id){syncCutoutElement();cutoutEdit=null;}}
 const editBtn=$('dwComicEditCharacter'),doneBtn=$('dwComicEditDone'),status=$('dwComicEditStatus');
 const chosen=activeCutoutElement();
 if(editBtn)editBtn.disabled=!chosen;
 if(doneBtn)doneBtn.hidden=!cutoutEdit;
 if(status)status.textContent=cutoutEdit?'선택한 주인공만 부분 수정 중이에요. 연필·붓·지우개로 일부를 고치고, 다 되면 수정 끝내기를 눌러 주세요.':(chosen?'선택한 주인공을 부분 수정할 수 있어요. 「주인공 부분 수정」을 눌러 보세요.':'오려낸 주인공을 먼저 선택하면 부분 수정할 수 있어요.');
}
function shapePath(c,e){c.beginPath();const w=e.w,h=e.h,t=e.shape;if(t==='circle'||t==='ellipse'){c.ellipse(0,0,w/2,h/2,0,0,Math.PI*2);return}if(t==='rect'){c.rect(-w/2,-h/2,w,h);return}if(t==='round'){c.roundRect(-w/2,-h/2,w,h,Math.min(24,w/5,h/5));return}let pts=[];if(t==='triangle')pts=[[0,-.55],[.55,.5],[-.55,.5]];else if(t==='star'){for(let i=0;i<10;i++){let a=i*Math.PI/5-Math.PI/2,r=i%2?.23:.52;pts.push([r*Math.cos(a),r*Math.sin(a)])}}else if(t==='heart'){for(let i=0;i<=90;i++){let a=i*Math.PI*2/90;pts.push([16*Math.sin(a)**3/38,-(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a))/38])}}else if(t==='cloud')pts=[[-.47,.3],[-.53,.06],[-.37,-.13],[-.18,-.13],[-.12,-.38],[.14,-.42],[.35,-.2],[.48,-.16],[.59,.08],[.47,.3]];else if(t==='bubble')pts=[[-.52,-.38],[.51,-.38],[.51,.25],[.05,.25],[-.2,.52],[-.18,.25],[-.52,.25]];if(pts.length){c.moveTo(pts[0][0]*w,pts[0][1]*h);pts.slice(1).forEach(p=>c.lineTo(p[0]*w,p[1]*h));c.closePath()}}
function drawBubbleLetters(c,e){
 const text=String(e.text||'').trim();if(!text)return;
 const maxW=Math.max(30,e.w*.77),maxH=Math.max(25,e.h*.59);
 let font=Math.min(34,Math.max(12,e.w/8)),lines=[];
 function wrap(){lines=[];for(const paragraph of text.split('\n')){let line='';for(const ch of paragraph){if(c.measureText(line+ch).width>maxW&&line){lines.push(line);line=ch}else line+=ch}lines.push(line)} }
 do{c.font=`bold ${Math.floor(font)}px sans-serif`;wrap();if(lines.length*font*1.23<=maxH)break;font-=2}while(font>11);
 c.save();c.beginPath();c.rect(-maxW/2,-e.h*.30,maxW,maxH);c.clip();c.fillStyle='#282235';c.textAlign='center';c.textBaseline='middle';c.font=`bold ${Math.floor(font)}px sans-serif`;
 const gap=font*1.22,top=-(lines.length-1)*gap/2-e.h*.055;lines.forEach((line,i)=>c.fillText(line,0,top+i*gap,maxW));c.restore();
}
function drawEl(c,e){c.save();c.globalAlpha=e.opacity??1;c.translate(e.x,e.y);c.rotate(e.rotation||0);c.scale(e.flip?-1:1,1);if(e.kind==='shape'){shapePath(c,e);if(e.fill!==null){c.fillStyle=e.fill||'#e6a5d5';c.fill()}if(e.stroke!==null){c.strokeStyle=e.stroke||'#805b96';c.lineWidth=5;c.stroke()}if(e.shape==='bubble'&&e.text){drawBubbleLetters(c,e)}}else{const im=cache.get(e.id);if(im){c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';c.drawImage(im,-e.w/2,-e.h/2,e.w,e.h)}}c.restore()}
function compose(c,white=false){c.clearRect(0,0,W,H);if(white){c.fillStyle='white';c.fillRect(0,0,W,H)}drawDrawingBackground(c);c.drawImage(under,0,0);orderedLayers().forEach(e=>{if(e.visible!==false&&layerBand(e)===1)drawEl(c,e)});c.drawImage(paint,0,0);orderedLayers().forEach(e=>{if(e.visible!==false&&layerBand(e)>=2)drawEl(c,e)})}
function selected(){return els.find(e=>e.id===sel)}
function toggleObjectLock(e){if(!e)return;remember();e.locked=!e.locked;if(e.locked&&sel===e.id){sel=null;resetPointerState();}render();}
function setMode(mode){if(mode!=='assetLasso')clearAssetDraft();if(mode==='select'){panMode=false;panPointer=null;navTouches.clear();pinch=null;if(panButton){panButton.setAttribute('aria-pressed','false');panButton.textContent='✋ 확대 화면 이동';}}if(mode!=='imageCropLasso'&&precise){releasePreciseLock();precise=null;precisePointer=null;$('dwPrecisePreview').hidden=true;}resetPointerState();tool=mode;document.querySelectorAll('[data-dw-tool]').forEach(b=>b.classList.toggle('active',b.dataset.dwTool===mode));render()}
function listLayers(){traceStyleUi();const root=$('dwLayerList');$('dwTraceManage').hidden=!els.some(e=>e.traceGuide)||!!precise;$('dwTraceMerge').disabled=traceObjects().length<2;$('dwTraceUngroup').disabled=!selected()?.traceGroup;$('dwTraceCommit').disabled=!selected()?.traceGuide||selected()?.visible===false;root.replaceChildren();if(!els.length){root.textContent='그림을 추가하면 이곳에서 각각 선택할 수 있어요.';return}for(const e of orderedLayers().reverse()){
 const row=document.createElement('div');if(precise||tool==='assetLasso')row.style.pointerEvents='none';row.className='dw-layer-row'+(sel===e.id?' selected':'');const nm=document.createElement('button');nm.type='button';nm.className='dw-layer-name';nm.textContent=layerName(e);nm.onclick=()=>{if(e.isDrawingBackground)return msg('가져온 그림 활용하기에서 배경 따라그리기 또는 배경 오리기를 눌러 주세요.');if(e.locked)return msg('잠긴 그림이에요. 풀기를 누른 뒤 선택해 주세요.');sel=e.id;if(e.traceGuide)$('dwTraceFold').open=true;setMode('select')};row.append(nm);
 const add=(label,act)=>{const b=document.createElement('button');b.type='button';b.className='dw-layer-action';b.textContent=label;b.onclick=act;row.append(b)};
 add(e.visible===false?'보기':'숨기기',()=>{remember();e.visible=e.visible===false;render()});if(e.isDrawingBackground){add('지우기',()=>clearDrawingBackground());root.append(row);continue;}add(e.locked?'풀기':'잠그기',()=>toggleObjectLock(e));add('앞으로',()=>{sel=e.id;order(1)});add('뒤로',()=>{sel=e.id;order(-1)});add('지우기',()=>remove(e.id));root.append(row)
 }}
function showFloating(e){const f=$('dwFloating');if(!f)return;f.hidden=!(e&&tool==='select');if(!e||tool!=='select')return;$('dwFloatingName').textContent=layerName(e)}
function paintFinishedStroke(){
 // A Pencil lift must not synchronously rebuild the layer list / every editor control.
 // Use one 1280px composition for the artwork; only selection edits need full UI.
 if(!document.hidden)compose(X,$('dwShowBackground').checked);
}
function render(){if(tool==='select'&&selected()?.locked&&!precise)sel=null;stopInk();compose(X,$('dwShowBackground').checked);const e=selected();if(e&&tool==='select'){
 X.save();X.translate(e.x,e.y);X.rotate(e.rotation||0);X.strokeStyle='#7047ad';X.lineWidth=2;X.setLineDash([7,5]);X.strokeRect(-e.w/2-4,-e.h/2-4,e.w+8,e.h+8);X.setLineDash([]);
 const dots=[[-e.w/2,-e.h/2],[e.w/2,-e.h/2],[-e.w/2,e.h/2],[e.w/2,e.h/2]];dots.forEach(([x,y])=>{X.fillStyle='white';X.strokeStyle='#8052bb';X.lineWidth=3;X.beginPath();X.arc(x,y,9,0,2*Math.PI);X.fill();X.stroke()});X.beginPath();X.moveTo(0,-e.h/2);X.lineTo(0,-e.h/2-35);X.stroke();X.beginPath();X.arc(0,-e.h/2-35,11,0,2*Math.PI);X.fillStyle='#f7eafb';X.fill();X.stroke();X.restore();}
 showFloating(e);const detail=$('dwObjectDetails');detail.hidden=!(e&&tool==='select'&&(e.kind==='shape'||e.origin));$('dwObjectControls').hidden=detail.hidden;if(e){$('dwShapeStyling').hidden=e.kind!=='shape';$('dwHeroStyling').hidden=!e.origin;if(e.kind==='shape'){$('dwObjectColor').value=e.fill||'#d76eab';$('dwObjectStroke').value=e.stroke||'#765a91';$('dwNoFill').checked=e.fill===null;$('dwNoStroke').checked=e.stroke===null}if(e.origin)$('dwSelectedHeroMode').value=e.variant||'original'}
 // Keep the one-tap floating controls synchronized with the actual selected layer.
 const floatingActive=!!(e&&tool==='select');
 const floatShape=$('dwFloatingShape'),floatHero=$('dwFloatingHero');
 if(floatShape){floatShape.hidden=!(floatingActive&&e.kind==='shape');if(!floatShape.hidden){
   $('dwFloatFill').value=e.fill||'#d76eab';$('dwFloatNoFill').checked=e.fill===null;
   $('dwFloatStroke').value=e.stroke||'#765a91';$('dwFloatNoStroke').checked=e.stroke===null;
 }}
 const bubbleEditor=$('dwBubbleTextEditor');if(bubbleEditor){bubbleEditor.hidden=!(floatingActive&&e.kind==='shape'&&e.shape==='bubble');if(!bubbleEditor.hidden&&document.activeElement!==$('dwBubbleText'))$('dwBubbleText').value=e.text||''}
 if(floatHero){floatHero.hidden=!(floatingActive&&e.origin);if(!floatHero.hidden)$('dwFloatHeroMode').value=e.variant||'original'}
 comicEditUi();imageActionUi();listLayers()}
// Raw pixels avoid blocking iPad Safari to PNG-encode the whole drawing at every new stroke.
function snap(){syncCutoutElement();return {a:U.getImageData(0,0,W,H),b:P.getImageData(0,0,W,H),els:clone(els),sel}}
function remember(){clearAssetDraft();history.push(snap());if(history.length>15)history.shift();redo.length=0}
async function refreshImages(){cache.clear();await Promise.all(els.filter(e=>e.kind==='image').map(async e=>{try{if(e.origin)await ensureDrawingHeroArt(e.origin);let src=e.premiumKey?propSrc(e.premiumKey):e.origin?heroSrc(e.origin,e.expression||'기뻐요'):e.src;if(!src)return;let im=await imload(src);if(e.variant==='outline'&&e.origin){im=await imload(await outline(im))}cache.set(e.id,im)}catch(err){console.warn('그림 불러오기 실패',err)}}))}
async function restore(s){clearAssetDraft();cutoutEdit=null;els=clone(s.els||[]);sel=s.sel||null;U.clearRect(0,0,W,H);P.clearRect(0,0,W,H);if(s.a instanceof ImageData&&s.b instanceof ImageData){U.putImageData(s.a,0,0);P.putImageData(s.b,0,0)}else{const [a,b]=await Promise.all([imload(s.a),imload(s.b)]);U.drawImage(a,0,0,W,H);P.drawImage(b,0,0,W,H)}await refreshImages();render()}
async function undo(a,b){if(!a.length)return;b.push(snap());if(b.length>15)b.shift();await restore(a.pop())}
$('dwUndo').onclick=()=>{if(precise){precise.strokes.pop();preciseGuide();imageActionUi();return}undo(history,redo).catch(err=>msg(err.message))};$('dwRedo').onclick=()=>{if(precise)return;undo(redo,history).catch(err=>msg(err.message))};
function pt(ev){const r=C.getBoundingClientRect();return {x:(ev.clientX-r.left)*W/r.width,y:(ev.clientY-r.top)*H/r.height}}
function localPt(e,p){const dx=p.x-e.x,dy=p.y-e.y,a=-(e.rotation||0);return {x:dx*Math.cos(a)-dy*Math.sin(a),y:dx*Math.sin(a)+dy*Math.cos(a)}}
function hit(e,p){const a=localPt(e,p);return Math.abs(a.x)<e.w/2+9&&Math.abs(a.y)<e.h/2+9}
function hitHandle(e,p){const a=localPt(e,p);if(Math.abs(a.x)<18&&Math.abs(a.y+e.h/2+35)<18)return'rotate';if(Math.abs(Math.abs(a.x)-e.w/2)<20&&Math.abs(Math.abs(a.y)-e.h/2)<20)return'resize';return null}
function canSelect(e){return !!e&&!e.isDrawingBackground&&e.visible!==false&&!e.locked;}
function pick(p){const current=selected();if(current?.traceGuide&&canSelect(current)&&hit(current,p))return current;for(const e of orderedLayers().reverse())if(canSelect(e)&&hit(e,p))return e;return null}
function pen(a,b){
 const width=tool==='brush'&&thick>1?thick*1.8:thick,eraser=tool==='eraser';
 if(editingCutout()&&drawOnCutout(a,b))return;
 for(const ctx of (eraser?[P]:[P,L])){
  ctx.save();ctx.globalCompositeOperation=eraser?'destination-out':'source-over';
  ctx.lineWidth=width;ctx.strokeStyle=ink;ctx.fillStyle=ink;
  ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();
  if(a.x===b.x&&a.y===b.y){ctx.beginPath();ctx.arc(a.x,a.y,width/2,0,Math.PI*2);ctx.fill()}ctx.restore();
 }
}
// Smart fill: bridge small breaks in hand-drawn contours before filling.
// All work runs only on the user's bucket tap, never during Pencil movement.
function closeBarrier(mask,r){
 const n=W*H,tmp=new Uint8Array(n),wide=new Uint8Array(n),tmp2=new Uint8Array(n),closed=new Uint8Array(n);
 // Separable dilation followed by erosion: gently closes gaps no wider than 2r.
 for(let y=0;y<H;y++){const row=y*W;for(let x=0;x<W;x++){
  let v=0;for(let j=Math.max(0,x-r);j<=Math.min(W-1,x+r);j++){if(mask[row+j]){v=1;break}}tmp[row+x]=v;
 }}
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  let v=0;for(let j=Math.max(0,y-r);j<=Math.min(H-1,y+r);j++){if(tmp[j*W+x]){v=1;break}}wide[y*W+x]=v;
 }
 for(let y=0;y<H;y++){const row=y*W;for(let x=0;x<W;x++){
  let v=1;for(let j=Math.max(0,x-r);j<=Math.min(W-1,x+r);j++){if(!wide[row+j]){v=0;break}}tmp2[row+x]=v;
 }}
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  let v=1;for(let j=Math.max(0,y-r);j<=Math.min(H-1,y+r);j++){if(!tmp2[j*W+x]){v=0;break}}closed[y*W+x]=v;
 }
 return closed;
}
function flood(p){
 compose(S,false);
 const pixels=S.getImageData(0,0,W,H).data;
 const px=Math.floor(p.x),py=Math.floor(p.y);
 if(px<0||px>=W||py<0||py>=H)return;
 const pos=py*W+px,si=pos*4;
 const seed=[pixels[si],pixels[si+1],pixels[si+2],pixels[si+3]];
 const rgb=[1,3,5].map(j=>parseInt(ink.slice(j,j+2),16));
 const smart=$('dwSmartFill')?.checked!==false;
 if(!smart){
  // Original exact fill is available for large open areas and backgrounds.
  const result=U.getImageData(0,0,W,H),out=result.data;
  const q=new Int32Array(W*H),seen=new Uint8Array(W*H);let head=0,tail=1;q[0]=pos;seen[pos]=1;
  while(head<tail){const k=q[head++],i=k*4;
   if(Math.abs(pixels[i]-seed[0])+Math.abs(pixels[i+1]-seed[1])+Math.abs(pixels[i+2]-seed[2])>40||Math.abs(pixels[i+3]-seed[3])>90)continue;
   out[i]=rgb[0];out[i+1]=rgb[1];out[i+2]=rgb[2];out[i+3]=255;
   const x=k%W,y=(k/W)|0;
   if(x>0&&!seen[k-1]){seen[k-1]=1;q[tail++]=k-1}
   if(x<W-1&&!seen[k+1]){seen[k+1]=1;q[tail++]=k+1}
   if(y>0&&!seen[k-W]){seen[k-W]=1;q[tail++]=k-W}
   if(y<H-1&&!seen[k+W]){seen[k+W]=1;q[tail++]=k+W}
  }
  U.putImageData(result,0,0);return;
 }
 // Each pixel with a noticeably different colour is a possible boundary;
 // preserve the artist's own outlines and decorations rather than painting over them.
 const n=W*H,barrier=new Uint8Array(n);
 for(let k=0,i=0;k<n;k++,i+=4){
  const diff=Math.abs(pixels[i]-seed[0])+Math.abs(pixels[i+1]-seed[1])+Math.abs(pixels[i+2]-seed[2]);
  const light=(pixels[i]*3+pixels[i+1]*6+pixels[i+2])/10;
  barrier[k]=(pixels[i+3]>80&&(diff>105||light<120&&light<(seed[0]*3+seed[1]*6+seed[2])/10-28))?1:0;
 }
 // Work conservatively: try an 8px gap first, then at most ~16px.
 // Never write into the canvas if the candidate touches an edge or is too large.
 function enclosedRegion(wall){
  if(wall[pos])return null;
  const q=new Int32Array(n),seen=new Uint8Array(n);
  let head=0,tail=1,edge=false,minX=W,maxX=0,minY=H,maxY=0;
  q[0]=pos;seen[pos]=1;
  // Large closed faces can cover more than 42% of the drawing.
  // The open-to-canvas-edge check below, not a small area cap, protects the page.
  const limit=Math.floor(n*.94);
  while(head<tail){
   const k=q[head++],x=k%W,y=(k/W)|0;
   if(x===0||x===W-1||y===0||y===H-1){edge=true;break}
   minX=Math.min(minX,x);maxX=Math.max(maxX,x);
   minY=Math.min(minY,y);maxY=Math.max(maxY,y);
   if(tail>limit)return null;
   if(x>0&&!seen[k-1]&&!wall[k-1]){seen[k-1]=1;q[tail++]=k-1}
   if(x<W-1&&!seen[k+1]&&!wall[k+1]){seen[k+1]=1;q[tail++]=k+1}
   if(y>0&&!seen[k-W]&&!wall[k-W]){seen[k-W]=1;q[tail++]=k-W}
   if(y<H-1&&!seen[k+W]&&!wall[k+W]){seen[k+W]=1;q[tail++]=k+W}
  }
  if(edge||head<12)return null;
  // A narrow open line can make an implausibly huge paint region.
  if((maxX-minX+1)*(maxY-minY+1)>n*.97)return null;
  return {q,count:head};
 }
 let region=null;
 for(const radius of [2,4,8,12]){
  region=enclosedRegion(closeBarrier(barrier,radius));
  if(region)break;
 }
 if(!region){msg('이 영역의 선이 도화지 가장자리와 이어져 있거나 빈틈이 있을 수 있어요. 선을 확인한 뒤 안쪽을 눌러 주세요.');return}
 const result=U.getImageData(0,0,W,H),out=result.data;
 let changed=0;
 for(let j=0;j<region.count;j++){
  const k=region.q[j],i=k*4;
  // Do not recolor the child's existing lines or small decorations.
  if(barrier[k])continue;
  out[i]=rgb[0];out[i+1]=rgb[1];out[i+2]=rgb[2];out[i+3]=255;changed++;
 }
 if(changed)U.putImageData(result,0,0);
}

function resetPointerState(){
 comicSelectBox=null;precisePointer=null;clearComicGuide();if(precise)preciseGuide();
 if(objectFrame){cancelAnimationFrame(objectFrame);objectFrame=0}
 if(active!==null){try{if(C.hasPointerCapture(active))C.releasePointerCapture(active)}catch(_){}}
 stopInk();active=null;activePointerType=null;last=null;drag=null;gesture=null;touchPoints.clear();
}
function down(ev){
 if(panMode&&zoomRatio>1)return;
 if(tool==='imageCropLasso'){preciseStart(ev);return;}
 if(tool==='assetLasso'||tool==='comicCrop'||tool==='comicLasso'||tool==='imageCropRect'||tool==='imageCropLasso'){
  if(tool==='assetLasso')clearAssetDraft();
  if(tool==='comicCrop'||tool==='comicLasso'){if(!comic)return;}ev.preventDefault();if(comicSelectBox)return;
  // Ignore a palm/finger while Apple Pencil is active in the cutout tool.
  if(ev.pointerType==='touch'&&Date.now()-lastPencilAt<650)return;
  if(ev.pointerType==='pen')lastPencilAt=Date.now();
  const p=pt(ev);comicSelectBox={mode:(tool==='assetLasso'||tool==='comicLasso'||tool==='imageCropLasso')?'lasso':'rect',id:ev.pointerId,start:p,end:p,points:[p]};
  try{C.setPointerCapture(ev.pointerId)}catch(_){}showComicGuide();return
 }
 // Never allow a palm to replace an active Pencil stroke. Delay touch drawing
 // briefly after Pencil activity to avoid a stray finger mark when lifting it.
 if(tool!=='select'&&ev.pointerType==='touch'&&
    (activePointerType==='pen'||Date.now()-lastPencilAt<650))return;
 if(ev.pointerType==='pen')lastPencilAt=Date.now();
 // Palm rejection: a finger must never cancel or claim an active Pencil stroke.
 if(active!==null&&ev.pointerType==='touch'&&tool!=='select')return;
 if(active!==null){
   // iPadOS sometimes drops pointerup/capture while switching to palm rejection.
   // A new Pencil stroke must never be blocked by an orphaned pointer ID.
   if(tool!=='select' && ev.pointerId!==active && touchPoints.size<=1){resetPointerState()}
   else if(tool!=='select'||ev.pointerId===active)return;
 }
 if(active!==null){
   ev.preventDefault();const p=pt(ev);touchPoints.set(ev.pointerId,p);
   try{C.setPointerCapture(ev.pointerId)}catch(_){}
   const e=selected(),first=touchPoints.get(active);
   if(e&&!e.locked&&first){const center={x:(first.x+p.x)/2,y:(first.y+p.y)/2};
     gesture={id:e.id,baseDistance:Math.max(1,Math.hypot(first.x-p.x,first.y-p.y)),baseAngle:Math.atan2(p.y-first.y,p.x-first.x),center,ox:e.x,oy:e.y,ow:e.w,oh:e.h,rotation:e.rotation||0};drag=null;
   }return;
 }
 ev.preventDefault();const p=pt(ev);active=ev.pointerId;activePointerType=ev.pointerType;lastPointerActivity=Date.now();last=p;touchPoints.set(ev.pointerId,p);try{C.setPointerCapture(active)}catch(_){}
 if(tool==='select'){
  let e=selected();let action=canSelect(e)?hitHandle(e,p):null;if(!action){e=pick(p);action=e?'move':null}sel=e?.id||null;drag=null;if(e&&!e.locked){remember();const a=localPt(e,p);drag={action,p,ox:e.x,oy:e.y,ow:e.w,oh:e.h,angle:e.rotation||0,startAngle:Math.atan2(p.y-e.y,p.x-e.x),dist:Math.hypot(a.x,a.y)}}
 }else{remember();if(tool==='bucket'){flood(p);active=null;render()}else{const cutoutNow=editingCutout();if(!cutoutNow&&tool==='eraser')prepareInk();clearLive();pen(p,p);if(!cutoutNow&&tool==='eraser')drawInkFrame()}}if(tool==='select')render()}
let objectFrame=0;function scheduleObjectRender(){if(!objectFrame)objectFrame=requestAnimationFrame(()=>{objectFrame=0;render()})}
function move(ev){if(panMode&&zoomRatio>1)return;if(tool==='imageCropLasso'){if(ev.pointerId===precisePointer){ev.preventDefault();preciseSample(ev);preciseGuide();}return;}if(tool==='assetLasso'||tool==='comicCrop'||tool==='comicLasso'||tool==='imageCropRect'||tool==='imageCropLasso'){
 if(comicSelectBox&&ev.pointerId===comicSelectBox.id){
  ev.preventDefault();const p=pt(ev);comicSelectBox.end=p;
  if(comicSelectBox.mode==='lasso'){
   const a=comicSelectBox.points.at(-1);
   if(Math.hypot(p.x-a.x,p.y-a.y)>=2 && comicSelectBox.points.length<1800)comicSelectBox.points.push(p);
  }
  showComicGuide()
 }return
}if(ev.pointerId!==active&&!touchPoints.has(ev.pointerId))return;
 if(ev.pointerId===active){lastPointerActivity=Date.now();if(activePointerType==='pen')lastPencilAt=Date.now()}
 ev.preventDefault();const p=pt(ev);
 if(touchPoints.has(ev.pointerId))touchPoints.set(ev.pointerId,p);
 if(gesture&&touchPoints.size>=2){const [a,b]=[...touchPoints.values()];const e=selected();if(e&&e.id===gesture.id){
   const distance=Math.hypot(a.x-b.x,a.y-b.y),ratio=Math.max(.15,Math.min(6,distance/gesture.baseDistance));
   const angle=Math.atan2(b.y-a.y,b.x-a.x);
   e.w=Math.max(18,Math.min(1200,gesture.ow*ratio));e.h=Math.max(18,Math.min(1200,gesture.oh*ratio));
   e.rotation=gesture.rotation+angle-gesture.baseAngle;
   e.x=gesture.ox+(a.x+b.x)/2-gesture.center.x;e.y=gesture.oy+(a.y+b.y)/2-gesture.center.y;
 }scheduleObjectRender();return}
 if(ev.pointerId!==active)return;if(tool==='select'){const e=selected();if(e&&!e.locked&&drag){const dx=p.x-drag.p.x,dy=p.y-drag.p.y;if(drag.action==='move'){e.x=drag.ox+dx;e.y=drag.oy+dy}else if(drag.action==='resize'){let rad=Math.hypot(p.x-e.x,p.y-e.y);let ratio=Math.max(.12,Math.min(8,rad/Math.max(1,drag.dist)));e.w=Math.max(18,Math.min(1200,drag.ow*ratio));e.h=Math.max(18,Math.min(1200,drag.oh*ratio))}else if(drag.action==='rotate'){e.rotation=drag.angle+Math.atan2(p.y-e.y,p.x-e.x)-drag.startAngle}}}else if(tool!=='bucket'){
  // Use predicted-independent coalesced Pencil samples to preserve fast, continuous strokes.
  const samples=typeof ev.getCoalescedEvents==='function'?ev.getCoalescedEvents():null;
  if(samples&&samples.length){const stride=Math.max(1,Math.ceil(samples.length/32));for(let i=0;i<samples.length;i+=stride){const q=pt(samples[i]);pen(last,q);last=q}}
  const cutoutNow=editingCutout();
  if(!last||last.x!==p.x||last.y!==p.y){pen(last||p,p);last=p}
  if(!cutoutNow)scheduleInk();return
 }
 // Object gestures need only paint once per animation frame, not rebuild all layer buttons on every move.
 scheduleObjectRender()}
function end(ev){
 if(panMode&&zoomRatio>1)return;
 if(tool==='imageCropLasso'){preciseEnd(ev);return;}
 if(tool==='assetLasso'||tool==='comicCrop'||tool==='comicLasso'||tool==='imageCropRect'||tool==='imageCropLasso'){
  if(!comicSelectBox||comicSelectBox.id!==ev.pointerId)return;
  ev.preventDefault();
  if(ev.type==='pointercancel'){comicSelectBox=null;clearComicGuide();if(tool==='imageCropRect'||tool==='imageCropLasso'){finishImageCrop(true)}else msg('선택이 취소됐어요. 다시 둘러 그려 주세요.');return}
  const p=pt(ev),b=comicSelectBox;b.end=p;
  if(b.mode==='lasso'&&Math.hypot(p.x-b.points.at(-1).x,p.y-b.points.at(-1).y)>1)b.points.push(p);
  comicSelectBox=null;clearComicGuide();
  if(tool==='imageCropRect'||tool==='imageCropLasso'){cropSelectedImage(b).catch(err=>msg('그림 오리기 오류: '+err.message)).finally(()=>finishImageCrop(false));return}
  if(tool==='assetLasso'){try{previewAsset(b.points)}catch(err){msg(err.message)}return;}
  comicExtract(b).catch(err=>msg('주인공 선택 오류: '+err.message));return
 }
 touchPoints.delete(ev.pointerId);
 // A stray finger/palm pointer must not stop the active Pencil ink cache.
 if(ev.pointerId!==active){if(gesture&&touchPoints.size<2){gesture=null;drag=null}return}
 if(objectFrame){cancelAnimationFrame(objectFrame);objectFrame=0}
 const wasDrawing=tool==='pen'||tool==='brush'||tool==='eraser';
 // Capture the final tip coordinate on Apple Pencil lift (Safari may skip last move).
 if(wasDrawing&&ev.type==='pointerup'&&last){const finish=pt(ev);if(Math.hypot(finish.x-last.x,finish.y-last.y)<90)pen(last,finish)}
 stopInk();gesture=null;touchPoints.clear();active=null;activePointerType=null;drag=null;last=null;
 if(wasDrawing)paintFinishedStroke();else render();
}
// Prevent iPad Safari from selecting/highlighting the whole drawing surface
// during Pencil rests, long presses, double taps, or accidental drag gestures.
// Only the canvas and its noninteractive overlay are guarded. Inputs, menus,
// text fields, and the intentional comic lasso / object selection stay usable.
// View-only magnification; canvas pixels, pencil thickness and saved work do not change.
const zoomView=$('dwZoomViewport'),zoomWrap=$('dwCanvasWrap'),zoomLabel=$('dwZoomLevel');
let zoomRatio=1,panMode=false,panPointer=null;

function resetDrawingZoom(){
 navTouches.clear();pinch=null;panPointer=null;panMode=false;
 if(panButton){panButton.setAttribute('aria-pressed','false');panButton.textContent='✋ 확대 화면 이동';}
 zoomTo(1);
 if(zoomView){zoomView.scrollLeft=0;zoomView.scrollTop=0;}
}
function zoomTo(value){
 if(!zoomView||!zoomWrap)return;
 const oldSize=zoomWrap.getBoundingClientRect().width||zoomView.clientWidth||640;
 const centerX=(zoomView.scrollLeft+zoomView.clientWidth/2)/oldSize,centerY=(zoomView.scrollTop+zoomView.clientHeight/2)/oldSize;
 zoomRatio=Math.max(1,Math.min(20,value));
 zoomWrap.style.setProperty('--dw-zoom-width',(zoomRatio*100)+'%');
 zoomView.style.maxHeight=zoomRatio>1?'min(75vh,790px)':'none';
 if(zoomLabel)zoomLabel.textContent=Math.round(zoomRatio*100)+'%';
 if(precise)requestAnimationFrame(preciseGuide);
 requestAnimationFrame(()=>{const size=zoomWrap.getBoundingClientRect().width;zoomView.scrollLeft=zoomRatio===1?0:Math.max(0,centerX*size-zoomView.clientWidth/2);zoomView.scrollTop=zoomRatio===1?0:Math.max(0,centerY*size-zoomView.clientHeight/2)});
}
for(const b of document.querySelectorAll('[data-dw-zoom]'))b.addEventListener('click',()=>zoomTo(Number(b.dataset.dwZoom)));
// Touch navigation is independent of the Pencil and of object transforms.
const navTouches=new Map();let pinch=null,navEnabled=true;
const navButton=$('dwTouchNav');
navButton.onclick=()=>{navEnabled=!navEnabled;navTouches.clear();pinch=null;navButton.textContent=navEnabled?'손가락: 화면 이동·확대 (선택 모드 제외)':'손가락: 그리기·객체 조절';navButton.setAttribute('aria-pressed',String(navEnabled));};
function touchNav(ev){
 if(ev.pointerType!=='touch'||(!navEnabled&&!navTouches.has(ev.pointerId)&&!precise))return;
 // In selection mode preserve the original object handles and two-finger transforms.
 // Explicit screen-move mode still routes touches to canvas navigation.
 if(tool==='select'&&!panMode&&!navTouches.has(ev.pointerId))return;
 ev.preventDefault();ev.stopImmediatePropagation();
 if(ev.type==='pointerdown'){
  if(activePointerType==='pen'||precisePointer!==null||Date.now()-lastPencilAt<250)return;
  navTouches.set(ev.pointerId,{x:ev.clientX,y:ev.clientY});try{C.setPointerCapture(ev.pointerId)}catch(_){}
  if(navTouches.size===2){const [a,b]=navTouches.values();const r=zoomView.getBoundingClientRect(),size=zoomWrap.getBoundingClientRect().width;const x=(a.x+b.x)/2-r.left-zoomView.clientLeft,y=(a.y+b.y)/2-r.top-zoomView.clientTop;pinch={distance:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)),ratio:zoomRatio,fx:(zoomView.scrollLeft+x)/size,fy:(zoomView.scrollTop+y)/size};}
 }else if(ev.type==='pointermove'&&navTouches.has(ev.pointerId)){
  const old=navTouches.get(ev.pointerId);navTouches.set(ev.pointerId,{x:ev.clientX,y:ev.clientY});
  if(pinch&&navTouches.size===2){const [a,b]=navTouches.values(),r=zoomView.getBoundingClientRect();const x=(a.x+b.x)/2-r.left-zoomView.clientLeft,y=(a.y+b.y)/2-r.top-zoomView.clientTop;
   zoomRatio=Math.max(1,Math.min(20,pinch.ratio*Math.hypot(a.x-b.x,a.y-b.y)/pinch.distance));zoomWrap.style.setProperty('--dw-zoom-width',(zoomRatio*100)+'%');zoomView.style.maxHeight=zoomRatio>1?'min(75vh,790px)':'none';zoomLabel.textContent=Math.round(zoomRatio*100)+'%';const size=zoomWrap.getBoundingClientRect().width;zoomView.scrollLeft=pinch.fx*size-x;zoomView.scrollTop=pinch.fy*size-y;if(precise)preciseGuide();
  }else if(navTouches.size===1&&zoomRatio>1){zoomView.scrollLeft-=ev.clientX-old.x;zoomView.scrollTop-=ev.clientY-old.y;}
 }else if(ev.type==='pointerup'||ev.type==='pointercancel'||ev.type==='lostpointercapture'){navTouches.delete(ev.pointerId);pinch=null;}
}
for(const type of ['pointerdown','pointermove','pointerup','pointercancel','lostpointercapture'])C.addEventListener(type,touchNav,true);
window.addEventListener('blur',()=>{navTouches.clear();pinch=null;});
const panButton=$('dwPanMode');
if(panButton)panButton.onclick=()=>{panMode=!panMode;panButton.setAttribute('aria-pressed',String(panMode));panButton.textContent=panMode?'✋ 화면 이동 중 · 그리기로 돌아가기':'✋ 확대 화면 이동';resetPointerState()};
if(zoomView){
 const panStart=ev=>{if(!panMode||zoomRatio<=1)return;ev.preventDefault();panPointer={id:ev.pointerId,x:ev.clientX,y:ev.clientY,left:zoomView.scrollLeft,top:zoomView.scrollTop};try{C.setPointerCapture(ev.pointerId)}catch(_){}};
 const panMove=ev=>{if(!panPointer||ev.pointerId!==panPointer.id)return;ev.preventDefault();zoomView.scrollLeft=panPointer.left-(ev.clientX-panPointer.x);zoomView.scrollTop=panPointer.top-(ev.clientY-panPointer.y)};
 C.addEventListener('pointerdown',panStart,true);C.addEventListener('pointermove',panMove,true);
 const panEnd=ev=>{if(panPointer?.id===ev.pointerId)panPointer=null};C.addEventListener('pointerup',panEnd,true);C.addEventListener('pointercancel',panEnd,true);
 // Percentage sizing tracks viewport changes at every zoom level without stale pixel widths.
}

const drawingSurface=$('dwCanvasWrap');
if(drawingSurface){
 const isDrawingSurface=node=>node===C||node===live||node===comicGuide||node===drawingSurface;
 for(const name of ['selectstart','dragstart','contextmenu']){
  drawingSurface.addEventListener(name,ev=>{if(isDrawingSurface(ev.target))ev.preventDefault()},{capture:true});
 }
 // iOS long-touch can trigger native image/canvas callouts even when the
 // PointerEvent stream is active. Disable native gesture defaults locally.
 for(const name of ['gesturestart','gesturechange']){
  drawingSurface.addEventListener(name,ev=>ev.preventDefault(),{passive:false});
 }
 // Native Safari selection menus should never activate on empty drawing UI.
 const drawRoot=$('draw');
 if(drawRoot){
  const editable='button,input,select,textarea,[contenteditable],label,summary,a,option';
  for(const name of ['selectstart','dragstart','contextmenu'])drawRoot.addEventListener(name,ev=>{if(!ev.target.closest?.(editable))ev.preventDefault()},{capture:true});
 }
 C.setAttribute('draggable','false');
 live.setAttribute('draggable','false');
 comicGuide.setAttribute('draggable','false');
}
C.addEventListener('pointerdown',down);C.addEventListener('pointermove',move);
C.addEventListener('pointerup',end);C.addEventListener('pointercancel',end);
// An iPad Safari pointerup may arrive outside the canvas after losing capture.
window.addEventListener('pointerup',ev=>{if(ev.pointerId===active||ev.pointerId===precisePointer)end(ev)},true);
window.addEventListener('pointercancel',ev=>{if(ev.pointerId===active||ev.pointerId===precisePointer)end(ev)},true);
// A stale active pointer must not block subsequent Pencil strokes indefinitely.
// The watchdog only releases the input state; it never removes painted strokes.
setInterval(()=>{if(active!==null&&tool!=='select'&&Date.now()-lastPointerActivity>8500){
 resetPointerState();if(document.getElementById('draw')?.classList.contains('active'))paintFinishedStroke();
}},1500);
C.addEventListener('lostpointercapture',ev=>{
 if(precisePointer===ev.pointerId){precisePointer=null;preciseGuide();return}
 if(comicSelectBox&&comicSelectBox.id===ev.pointerId){comicSelectBox=null;clearComicGuide();return}
 if(ev.pointerId!==active)return;
 // Called by Safari if touch capture is lost without a matching pointerup.
 resetPointerState();render();
});
window.addEventListener('blur',()=>{if(active!==null){resetPointerState();render()}});
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){if(active!==null)resetPointerState();return;}
 if(document.getElementById('draw')?.classList.contains('active')){
  resetPointerState();requestAnimationFrame(()=>paintFinishedStroke());
 }
});
// Tabs change while Safari still thinks Pencil is down: clear input capture only.
document.addEventListener('webtoon:beforeviewchange',()=>{if(tool==='assetLasso')setMode('select');
 if(active!==null||comicSelectBox)resetPointerState();
});
document.addEventListener('webtoon:viewchange',ev=>{
 if(ev.detail?.id!=='draw')return;
 resetPointerState();
 requestAnimationFrame(()=>paintFinishedStroke());
 ensureGalleryLoaded();
});
window.addEventListener('pageshow',()=>{
 if(document.getElementById('draw')?.classList.contains('active')){
  resetPointerState();requestAnimationFrame(()=>paintFinishedStroke());
 }
});
function add(o){remember();const e={id:eId(),kind:'image',x:320,y:320,w:220,h:220,visible:true,locked:false,rotation:0,opacity:1,flip:false,...o};els.push(e);sel=e.id;setMode('select');return e}
async function addIm(src,opts={}){const im=await imload(src);const max=opts.max||380,ratio=Math.min(max/im.width,max/im.height),w=Math.round(im.width*ratio),h=Math.round(im.height*ratio);const e=add({kind:'image',w,h,x:320+((els.length-1)%4)*30,y:310+((els.length-1)%3)*24,variant:opts.variant||'original',opacity:opts.variant==='pale'?.4:1,...opts,src:(opts.origin||opts.premiumKey)?null:src});cache.set(e.id,e.variant==='outline'&&e.origin?await imload(await outline(im)):im);render();return e}
async function outline(im){const c=cv(),g=c.getContext('2d',{willReadFrequently:true});let scale=Math.min(570/im.width,570/im.height);g.drawImage(im,(W-im.width*scale)/2,(H-im.height*scale)/2,im.width*scale,im.height*scale);const d=g.getImageData(0,0,W,H),a=d.data,out=g.createImageData(W,H),p=out.data;for(let y=2;y<H-2;y++)for(let x=2;x<W-2;x++){const i=(y*W+x)*4;if(a[i+3]<96)continue;let edge=false;for(const off of [-4,4,-W*4,W*4])if(a[i+off+3]<96)edge=true;if(edge)for(let oy=-1;oy<=1;oy++)for(let ox=-1;ox<=1;ox++){const j=((y+oy)*W+x+ox)*4;p[j]=75;p[j+1]=52;p[j+2]=89;p[j+3]=255}}g.clearRect(0,0,W,H);g.putImageData(out,0,0);return c.toDataURL()}
// High-resolution image thumbnails and expression picker.
const heroSel=$('dwHeroSource');Object.entries(names).forEach(([id,name])=>{const o=document.createElement('option');o.value=id;o.textContent=name;heroSel.append(o)});
let heroPreviewTicket=0;
async function preview(){const ticket=++heroPreviewTicket,id=heroSel.value,emotion=$('dwExpression').value,img=$('dwHeroPreview');img.style.visibility='hidden';if(!id){img.removeAttribute('src');return;}try{await ensureDrawingHeroArt(id);if(ticket!==heroPreviewTicket)return;const src=heroSrc(id,emotion);if(src){img.src=src;img.style.visibility='visible';}else img.removeAttribute('src');}catch(err){if(ticket===heroPreviewTicket)msg('주인공 그림을 불러오지 못했어요. 다시 선택해 주세요.');}}heroSel.onchange=preview;$('dwExpression').onchange=preview;preview();
$('dwAddHero').onclick=async()=>{const id=heroSel.value,expr=$('dwExpression').value;if(!id)return msg('먼저 주인공을 선택해 주세요.');try{await ensureDrawingHeroArt(id);const src=heroSrc(id,expr);if(!src)return msg('해당 표정의 원화가 아직 준비되지 않았어요.');await addIm(src,{origin:id,expression:expr,variant:$('dwHeroMode').value,max:490});msg('주인공 그림을 추가했어요.')}catch(err){msg('주인공을 불러올 수 없어요: '+err.message)}};
// Simple practice templates remain available and editable.
const templates={rabbit:'🐰',dog:'🐶',cat:'🐱',princess:'👸',crown:'👑',flower:'🌸'};
function templateData(key){const c=cv(),g=c.getContext('2d');g.textAlign='center';g.textBaseline='middle';g.font='390px sans-serif';g.fillStyle='#eee';g.fillText(templates[key],320,320);return c.toDataURL()}
$('dwTemplate').onchange=async ev=>{const key=ev.target.value;if(key!=='blank')try{await addIm(templateData(key),{template:key,max:300})}catch(err){msg(err.message)}ev.target.value='blank'};
$('dwLoadImage').onchange=async ev=>{const file=ev.target.files?.[0];if(!file)return;if(file.size>12*1024*1024)return msg('12MB 이하 그림을 선택해 주세요.');const rdr=new FileReader();rdr.onload=async()=>{try{await addIm(rdr.result,{max:440})}catch(err){msg(err.message)}};rdr.readAsDataURL(file);ev.target.value=''};
const gallery=$('dwPremiumGallery');try{Object.entries(premiumPropImages).forEach(([key,src])=>{if(!src)return;const b=document.createElement('button');b.type='button';const img=new Image();img.src=src;img.alt='';img.loading='lazy';const label=document.createElement('span');label.textContent=key;b.append(img,label);b.onclick=async()=>{try{await addIm(src,{premiumKey:key,max:160});msg('「'+key+'」 추가! 그림에서 직접 움직여 주세요.')}catch(err){msg(err.message)}};gallery.append(b)})}catch(err){gallery.textContent='장식품 자료를 찾지 못했어요.'}
$('dwAddShape').onclick=()=>add({kind:'shape',shape:$('dwShape').value,fill:ink,stroke:'#765a91',w:210,h:180});
$('dwAddTextBubble').onclick=()=>{add({kind:'shape',shape:'bubble',fill:'#ffffff',stroke:'#765a91',w:270,h:190,text:''});$('dwBubbleText').focus()};
$('dwBubbleText').addEventListener('focus',()=>{if(selected()?.shape==='bubble')remember()});
$('dwBubbleText').addEventListener('input',ev=>{const e=selected();if(e?.shape==='bubble'){e.text=ev.target.value;render()}});
$('dwBubbleVoice').onclick=()=>{const t=$('dwBubbleText');t.focus();msg('아이패드 키보드의 🎤 마이크를 눌러 말해 주세요.')};
function order(dest){const i=els.findIndex(e=>e.id===sel);if(i<0)return;const current=els[i];let j=typeof dest==='number'?Math.max(0,Math.min(els.length-1,i+dest)):dest==='front'?els.length-1:0;if(i===j&&dest!=='front'&&dest!=='back'&&!current.traceGuide)return;remember();els.splice(i,1);if(current.traceGuide)current.traceBehind=dest==='back'||dest===-1;current.aboveInk=dest==='front'?true:dest==='back'||(dest===-1&&current.traceGuide)?false:dest===1&&current.traceGuide?true:current.aboveInk;els.splice(Math.min(j,els.length),0,current);render();if(dest==='front')msg('장식품을 펜 그림보다도 앞에 놓았어요.');}
function remove(id){const e=els.find(q=>q.id===id);if(!e||!confirm('「'+layerName(e)+'」만 지울까요? 다른 그림은 남아요.'))return;remember();if(cutoutEdit&&cutoutEdit.id===id)cutoutEdit=null;els=els.filter(q=>q.id!==id);cache.delete(id);if(sel===id)sel=null;render()}
function modify(fn){const e=selected();if(!e)return;remember();fn(e);render()}
const act={back:()=>order('back'),front:()=>order('front'),flip:()=>modify(e=>e.flip=!e.flip),clone:()=>{const e=selected();if(!e)return;const ne=add({...clone(e),id:eId(),x:e.x+25,y:e.y+25});if(e.kind==='image')cache.set(ne.id,cache.get(e.id));render()},delete:()=>remove(sel),deselect:()=>{sel=null;render()}};
document.querySelectorAll('#dwFloating [data-dw-action]').forEach(b=>b.onclick=()=>act[b.dataset.dwAction]());
// Keep legacy controls bound, even though primary controls are a single floating panel.
const handlers={dwObjectSmaller:e=>{e.w*=.83;e.h*=.83},dwObjectBigger:e=>{e.w*=1.2;e.h*=1.2},dwObjectWide:e=>e.w*=1.2,dwObjectTall:e=>e.h*=1.2,dwObjectRotate:e=>e.rotation=(e.rotation||0)+Math.PI/12,dwObjectFlip:e=>e.flip=!e.flip,dwObjectLock:e=>e.locked=!e.locked};Object.entries(handlers).forEach(([id,fn])=>{if($(id))$(id).onclick=()=>modify(fn)});
$('dwObjectFront').onclick=()=>order('front');$('dwObjectBack').onclick=()=>order('back');$('dwObjectUp').onclick=()=>order(1);$('dwObjectDown').onclick=()=>order(-1);$('dwObjectClone').onclick=act.clone;$('dwObjectDelete').onclick=act.delete;
$('dwObjectOpacity').onchange=ev=>modify(e=>e.opacity=Number(ev.target.value)/100);
$('dwObjectColor').onchange=ev=>modify(e=>e.fill=ev.target.value);$('dwObjectStroke').onchange=ev=>modify(e=>e.stroke=ev.target.value);$('dwNoFill').onchange=ev=>modify(e=>e.fill=ev.target.checked?null:$('dwObjectColor').value);$('dwNoStroke').onchange=ev=>modify(e=>e.stroke=ev.target.checked?null:$('dwObjectStroke').value);
$('dwSelectedHeroMode').onchange=async ev=>{const e=selected();if(!e?.origin)return;remember();e.variant=ev.target.value;e.opacity=e.variant==='pale'?.4:1;await refreshImages();render()};
// Context-panel editors modify the underlying same shape/hero element, not a duplicate overlay.
$('dwFloatFill').onchange=ev=>modify(e=>{if(e.kind!=='shape')return;e.fill=ev.target.value});
$('dwFloatNoFill').onchange=ev=>modify(e=>{if(e.kind!=='shape')return;e.fill=ev.target.checked?null:$('dwFloatFill').value});
$('dwFloatStroke').onchange=ev=>modify(e=>{if(e.kind!=='shape')return;e.stroke=ev.target.value});
$('dwFloatNoStroke').onchange=ev=>modify(e=>{if(e.kind!=='shape')return;e.stroke=ev.target.checked?null:$('dwFloatStroke').value});
$('dwFloatHeroMode').onchange=async ev=>{
 const e=selected();if(!e?.origin)return;remember();e.variant=ev.target.value;
 e.opacity=e.variant==='pale'?.4:1;
 try{await refreshImages();render()}catch(err){msg('그림 모습 변경 실패: '+(err.message||err))}
};

const swatches=['#303038','#ffffff','#e7659e','#ed9a58','#f2c455','#78ba8c','#65bdda','#678eda','#9a7bc7','#b16f58'];swatches.forEach(hex=>{const b=document.createElement('button');b.type='button';b.className='dw-swatch';b.style.background=hex;b.title=hex;b.onclick=()=>{ink=hex;$('dwColor').value=hex;sync()};$('dwColors').append(b)});
function sync(){traceInkLabel();[...$('dwColors').children].forEach((b,i)=>b.classList.toggle('selected',swatches[i]===ink))}sync();$('dwColor').oninput=e=>{ink=e.target.value;sync()};$('dwSize').oninput=e=>{$('dwSizeLabel').textContent=thick=Number(e.target.value);traceInkLabel()};$('dwShowBackground').onchange=render;document.querySelectorAll('[data-dw-tool]').forEach(b=>b.onclick=()=>setMode(b.dataset.dwTool));
$('dwBlank').onclick=()=>{if(!confirm('새 도화지를 열까요? 저장하지 않은 그림은 사라집니다.'))return;els=[];sel=null;cache.clear();U.clearRect(0,0,W,H);P.clearRect(0,0,W,H);history=[];redo=[];currentId=null;$('dwName').value='새 그림';resetDrawingZoom();setMode('pen')};
$('dwPreciseUndo').onclick=()=>{if(precise){precise.strokes.pop();preciseGuide();imageActionUi()}};
$('dwPreciseReset').onclick=()=>{if(precise){precise.strokes=[];preciseGuide();imageActionUi()}};
$('dwPreciseShow').onclick=()=>preciseFinish(true);$('dwPreciseDone').onclick=()=>preciseFinish(false);$('dwPreciseCancel').onclick=preciseCancel;$('dwPreciseClose').onclick=()=>{$('dwPrecisePreview').hidden=true};
if($('dwCropImageFree'))$('dwCropImageFree').onclick=()=>beginImageCrop('imageCropLasso');
if($('dwCropImageRect'))$('dwCropImageRect').onclick=()=>beginImageCrop('imageCropRect');
if($('dwTraceAssist'))$('dwTraceAssist').onclick=ev=>{ev.preventDefault();ev.stopPropagation();beginTraceAssist()};$('dwTraceStylePreviewImage').onclick=traceFillTap;$('dwTraceFillAlpha').oninput=()=>{$('dwTraceFillLabel').textContent=$('dwTraceFillAlpha').value+'%';};$('dwTraceStyleApply').onclick=()=>applyTraceStyle();$('dwTraceStylePreview').onclick=()=>applyTraceStyle(true);for(const id of ['dwTraceStyleWidth','dwTraceStyleOpacity'])$(id).oninput=traceStyleLabels;
$('dwTraceUngroup').onclick=()=>ungroupTrace().catch(e=>msg(e.message));$('dwTraceMerge').onclick=()=>mergeTraceObjects().catch(e=>msg(e.message));$('dwTraceCommit').onclick=()=>commitTraceObject().catch(e=>msg(e.message));
for(const id of ['dwTraceLevel','dwTraceClean'])$(id).onchange=()=>{$('dwPrecisePreview').hidden=true;};
if($('dwFinishCrop'))$('dwFinishCrop').onclick=()=>finishImageCrop(true);
if($('dwSetSelectedAsBg'))$('dwSetSelectedAsBg').onclick=()=>setSelectedImageAsBackground().catch(e=>msg('배경 적용 실패: '+e.message));
if($('dwRegisterBg'))$('dwRegisterBg').onclick=()=>registerSelectedAsBackground().catch(e=>msg('배경 등록 실패: '+e.message));
if($('dwBgToImage'))$('dwBgToImage').onclick=()=>convertBackgroundToImage().catch(e=>msg('배경 그림 가져오기 실패: '+e.message));
if($('dwCropBg'))$('dwCropBg').onclick=cropDrawingBackground;
$('dwTraceBg').onclick=traceDrawingBackground;
$('dwTraceBgQuick').onclick=ev=>{ev.preventDefault();ev.stopPropagation();traceDrawingBackground()};
if($('dwClearBg'))$('dwClearBg').onclick=()=>clearDrawingBackground();
function previewPng(){const c=document.createElement('canvas');c.width=1280;c.height=1280;const g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,1280,1280);g.scale(2,2);compose(g,true);return c.toDataURL('image/png')}
$('dwExport').onclick=()=>{const a=document.createElement('a');a.href=previewPng();a.download=($('dwName').value.trim()||'내 그림').replace(/[\\/:*?"<>|]/g,'_')+'.png';a.click()};
// Retain the exact IndexedDB database/store/shape used by C4.5.17.
const DB='webtoon-child-drawing-workshop-v1',STORE='paintings';
function dbopen(){return new Promise((resolve,reject)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains(STORE))r.result.createObjectStore(STORE,{keyPath:'id'})};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
async function tx(mode,fn){const db=await dbopen();try{return await new Promise((resolve,reject)=>{const tran=db.transaction(STORE,mode),req=fn(tran.objectStore(STORE));req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);tran.onabort=()=>reject(tran.error)})}finally{db.close()}}
const all=()=>tx('readonly',s=>s.getAll());
async function save(silent=false){const entry={id:currentId||'drawing-'+Date.now()+'-'+Math.random().toString(36).slice(2,7),name:$('dwName').value.trim()||'내 그림',preview:previewPng(),under:under.toDataURL(),paint:paint.toDataURL(),outline:null,elements:clone(els),updated:Date.now()};const prev=currentId?await tx('readonly',s=>s.get(currentId)):null;if(prev?.registered)entry.registered=true;await tx('readwrite',s=>s.put(entry));currentId=entry.id;await galleryRefresh();if(!silent)msg('그림과 편집 상태를 보관함에 저장했어요!');return entry}
$('dwSave').onclick=()=>save().catch(e=>msg('저장 실패: '+e.message));
async function openSaved(item){if(!confirm('저장한 그림을 다시 열까요? 저장하지 않은 작업은 사라집니다.'))return;const [a,b]=await Promise.all([imload(item.under||cv().toDataURL()),imload(item.paint||cv().toDataURL())]);U.clearRect(0,0,W,H);P.clearRect(0,0,W,H);U.drawImage(a,0,0,W,H);P.drawImage(b,0,0,W,H);els=clone(item.elements||[]);await refreshImages();sel=null;currentId=item.id;history=[];redo=[];$('dwName').value=item.name;resetDrawingZoom();setMode('select');msg('저장한 그림을 다시 열었어요.')}
async function registry(){try{window.webtoonDrawingHeroes=(await all()).filter(q=>q.registered).sort((a,b)=>b.updated-a.updated).map(q=>({id:q.id,name:q.name,preview:q.preview}));window.webtoonDrawingHeroes.push(...(await assetAll()).filter(q=>q.kind==='hero').map(q=>({id:q.id,name:q.name,preview:q.preview})));if(typeof renderCharacterChoices==='function')renderCharacterChoices()}catch(e){console.warn(e)}}
window.webtoonDrawingUnregister=async function(id){if(!confirm('주인공 선택 목록에서 등록을 해제할까요? 원본과 웹툰은 남아요.'))return;if(id.startsWith('asset-'))return msg('주인공·소품 보관함에서 관리해 주세요.');const item=await tx('readonly',s=>s.get(id));if(!item)return;item.registered=false;await tx('readwrite',s=>s.put(item));await registry();await galleryRefresh()};
async function register(item){item.registered=true;await tx('readwrite',s=>s.put(item));await registry();await galleryRefresh();settings.custom=item.preview;settings.hero='custom';settings.studioPrincess=false;settings.studioRecipe=null;if(typeof renderCharacterChoices==='function')renderCharacterChoices();if(typeof switchView==='function')switchView('make');msg('내 그림을 웹툰 주인공으로 등록했어요!')}
$('dwWebtoon').onclick=async()=>{try{await register(await save(true))}catch(e){msg('주인공 등록 실패: '+e.message)}};
async function galleryRefresh(){const box=$('dwGallery');box.replaceChildren();let items=await all();items.sort((a,b)=>b.updated-a.updated);if(!items.length){box.textContent='아직 저장한 그림이 없어요.';return}for(const entry of items){const card=document.createElement('div');card.className='dw-card';const img=new Image();img.loading='lazy';img.decoding='async';img.src=entry.preview;img.alt=entry.name;card.append(img);const title=document.createElement('b');title.textContent=entry.name;card.append(title);const buttons=document.createElement('div');buttons.className='actions';const b=(label,fn)=>{let x=document.createElement('button');x.type='button';x.textContent=label;x.onclick=fn;buttons.append(x)};b('계속 그리기',()=>openSaved(entry).catch(err=>msg(err.message)));b('배경 등록',async()=>{try{const name=prompt('배경 이름',entry.name);if(name===null||!name.trim())return;const im=await imload(entry.preview);const c=document.createElement('canvas');c.width=960;c.height=Math.round(960*im.height/im.width);c.getContext('2d').drawImage(im,0,0,c.width,c.height);window.webtoonRegisterBackground({name:name.trim(),src:c.toDataURL('image/jpeg',.86)});msg('웹툰 배경으로 등록했어요.')}catch(err){msg(err.message)}});b(entry.registered?'등록됨':'주인공 등록',()=>register(entry).catch(err=>msg(err.message)));if(entry.registered)b('등록 해제',()=>window.webtoonDrawingUnregister(entry.id));b('삭제',async()=>{if(!confirm('「'+entry.name+'」을 보관함에서 삭제할까요?'))return;await tx('readwrite',s=>s.delete(entry.id));if(currentId===entry.id)currentId=null;await registry();await galleryRefresh()});card.append(buttons);box.append(card)}}

// Independently stored comics. Never migrate or overwrite existing painting / webtoon databases.
const COMIC_DB='webtoon-child-handdrawn-comics-v1',COMIC_STORE='comics';
let comic=null,comicIndex=0,viewComic=null,comicBusy=false;
function comicDb(){return new Promise((ok,fail)=>{const req=indexedDB.open(COMIC_DB,1);req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains(COMIC_STORE))req.result.createObjectStore(COMIC_STORE,{keyPath:'id'})};req.onsuccess=()=>ok(req.result);req.onerror=()=>fail(req.error)})}
async function comicTx(mode,op){const db=await comicDb();try{return await new Promise((resolve,reject)=>{const tr=db.transaction(COMIC_STORE,mode);const r=op(tr.objectStore(COMIC_STORE));r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);tr.onabort=()=>reject(tr.error)})}finally{db.close()}}
const comicAll=()=>comicTx('readonly',s=>s.getAll());
const comicCopy=o=>JSON.parse(JSON.stringify(o));
function comicSnapshot(){syncCutoutElement();return {under:under.toDataURL('image/png'),paint:paint.toDataURL('image/png'),elements:clone(els),preview:previewPng()}}
// Freehand (lasso) or rectangular selection within the COMIC editor only.
// Only move pixels from the Pencil ink layer. The child's drawing gallery and
// all other existing panels are not modified. The selected area is cut, not duplicated.
function comicSelectionPath(ctx,points,x=0,y=0){
 ctx.beginPath();ctx.moveTo(points[0].x-x,points[0].y-y);
 for(let i=1;i<points.length;i++)ctx.lineTo(points[i].x-x,points[i].y-y);
 ctx.closePath();
}
// Composite only visible non-background layers, preserving their original stacking.
function clearAssetDraft(){assetDraft=null;const p=$('dwAssetPreview');if(p)p.hidden=true;}
function assetMask(points){const c=cv(),g=c.getContext('2d');comicSelectionPath(g,points);g.fill();return c;}
function previewAsset(points){
 clearAssetDraft();if(points.length<4)throw Error('원하는 그림을 한 바퀴 둘러 주세요.');
 const mask=assetMask(points),md=mask.getContext('2d').getImageData(0,0,W,H).data;
 const combined=cv(),g=combined.getContext('2d'),members=[];let partial=false;
 const includeColor=$('dwAssetColorLayer').checked;
 function layer(e){if(e.visible===false||e.isDrawingBackground)return;if(e.kind==='image'&&!cache.has(e.id))throw Error('그림을 불러오는 중이에요. 잠시 뒤 다시 시도해 주세요.');
  const c=cv(),ctx=c.getContext('2d');drawEl(ctx,e);const d=ctx.getImageData(0,0,W,H).data;let inside=false,outside=false;
  for(let i=3;i<d.length;i+=4){if(d[i]>0){if(md[i]>0)inside=true;if(md[i]<255)outside=true;}}
  if(inside){members.push(e);const a=e.rotation||0,rx=(Math.abs(Math.cos(a))*e.w+Math.abs(Math.sin(a))*e.h)/2,ry=(Math.abs(Math.sin(a))*e.w+Math.abs(Math.cos(a))*e.h)/2;if(outside||e.x-rx<0||e.x+rx>W||e.y-ry<0||e.y+ry>H)partial=true;g.drawImage(c,0,0);}
 }
 if(includeColor)g.drawImage(under,0,0);
 const ordered=orderedLayers();ordered.filter(e=>layerBand(e)===1).forEach(layer);g.drawImage(paint,0,0);ordered.filter(e=>layerBand(e)>=2).forEach(layer);
 g.globalCompositeOperation='destination-in';g.drawImage(mask,0,0);g.globalCompositeOperation='source-over';
 const q=trimTrace(combined);const src=q.out.toDataURL('image/png');
 assetDraft={...q,src,points,members,includeColor,partial};
 $('dwAssetPreviewImage').src=src;$('dwAssetPreview').hidden=false;$('dwAssetMerge').disabled=partial;
 $('dwAssetHint').textContent=partial?'일부만 걸친 객체가 있어요. 원본 유지로 만들거나 그림 전체를 다시 둘러 주세요.':'배경을 제외한 투명 객체입니다. 원본 유지 또는 합치기를 선택하세요.';
}
function commitAsset(merge){
 const d=assetDraft;if(!d||tool!=='assetLasso')return;if(merge&&d.partial)return;
 remember();if(merge){for(const ctx of (d.includeColor?[P,U]:[P])){ctx.save();comicSelectionPath(ctx,d.points);ctx.clip();ctx.clearRect(0,0,W,H);ctx.restore();}els=els.filter(e=>!d.members.includes(e));d.members.forEach(e=>cache.delete(e.id));}
 const e={id:eId(),kind:'image',src:d.src,x:d.x,y:d.y,w:d.w,h:d.h,rotation:0,flip:false,opacity:1,visible:true,locked:false,aboveInk:true,createdAsset:true,comicCutout:true};els.push(e);cache.set(e.id,d.out);sel=e.id;setMode('select');msg('하나의 객체를 만들었어요. 선택 객체 보관으로 주인공·소품을 저장할 수 있어요.');
}
$('dwAssetLasso').onclick=()=>{if(precise||cutoutEdit)return msg('현재 편집부터 끝내 주세요.');clearAssetDraft();setMode('select');sel=null;setMode('assetLasso');msg('만들고 싶은 그림 전체를 펜슬로 둘러 주세요.');};
$('dwAssetCancel').onclick=()=>setMode('select');
$('dwAssetCopy').onclick=()=>commitAsset(false);$('dwAssetMerge').onclick=()=>commitAsset(true);
$('dwAssetColorLayer').onchange=()=>{if(assetDraft){const points=assetDraft.points;try{previewAsset(points)}catch(e){msg(e.message)}}};
const ASSET_DB='webtoon-custom-assets-v1';
async function assetTx(mode,fn){const db=await new Promise((ok,no)=>{const r=indexedDB.open(ASSET_DB,1);r.onupgradeneeded=()=>r.result.createObjectStore('assets',{keyPath:'id'});r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});try{return await new Promise((ok,no)=>{const t=db.transaction('assets',mode),r=fn(t.objectStore('assets'));t.oncomplete=()=>ok(r.result);t.onabort=()=>no(t.error);t.onerror=()=>no(t.error);})}finally{db.close()}}
const assetAll=()=>assetTx('readonly',s=>s.getAll());
async function saveAsset(){
 const e=selected();if(!e||e.isDrawingBackground||e.visible===false||precise||cutoutEdit)return;
 const kind=$('dwAssetKind').value;
 const name=prompt('이름을 붙여 주세요.',e.assetName||'나의 '+(kind==='1'?'주인공':'소품'));if(!name?.trim())return;
 // Render the object itself (not the full drawing or its background).
 if(e.kind==='image')await elementImage(e);if(selected()!==e)return;
 const c=document.createElement('canvas'),a=e.rotation||0,w=Math.ceil(Math.abs(Math.cos(a))*e.w+Math.abs(Math.sin(a))*e.h+12),h=Math.ceil(Math.abs(Math.sin(a))*e.w+Math.abs(Math.cos(a))*e.h+12),scale=Math.min(2,1280/Math.max(w,h));c.width=Math.ceil(w*scale);c.height=Math.ceil(h*scale);const g=c.getContext('2d');g.scale(scale,scale);drawEl(g,{...e,x:w/2,y:h/2});
 const item={id:'asset-'+Date.now()+'-'+Math.random().toString(36).slice(2),name:name.trim().slice(0,40),kind:kind==='1'?'hero':'prop',preview:c.toDataURL('image/png'),w:c.width,h:c.height,updated:Date.now()};
 await assetTx('readwrite',s=>s.put(item));await registry();await assetRefresh();msg('나만의 '+(kind==='1'?'주인공':'소품')+'으로 보관했어요!');
}
$('dwAssetSave').onclick=()=>saveAsset().catch(e=>msg(e.message));
async function useAsset(item){if(precise||cutoutEdit||tool==='assetLasso')return msg('현재 편집부터 끝내 주세요.');const im=await imload(item.preview);if(precise||cutoutEdit||tool==='assetLasso')return;const k=Math.min(220/item.w,220/item.h);const e=add({src:item.preview,w:item.w*k,h:item.h*k,createdAsset:true,assetName:item.name,aboveInk:true,comicCutout:true});cache.set(e.id,im);render();switchView('draw');}
async function assetRefresh(){const items=(await assetAll()).sort((a,b)=>b.updated-a.updated);for(const id of ['assetStudioList','assetDrawList','assetComicList']){const root=$(id);root.replaceChildren();if(!items.length){root.textContent='아직 만든 주인공·소품이 없어요.';continue;}for(const item of items){const card=document.createElement('div');card.className='dw-card';const image=new Image();image.src=item.preview;image.alt=item.name;image.loading='lazy';const title=document.createElement('b');title.textContent=(item.kind==='hero'?'👑 ':'🎁 ')+item.name;card.append(image,title);const button=(label,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=()=>Promise.resolve().then(fn).catch(e=>msg(e.message));card.append(b)};
 if(id==='assetComicList')button('이 컷에 넣기',()=>addProp(item.name,item.preview));else button('그림판에 추가',()=>useAsset(item));
 if(id==='assetStudioList'){if(item.kind==='hero')button('웹툰 주인공으로',()=>{settings.hero='custom';settings.custom=item.preview;settings.studioPrincess=false;settings.studioRecipe=null;switchView('make');renderCharacterChoices()});button('PNG 저장',()=>{const a=document.createElement('a');a.href=item.preview;a.download=item.name+'.png';a.click()});button('삭제',async()=>{if(!confirm('보관한 객체만 삭제할까요? 사용한 작품은 남아요.'))return;await assetTx('readwrite',s=>s.delete(item.id));await registry();await assetRefresh()});}root.append(card);}}}
$('assetStart').onclick=()=>{switchView('draw');$('dwAssetFold').open=true;};
document.addEventListener('webtoon:viewchange',e=>{if(['studio','draw','edit','make'].includes(e.detail?.id))assetRefresh().catch(err=>console.warn(err));});
assetRefresh().catch(err=>console.warn(err));
async function comicExtract(box){
 if(!comic)return;
 let points;
 if(box.mode==='lasso'){
  points=box.points;
  if(points.length<8){msg('주인공 주위를 한 바퀴 둘러 그려 주세요.');return}
  let length=0;for(let i=1;i<points.length;i++)length+=Math.hypot(points[i].x-points[i-1].x,points[i].y-points[i-1].y);
  if(length<55){msg('조금 더 넓게 둘러 그려 주세요.');return}
 }else{
  points=[box.start,{x:box.end.x,y:box.start.y},box.end,{x:box.start.x,y:box.end.y}];
 }
 const minX=Math.min(...points.map(p=>p.x)),maxX=Math.max(...points.map(p=>p.x));
 const minY=Math.min(...points.map(p=>p.y)),maxY=Math.max(...points.map(p=>p.y));
 const x=Math.max(0,Math.floor(minX)),y=Math.max(0,Math.floor(minY));
 const right=Math.min(W,Math.ceil(maxX)),bottom=Math.min(H,Math.ceil(maxY));
 const w=right-x,h=bottom-y;
 if(w<18||h<18){msg('주인공 주변을 조금 더 크게 둘러 주세요.');return}
 // Construct a transparent object using the traced outline as an alpha mask.
 // Cropping paint (not composited scenery) avoids bringing the background with it.
 const region=document.createElement('canvas');region.width=w;region.height=h;
 const ctx=region.getContext('2d',{willReadFrequently:true});
 ctx.save();comicSelectionPath(ctx,points,x,y);ctx.clip();ctx.drawImage(paint,-x,-y);ctx.restore();
 const data=ctx.getImageData(0,0,w,h).data;let visible=false;
 for(let k=3;k<data.length;k+=4){if(data[k]>10){visible=true;break}}
 if(!visible){msg('선택 영역 안에서 연필 그림을 찾지 못했어요. 연필로 그린 주인공 주변을 둘러 주세요.');return}
 const src=region.toDataURL('image/png');
 const picture=await imload(src); // finish validation before changing current work
 remember();
 P.save();comicSelectionPath(P,points);P.clip();P.clearRect(0,0,W,H);P.restore();
 const element={id:eId(),kind:'image',src,x:x+w/2,y:y+h/2,w,h,visible:true,locked:false,rotation:0,opacity:1,flip:false,comicCutout:true};
 els.push(element);cache.set(element.id,picture);sel=element.id;setMode('select');
 msg('주인공을 오려냈어요! 끌어서 움직이고 손잡이로 크기를 바꿔 보세요.');
}
function comicClear(){stopCutoutEdit(false);resetPointerState();U.clearRect(0,0,W,H);P.clearRect(0,0,W,H);els=[];sel=null;cache.clear();history=[];redo=[];currentId=null;resetDrawingZoom();setMode('pen')}
async function comicLoadPanel(panel){stopCutoutEdit(false);resetPointerState();const [a,b]=await Promise.all([imload(panel.under),imload(panel.paint)]);U.clearRect(0,0,W,H);P.clearRect(0,0,W,H);U.drawImage(a,0,0,W,H);P.drawImage(b,0,0,W,H);els=clone(panel.elements||[]);sel=null;currentId=null;history=[];redo=[];await refreshImages();resetDrawingZoom();setMode('select')}
function comicSyncTitle(){if(comic)comic.title=$('dwComicTitle').value.trim()||'나의 그림 이야기'}
async function comicPersist(){if(!comic)return;comicSyncTitle();comic.updated=Date.now();await comicTx('readwrite',s=>s.put(comic));}
function comicUi(){const active=!!comic;$('dwComicEditor').hidden=!active;if(!active){if(tool==='comicCrop'||tool==='comicLasso')setMode('pen');if(tool==='imageCropRect')setMode('select');comicEditUi();imageActionUi();return;}$('dwComicTitle').value=comic.title;$('dwComicStatus').textContent=`${comicIndex+1}컷 편집 중 · 총 ${comic.panels.length}컷`;
 const strip=$('dwComicStrip');strip.replaceChildren();comic.panels.forEach((panel,i)=>{const b=document.createElement('button');b.type='button';b.setAttribute('aria-current',String(comicIndex===i));const im=new Image();im.src=i===comicIndex?previewPng():panel.preview;im.alt=`${i+1}컷`;const title=document.createElement('div');title.textContent=`${i+1}컷 ${i===comicIndex?'✏️':''}`;b.append(im,title);b.onclick=()=>comicGuard(async()=>{await comicSavePanel();comicIndex=i;await comicLoadPanel(comic.panels[i]);comicUi()});strip.append(b)});comicEditUi()}
async function comicSavePanel(){if(!comic)return;comic.panels[comicIndex]=comicSnapshot();await comicPersist()}
async function comicGuard(fn){if(comicBusy)return;comicBusy=true;try{await fn()}catch(err){console.error(err);msg('웹툰 작업 오류: '+(err.message||err))}finally{comicBusy=false}}
async function comicStart(blank){if(comic&&!confirm('편집 중인 웹툰을 저장하고 새 웹툰을 시작할까요?'))return;if(comic)await comicSavePanel();if(blank)comicClear();const panel=comicSnapshot();comic={id:'hand-comic-'+Date.now()+'-'+Math.random().toString(36).slice(2,8),title:$('dwName').value.trim()||'나의 그림 이야기',panels:[panel],created:Date.now(),updated:Date.now()};comicIndex=0;await comicPersist();comicUi();await comicGallery();msg('첫 번째 컷이 저장됐어요! 이제 그림을 수정하거나 다음 컷을 만들어 보세요.')}
$('dwComicNew').onclick=()=>comicGuard(()=>comicStart(false));$('dwComicBlankNew').onclick=()=>comicGuard(()=>comicStart(true));
$('dwComicLassoCharacter').onclick=()=>{if(!comic)return;setMode('comicLasso');msg('연필로 주인공 바깥을 따라 한 바퀴 둘러 주세요. 끝에서 손을 떼면 자동으로 연결돼요.')};
$('dwComicSelectCharacter').onclick=()=>{if(!comic)return;setMode('comicCrop');msg('그림판에서 주인공 주변을 네모로 둘러 주세요. 연필로 그린 선만 분리됩니다.')};
$('dwComicSelectCancel').onclick=()=>setMode('select');
$('dwComicEditCharacter').onclick=()=>comicGuard(()=>startCutoutEdit());
$('dwComicEditDone').onclick=()=>stopCutoutEdit(true);
$('dwComicSave').onclick=()=>comicGuard(async()=>{await comicSavePanel();comicUi();await comicGallery();msg(`${comicIndex+1}컷을 저장했어요!`) });
async function comicNext(blank){if(!comic)return;if(comic.panels.length>=20){msg('한 작품은 최대 20컷까지 만들 수 있어요.');return}await comicSavePanel();const next=blank?null:comicCopy(comic.panels[comicIndex]);if(blank)comicClear();comic.panels.push(blank?comicSnapshot():next);comicIndex=comic.panels.length-1;if(!blank)await comicLoadPanel(next);await comicPersist();comicUi();await comicGallery();msg(`${comicIndex+1}컷이 준비됐어요. 이전 컷은 그대로 남아 있어요!`)}
$('dwComicNext').onclick=()=>comicGuard(()=>comicNext(false));$('dwComicFresh').onclick=()=>comicGuard(()=>comicNext(true));
$('dwComicExit').onclick=()=>comicGuard(async()=>{if(!comic)return;await comicSavePanel();comic=null;comicUi();await comicGallery();msg('웹툰을 보관함에 저장했어요. 다시 이어 그릴 수 있어요.')});
async function comicView(item){viewComic=item;$('dwComicViewer').hidden=false;$('dwComicViewTitle').textContent=`📖 ${item.title} · ${item.panels.length}컷`;const root=$('dwComicPages');root.replaceChildren();item.panels.forEach((p,i)=>{const f=document.createElement('figure'),im=new Image(),caption=document.createElement('figcaption');im.src=p.preview;im.alt=`${i+1}컷`;caption.textContent=`${i+1}컷`;f.append(im,caption);root.append(f)});$('dwComicViewer').scrollIntoView({behavior:'smooth',block:'nearest'})}
$('dwComicFinish').onclick=()=>comicGuard(async()=>{await comicSavePanel();await comicView(comic);await comicGallery()});
$('dwComicViewClose').onclick=()=>{$('dwComicViewer').hidden=true;viewComic=null};
$('dwComicDownload').onclick=()=>comicGuard(async()=>{if(!viewComic)return;let start=0;if(viewComic.panels.length>12){const choice=prompt(`전체 ${viewComic.panels.length}컷입니다. PNG로 저장할 시작 컷 번호를 적어 주세요. (최대 12컷씩 저장)`, '1');if(choice===null)return;start=Number(choice)-1;if(!Number.isInteger(start)||start<0||start>=viewComic.panels.length){msg('올바른 컷 번호를 입력해 주세요.');return}}const count=Math.min(12,viewComic.panels.length-start);const sheet=document.createElement('canvas');sheet.width=1280;sheet.height=1280*count;const ctx=sheet.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,sheet.width,sheet.height);for(let i=0;i<count;i++){const pic=await imload(viewComic.panels[start+i].preview);ctx.drawImage(pic,0,i*1280,1280,1280)}const a=document.createElement('a');a.href=sheet.toDataURL('image/png');a.download=(viewComic.title||'내 그림 웹툰').replace(/[\/:*?"<>|]/g,'_')+(viewComic.panels.length>12?`_${start+1}-${start+count}컷`:'')+'.png';a.click()});
async function comicGallery(){const root=$('dwComicGallery');root.replaceChildren();let items=await comicAll();items.sort((a,b)=>b.updated-a.updated);if(!items.length){root.textContent='아직 저장한 웹툰이 없어요.';return}for(const item of items){const card=document.createElement('article'),img=new Image(),title=document.createElement('strong');img.loading='lazy';img.decoding='async';img.src=item.panels[0]?.preview||'';img.alt=item.title;title.textContent=`${item.title} · ${item.panels.length}컷`;card.append(img,title);function button(label,fn){const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=()=>comicGuard(fn);card.append(b)}button('✏️ 이어 그리기',async()=>{if(comic&&!confirm('현재 웹툰을 저장하고 다른 작품을 열까요?'))return;if(comic)await comicSavePanel();comic=comicCopy(item);comicIndex=0;await comicLoadPanel(comic.panels[0]);comicUi();msg('1컷을 불러왔어요. 다른 컷도 아래 그림 목록에서 고를 수 있어요.')});button('📖 감상',()=>comicView(item));button('🗑 삭제',async()=>{if(!confirm(`「${item.title}」 웹툰 ${item.panels.length}컷을 삭제할까요? 이 작업은 되돌릴 수 없어요.`))return;await comicTx('readwrite',s=>s.delete(item.id));if(comic?.id===item.id){comic=null;comicUi()}if(viewComic?.id===item.id){$('dwComicViewer').hidden=true;viewComic=null}await comicGallery()});root.append(card)}}
let galleryLoaded=false,galleryLoading=false;
function ensureGalleryLoaded(){
 if(galleryLoaded||galleryLoading)return;
 galleryLoading=true;
 // Avoid building many image thumbnails inside a Pencil input event.
 setTimeout(async()=>{
  try{
   await galleryRefresh();
   galleryLoaded=true;
  }catch(err){console.warn('그림 보관함 읽기',err)}
  finally{galleryLoading=false}
 },550);
}
// Small drawing canvas is ready immediately; saved thumbnail libraries stay idle
// until the child actually opens this tab.
render();
if(document.getElementById('draw')?.classList.contains('active'))ensureGalleryLoaded();
let comicGalleryOpened=false;
$('dwComicFold')?.addEventListener('toggle',()=>{if($('dwComicFold').open&&!comicGalleryOpened){comicGalleryOpened=true;comicGallery().catch(err=>{comicGalleryOpened=false;console.warn(err)})}});
let registeredHeroesLoaded=false;
document.addEventListener('webtoon:viewchange',ev=>{if(ev.detail?.id==='make'&&!registeredHeroesLoaded){registeredHeroesLoaded=true;registry()}});
})();
