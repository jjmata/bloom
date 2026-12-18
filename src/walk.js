(async()=>{
'use strict';
const $=id=>document.getElementById(id), canvas=$('arena'),stage=$('stage'),box=$('manual');
const C=BloomCam,{sin,cos,hypot,max,min,PI}=Math,clamp=(a,l,h)=>max(l,min(h,a));
const viewButtons=Array.from($('views').children),lights=Array.from($('swatches').children);
const tactile=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0;
const status=$('msg');let delay;
function tell(text){clearTimeout(delay);status.textContent=text;status.hidden=false;delay=setTimeout(()=>status.hidden=true,2100)}
function fatal(text){$('loading').hidden=false;$('loading').querySelector('span').textContent=text}
const gl=canvas.getContext('webgl2',{alpha:false,antialias:true,depth:true,powerPreference:'high-performance',preserveDrawingBuffer:false});
if(!gl){fatal('Bloom needs WebGL 2. Open this file in a browser with hardware acceleration enabled.');return}
let images,scene;
try{
 images=await Promise.all(['audience.webp','botany.webp','crowd.webp','petals.webp'].map(src=>new Promise((ok,no)=>{
   const img=new Image();img.onload=()=>ok(img);img.onerror=no;img.src=src;
 })));
 scene=createBloom(gl,images);
}catch(e){console.error(e);fatal('The stage could not load. Try opening the complete file in Chrome or Safari.');return}
let cam,view=0,clock=1.25,look=0,colors=scene.moods[0].map(q=>q.slice()),playing=!matchMedia('(prefers-reduced-motion:reduce)').matches;
let walking=false,sound=false,clean=false,stick=null,stickX=0,stickY=0,step=0,amp=0,walkPhase=0;
let aspect=1,pixelRatio=1,quality=1,dirty=true,alive=true,session=null,space,last=0,work=0,samples=0;
const keys=new Set(),pointers=new Map();
let prevTap=0,prevPos=[0,0],vx=0,vz=0;
function stop(){
 pointers.clear();keys.clear();stick=null;stickX=stickY=vx=vz=0;
 $('joystick').firstElementChild.style.transform='';
}
function choose(n){
 stop();view=n;cam=C.startCamera(n,aspect);walking=n===1||n===2;
 cam.baseFov=cam.fov;cam.y=cam.eye[1];
 if(!walking){
   cam.center=n===0?[0,1.69,-3.4]:[0,0,-4.52];
   cam.radius=hypot(...cam.eye.map((k,i)=>k-cam.center[i]));
 }
 viewButtons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===n)));
 $('instruction').innerHTML=walking?'WASD to walk<br>Drag to look':'Drag to orbit<br>Scroll to zoom';
 $('joystick').hidden=!(walking&&tactile);
 dirty=true;amp=0;step=0
}
function cue(n){
 look=n;lights.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===n)));
 $('look').textContent=lights[n].title;dirty=true
}
function lightTick(dt){
 if(playing)clock+=dt;
 const t=1-Math.exp(-4.6*dt);
 for(let i=0;i<3;i++)for(let j=0;j<3;j++){
  const dif=scene.moods[look][i][j]-colors[i][j];
  if(Math.abs(dif)>.001){dirty=true;colors[i][j]+=dif*t}
 }
}
function rotate(dx,dy){
 if(walking){
  cam.yaw+=dx;cam.pitch=clamp(cam.pitch+dy,-1.38,1.32)
 }else{
  cam.yaw-=dx;
  if(view===0)cam.yaw=clamp(cam.yaw,-1.05,1.05);
  cam.pitch=clamp(cam.pitch+dy,view===0?-.528:-1.531,view===0?-.115:-1.18);
  const r=cam.radius;
  cam.eye=[cam.center[0]-sin(cam.yaw)*r*cos(cam.pitch),cam.center[1]-sin(cam.pitch)*r,cam.center[2]+cos(cam.yaw)*r*cos(cam.pitch)];
  if(view===0)cam.eye[1]=min(18.7,cam.eye[1]);
 }
 dirty=true
}
function zoom(f){cam.fov=clamp(cam.fov*f,max(22,cam.baseFov*.44),min(129,cam.baseFov*1.39));dirty=true}
function move(dt,x,z,yaw=cam.yaw,vr=false){
 const speed=(vr?1.6:keys.has('ShiftLeft')||keys.has('ShiftRight')?4.25:2.28)/max(1,hypot(x,z));
 const fade=1-Math.exp(-dt*13);
 vx+=((x*cos(yaw)+z*sin(yaw))*speed-vx)*fade;
 vz+=((x*sin(yaw)-z*cos(yaw))*speed-vz)*fade;
 const wasX=cam.eye[0],wasZ=cam.eye[2];
 if(hypot(vx,vz)>.002)C.step(cam.eye,vx*dt,vz*dt);
 const travel=hypot(cam.eye[0]-wasX,cam.eye[2]-wasZ);
 step+=travel;walkPhase+=travel*4.3;
 if(step>.94){step%=.94;hall.step()}
 amp+=(min(travel*17,1)-amp)*fade;
 if(!vr)cam.eye[1]=cam.y+(playing?.025*amp*sin(walkPhase*2):0);
 if(travel>.00001||amp>.0001)dirty=true;
}
function layout(reset=true){
 aspect=innerWidth/innerHeight;
 pixelRatio=min(devicePixelRatio||1,1.65,Math.sqrt(2420000/(innerWidth*innerHeight)))*quality;
 canvas.width=Math.round(innerWidth*pixelRatio);canvas.height=Math.round(innerHeight*pixelRatio);
 if(!walking&&reset)choose(view);
 dirty=true;
}
function update(now){
 if(session)return;
 requestAnimationFrame(update);
 if(!alive||document.hidden||box.open){last=now;return}
 const dt=clamp((now-last)*.001,.0001,.083);last=now;
 const held=code=>Number(keys.has(code));
 const dx=held('ArrowRight')-held('ArrowLeft'),dy=held('ArrowUp')-held('ArrowDown');
 if(dx||dy)rotate(dx*dt*1.51,dy*dt*1.23);
 if(walking)move(dt,held('KeyD')-held('KeyA')+stickX,held('KeyW')-held('KeyS')-stickY);
 lightTick(dt);
 if(!dirty&&!playing)return;
 const vp=C.multiply(C.projection(cam.fov,aspect),C.view(cam.eye,cam.yaw,cam.pitch));
 gl.viewport(0,0,canvas.width,canvas.height);
 scene.render(vp,cam.eye,clock,colors);
 dirty=false;
 if(playing&&samples++>8)work+=dt;
 if(samples>=90){
  if(work/81>.034&&quality>.65){quality*=.85;layout(false)}
  samples=work=0;
 }
}
function distance(){
 const [a,b]=[...pointers.values()];return a&&b?hypot(a.x-b.x,a.y-b.y):0;
}
canvas.addEventListener('pointerdown',e=>{
 if(e.button!==0)return;
 canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,moved:0,born:performance.now()});
 if(pointers.size>1)for(const p of pointers.values())p.moved=99;
});
canvas.addEventListener('pointermove',e=>{
 const p=pointers.get(e.pointerId);if(!p)return;
 const d=distance(),dx=e.clientX-p.x,dy=e.clientY-p.y;
 p.x=e.clientX;p.y=e.clientY;p.moved+=Math.abs(dx)+Math.abs(dy);
 if(d>10&&distance()>10)zoom(d/distance());
 else{
   const factor=clamp(cam.fov/innerHeight*.019,.0012,.009);
   rotate(dx*factor,-dy*factor);
 }
});
canvas.addEventListener('pointerup',e=>{
 const p=pointers.get(e.pointerId);pointers.delete(e.pointerId);
 if(!p||p.moved>7||performance.now()-p.born>380)return;
 const now=performance.now();
 if(now-prevTap<370&&hypot(prevPos[0]-p.x,prevPos[1]-p.y)<44){toggleHUD();prevTap=0}
 else{prevTap=now;prevPos=[p.x,p.y]}
});
canvas.onpointercancel=canvas.onlostpointercapture=e=>pointers.delete(e.pointerId);
canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(clamp(e.deltaY,-150,150)*.0014))},{passive:false});
const joystick=$('joystick');
function track(e){
 if(e.pointerId!==stick)return;
 const r=joystick.getBoundingClientRect(),mx=e.clientX-r.x-r.width/2,my=e.clientY-r.y-r.height/2;
 const h=r.width*.34,d=max(h,hypot(mx,my));
 stickX=mx/d;stickY=my/d;
 joystick.firstElementChild.style.transform='translate('+stickX*h+'px,'+stickY*h+'px)'
}
joystick.onpointerdown=e=>{stick=e.pointerId;joystick.setPointerCapture(stick);track(e)};
joystick.onpointermove=track;
joystick.onpointercancel=joystick.onpointerup=joystick.onlostpointercapture=e=>{
 if(stick===e.pointerId){stick=null;stickX=stickY=0;joystick.firstElementChild.style.transform=''}
};
function icon(id,ref,label){
 const b=$(id);b.querySelector('use').setAttribute('href','#'+ref);
 b.setAttribute('aria-label',label);b.title=label;
}
function toggleAudio(){
 const before=sound;sound=hall.set(!sound);
 if(!before&&!sound)tell('Audience audio is unavailable in this browser.');
 icon('audio',sound?'soundOn':'soundOff',sound?'Mute audience (M)':'Enable audience sound (M)');
 $('audio').setAttribute('aria-pressed',String(sound));
}
function toggleHUD(){
 clean=!clean;stage.classList.toggle('clean',clean);
 for(const h of document.querySelectorAll('.hud'))h.inert=clean;
 if(clean)tell('Double-tap or press H to show controls');
 else status.hidden=true;
}
function pause(){
 playing=!playing;dirty=true;
 $('freeze').textContent=playing?'Pause lights':'Resume lights';
 if(!box.open)tell(playing?'Lights moving':'Lights paused');
}
function toggleHelp(){stop();if(box.open)box.close();else box.showModal()}
async function full(){
 try{if(document.fullscreenElement)await document.exitFullscreen();else await stage.requestFullscreen()}
 catch{tell('Fullscreen is unavailable in this browser.')}
}
if(!document.fullscreenEnabled)$('full').hidden=true;
document.addEventListener('fullscreenchange',()=>icon('full',document.fullscreenElement?'contract':'expand',document.fullscreenElement?'Exit fullscreen (F)':'Enter fullscreen (F)'));
$('audio').onclick=toggleAudio;$('help').onclick=toggleHelp;$('close').onclick=toggleHelp;
$('freeze').textContent=playing?'Pause lights':'Resume lights';$('freeze').onclick=pause;
$('hide').onclick=()=>{toggleHelp();if(!clean)toggleHUD()};
$('full').onclick=full;
viewButtons.forEach((b,n)=>b.onclick=()=>choose(n));
lights.forEach((b,i)=>b.onclick=()=>cue(i));
window.addEventListener('keydown',e=>{
 if(e.metaKey||e.ctrlKey||e.altKey||session)return;
 if(box.open){if(e.key==='?')toggleHelp();return}
 const k=e.code;
 if(k==='Space'||k.startsWith('Arrow'))e.preventDefault();
 if(e.repeat)return;
 if(k==='KeyW'||k==='KeyA'||k==='KeyS'||k==='KeyD'){
   if(!walking)choose(1)
 }
 keys.add(k);
 if(k==='Space')pause();
 if(k==='KeyM')toggleAudio();if(k==='KeyH'||k==='Escape'&&clean)toggleHUD();
 if(k==='KeyF')full();if(k==='KeyL')cue((look+1)%4);
 if(/^Digit[1-4]$/.test(k))choose(Number(k.at(-1))-1);
 if(e.key==='?')toggleHelp()
});
window.addEventListener('keyup',e=>keys.delete(e.code));
window.addEventListener('blur',stop);
document.addEventListener('visibilitychange',()=>{stop();dirty=true;last=performance.now();if(sound)hall.set(!document.hidden)});
window.addEventListener('resize',layout);
canvas.onwebglcontextlost=e=>{e.preventDefault();alive=false;fatal('Restoring stage lighting…')};
canvas.onwebglcontextrestored=()=>{scene=createBloom(gl,images);alive=dirty=true;$('loading').hidden=true};
layout();choose(0);$('loading').hidden=true;
requestAnimationFrame(update);
// WebXR uses the same stage in metres, with head tracking and stick locomotion.
if(navigator.xr&&isSecureContext){
 try{$('vr').hidden=!(await navigator.xr.isSessionSupported('immersive-vr'))}catch{}
}
let snap=0,xrHead=0;
$('vr').onclick=async()=>{
 try{
  const s=await navigator.xr.requestSession('immersive-vr',{requiredFeatures:['local-floor']});
  session=s;stop();if(!walking)choose(1);
  s.onend=()=>{session=null;gl.bindFramebuffer(gl.FRAMEBUFFER,null);last=performance.now();layout();requestAnimationFrame(update)};
  await gl.makeXRCompatible();
  s.updateRenderState({baseLayer:new XRWebGLLayer(s,gl,{antialias:true,framebufferScaleFactor:.78}),depthNear:.045,depthFar:135});
  space=await s.requestReferenceSpace('local-floor');last=0;
  xrHead=cam.yaw;s.requestAnimationFrame(xrFrame);
 }catch(e){if(session)await session.end().catch(()=>{});tell('VR could not start on this device.')}
};
function xrFrame(now,frame){
 const s=frame.session;if(s!==session)return;
 s.requestAnimationFrame(xrFrame);
 const pose=frame.getViewerPose(space);if(!pose)return;
 const layer=s.renderState.baseLayer,dt=clamp((now-last)*.001,0,.048);last=now;
 lightTick(dt);
 let turn=0,dx=0,dy=0;
 for(const c of s.inputSources){
  const ax=c.gamepad?.axes;if(!ax||ax.length<2)continue;
  if(c.handedness==='right')turn=ax[ax.length-2];
  else{dx=ax[ax.length-2];dy=-ax[ax.length-1]}
 }
 if(Math.abs(turn)>.72&&!snap){xrHead+=Math.sign(turn)*PI/6;snap=1}
 if(Math.abs(turn)<.28)snap=0;
 const h=pose.transform.matrix;
 move(dt,Math.abs(dx)>.15?dx:0,Math.abs(dy)>.15?dy:0,xrHead+Math.atan2(-h[8],h[10]),true);
 const base=C.view([cam.eye[0],0,cam.eye[2]],xrHead,0);
 gl.bindFramebuffer(gl.FRAMEBUFFER,layer.framebuffer);
 let clear=true;
 for(const v of pose.views){
  const port=layer.getViewport(v),p=v.transform.position;
  gl.viewport(port.x,port.y,port.width,port.height);
  const vp=C.multiply(v.projectionMatrix,C.multiply(v.transform.inverse.matrix,base));
  const eye=[cam.eye[0]+p.x*cos(xrHead)-p.z*sin(xrHead),p.y,cam.eye[2]+p.x*sin(xrHead)+p.z*cos(xrHead)];
  scene.render(vp,eye,clock,colors,port.height,clear);clear=false
 }
}
})();
