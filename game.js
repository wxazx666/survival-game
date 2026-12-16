function webglOK(){ try{ const c=document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl')||c.getContext('experimental-webgl')));}catch(x){return false;} }

const scene=new THREE.Scene();
scene.background=new THREE.Color(0x9fc8d8);
scene.fog=new THREE.Fog(0x9fc8d8,20,60);

const camera=new THREE.PerspectiveCamera(55,innerWidth/innerHeight,0.1,200);
camera.position.set(0,7,10);
let camDist=8;

let renderer=null;
try{
  renderer=new THREE.WebGLRenderer({antialias:true});
  renderer.setSize(innerWidth,innerHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  document.getElementById('scene').appendChild(renderer.domElement);
}catch(err){ const m=document.getElementById('msg'); if(m){ m.textContent='WebGL 初始化失败：'+err.message; m.style.opacity=1; } }

addEventListener('resize',()=>{ camera.aspect=innerWidth/innerHeight; camera.updateProjectionMatrix(); if(renderer)renderer.setSize(innerWidth,innerHeight); });

const hemi=new THREE.HemisphereLight(0xcfe8ff,0x55603a,0.9); scene.add(hemi);
const sun=new THREE.DirectionalLight(0xfff2d0,1.4); sun.position.set(10,18,8); sun.castShadow=true;
sun.shadow.mapSize.set(1024,1024); sun.shadow.camera.left=-20; sun.shadow.camera.right=20; sun.shadow.camera.top=20; sun.shadow.camera.bottom=-20;
scene.add(sun);

const ISLAND=22;
const MAX_WATER=28;
const sand=new THREE.Mesh(new THREE.CircleGeometry(ISLAND,48),new THREE.MeshStandardMaterial({color:0xe6d39a,roughness:1}));
sand.rotation.x=-Math.PI/2; sand.receiveShadow=true; scene.add(sand);
const water=new THREE.Mesh(new THREE.CircleGeometry(60,48),new THREE.MeshStandardMaterial({color:0x2f7ea6,roughness:.6,metalness:.1}));
water.rotation.x=-Math.PI/2; water.position.y=-0.08; scene.add(water);
const foam=new THREE.Mesh(new THREE.RingGeometry(ISLAND-0.6,ISLAND+0.4,48),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.55,side:THREE.DoubleSide}));
foam.rotation.x=-Math.PI/2; foam.position.y=0.02; scene.add(foam);

for(let i=0;i<50;i++){
  const t=new THREE.Group(); const mat=new THREE.MeshStandardMaterial({color:0x7fb069,roughness:1});
  for(let k=0;k<3;k++){ const b=new THREE.Mesh(new THREE.ConeGeometry(0.07,0.4,4),mat); b.position.set((k-1)*0.12,0.2,0); t.add(b); }
  const a=rand(0,Math.PI*2), r=rand(2,ISLAND-2); t.position.set(Math.cos(a)*r,0,Math.sin(a)*r); scene.add(t);
}
const clouds=[];
for(let i=0;i<5;i++){ const c=new THREE.Mesh(new THREE.SphereGeometry(1.4,10,8),new THREE.MeshStandardMaterial({color:0xffffff,roughness:1})); c.position.set(rand(-20,20),rand(12,16),rand(-20,0)); c.scale.set(1.6,0.7,1); scene.add(c); clouds.push(c); }

const rainGroup=new THREE.Group(); scene.add(rainGroup);
const rain=[];
for(let i=0;i<90;i++){
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(0.025,0.55),new THREE.MeshBasicMaterial({color:0xb8d8ef,transparent:true,opacity:.55,side:THREE.DoubleSide}));
  mesh.position.set(rand(-18,18),rand(1,8),rand(-18,18)); rainGroup.add(mesh); rain.push({mesh});
}

const OUTFITS=[
  {shirt:0x4f7aa8,pants:0x3a3340,name:'蓝绿探险服'},
  {shirt:0x7a4f9a,pants:0x33304a,name:'紫黑夜行服'},
  {shirt:0x558a55,pants:0x4a3a2a,name:'丛林猎装'}
];
const QUESTS=[
  {text:'采集 3 份木头',done:()=>S.inv.log>=3},
  {text:'制作石斧',done:()=>S.inv.axe>0},
  {text:'放置篝火',done:()=>S.fires.length>0},
  {text:'放置一面木墙',done:()=>S.builds.some(b=>b.kind==='wall')},
  {text:'活到第 2 天',done:()=>S.day>=2}
];

const S={
  running:false,gameOver:false,time:0,day:1,isNight:false,weather:'sunny',weatherT:0,
  player:{pos:new THREE.Vector3(0,0,0),vy:0,grounded:true,speed:5.5,moveX:0,moveZ:0,walk:0,group:null,fallback:null,parts:{},attackCd:0,mixer:null,actions:{},currentAction:null,gltf:null},
  health:100,hunger:100,thirst:100,stamina:100,sanity:100,
  inv:{log:0,grass:0,stone:0,stick:0,meat:0,berry:0,axe:0,cooked:0},
  resources:[],fires:[],enemies:[],animals:[],builds:[],landmarks:[],outfit:0,quest:0
};
function rand(a,b){return a+Math.random()*(b-a);}
function mcol(c,o={}){return new THREE.MeshStandardMaterial({color:c,roughness:.9,...o});}

function buildPlayer(){
  const g=new THREE.Group();
  const skin=mcol(0xe8c9a6),shirtMat=mcol(OUTFITS[0].shirt),pantsMat=mcol(OUTFITS[0].pants),hair=mcol(0x2b2018);
  const body=new THREE.Mesh(new THREE.CylinderGeometry(0.27,0.34,0.85,14),shirtMat); body.position.y=1.02; g.add(body);
  const head=new THREE.Mesh(new THREE.SphereGeometry(0.25,18,14),skin); head.position.y=1.72; g.add(head);
  const cap=new THREE.Mesh(new THREE.SphereGeometry(0.255,18,10,0,Math.PI*2,0,Math.PI/2),hair); cap.position.y=1.76; g.add(cap);
  const eyeMat=new THREE.MeshBasicMaterial({color:0x1a1a1a});
  const eyeL=new THREE.Mesh(new THREE.SphereGeometry(0.035,8,6),eyeMat); eyeL.position.set(-0.09,1.75,0.225); g.add(eyeL);
  const eyeR=eyeL.clone(); eyeR.position.x=0.09; g.add(eyeR);
  const nose=new THREE.Mesh(new THREE.SphereGeometry(0.045,8,6),skin); nose.position.set(0,1.7,0.245); g.add(nose);
  const mouth=new THREE.Mesh(new THREE.BoxGeometry(0.13,0.035,0.025),new THREE.MeshBasicMaterial({color:0x7a3b30})); mouth.position.set(0,1.64,0.235); g.add(mouth);
  const legL=new THREE.Mesh(new THREE.CylinderGeometry(0.09,0.1,0.66,10),pantsMat); legL.position.set(-0.16,0.33,0); g.add(legL);
  const legR=legL.clone(); legR.position.x=0.16; g.add(legR);
  const shoeL=new THREE.Mesh(new THREE.SphereGeometry(0.13,10,8),mcol(0x2b2018)); shoeL.scale.set(1,0.55,1.35); shoeL.position.set(-0.16,0.07,0.05); g.add(shoeL);
  const shoeR=shoeL.clone(); shoeR.position.x=0.16; g.add(shoeR);
  const armL=new THREE.Mesh(new THREE.CylinderGeometry(0.07,0.08,0.66,10),shirtMat); armL.position.set(-0.43,1.08,0); g.add(armL);
  const armR=armL.clone(); armR.position.x=0.43; g.add(armR);
  const handL=new THREE.Mesh(new THREE.SphereGeometry(0.075,10,8),skin); handL.position.set(-0.43,0.72,0); g.add(handL);
  const handR=handL.clone(); handR.position.x=0.43; g.add(handR);
  const axe=new THREE.Group();
  const handle=new THREE.Mesh(new THREE.CylinderGeometry(0.04,0.04,0.6,6),mcol(0x6b4a2c)); axe.add(handle);
  const blade=new THREE.Mesh(new THREE.BoxGeometry(0.22,0.16,0.05),mcol(0x9a9a9a,{roughness:.5})); blade.position.set(0.12,0.2,0); axe.add(blade);
  axe.position.set(0.48,0.88,0); g.add(axe); axe.visible=false;
  g.traverse(o=>{if(o.isMesh)o.castShadow=true;});
  S.player.group=g; S.player.fallback=g; S.player.parts={head,armL,armR,legL,legR,body,mouth,axe,handL,handR,shoeL,shoeR,shirtMat,pantsMat}; scene.add(g);
}
const CHARACTER_MODEL_URLS=[
  'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r128/examples/models/gltf/Soldier.glb',
  'https://raw.githubusercontent.com/mrdoob/three.js/r128/examples/models/gltf/Soldier.glb'
];
function loadCharacterModel(){
  const p=S.player;
  if(typeof THREE.GLTFLoader==='undefined')return;
  const loader=new THREE.GLTFLoader();
  const tryLoad=(index)=>{
    loader.load(CHARACTER_MODEL_URLS[index],gltf=>{
      const model=gltf.scene;
      model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.frustumCulled=true;}});
      const box=new THREE.Box3().setFromObject(model);
      const size=box.getSize(new THREE.Vector3());
      const center=box.getCenter(new THREE.Vector3());
      model.position.x-=center.x; model.position.z-=center.z; model.position.y-=box.min.y;
      const targetHeight=1.8;
      if(size.y>0.001)model.scale.multiplyScalar(targetHeight/size.y);
      p.group.add(model); p.gltf=model;
      if(p.fallback)p.fallback.visible=false;
      const axe=p.parts.axe;
      if(axe){ p.group.remove(axe); model.add(axe); axe.position.set(0.34,0.82,0.12); axe.rotation.set(0.2,0,0.25); }
      p.mixer=new THREE.AnimationMixer(model);
      gltf.animations.forEach(clip=>{ p.actions[clip.name]=p.mixer.clipAction(clip); });
      if(p.actions.Idle)p.actions.Idle.play();
    },undefined,err=>{
      console.warn('人物模型加载失败',CHARACTER_MODEL_URLS[index],err);
      if(index+1<CHARACTER_MODEL_URLS.length)tryLoad(index+1);
    });
  };
  tryLoad(0);
}
function applyOutfit(){ if(S.player.gltf)return; const p=S.player.parts,o=OUTFITS[S.outfit%OUTFITS.length]; p.shirtMat.color.setHex(o.shirt); p.pantsMat.color.setHex(o.pants); }

function makeTree(x,z){ const g=new THREE.Group();
  const trunk=new THREE.Mesh(new THREE.CylinderGeometry(0.16,0.24,1.6,7),mcol(0x6b4a2c)); trunk.position.y=0.8; g.add(trunk);
  const branch=new THREE.Mesh(new THREE.CylinderGeometry(0.05,0.07,0.7,5),mcol(0x6b4a2c)); branch.position.set(0.25,1.5,0); branch.rotation.z=0.6; g.add(branch);
  const f1=new THREE.Mesh(new THREE.SphereGeometry(0.75,8,6),mcol(0x4f7d3c)); f1.position.y=2.0; g.add(f1);
  const f2=new THREE.Mesh(new THREE.SphereGeometry(0.55,8,6),mcol(0x63904a)); f2.position.set(0.2,2.55,0.1); g.add(f2);
  const f3=new THREE.Mesh(new THREE.SphereGeometry(0.45,8,6),mcol(0x79a85e)); f3.position.set(-0.2,2.35,-0.1); g.add(f3);
  g.traverse(o=>{if(o.isMesh)o.castShadow=true;}); g.position.set(x,0,z); scene.add(g); return g; }
function makeSapling(x,z){ const g=new THREE.Group();
  const stem=new THREE.Mesh(new THREE.CylinderGeometry(0.05,0.07,0.7,5),mcol(0x7a5a34)); stem.position.y=0.35; g.add(stem);
  const leaf=new THREE.Mesh(new THREE.ConeGeometry(0.3,0.6,6),mcol(0x6fae55)); leaf.position.y=0.85; g.add(leaf);
  g.traverse(o=>{if(o.isMesh)o.castShadow=true;}); g.position.set(x,0,z); scene.add(g); return g; }
function makeRock(x,z){ const m=new THREE.Mesh(new THREE.DodecahedronGeometry(0.5,0),mcol(0x8c8c8c)); m.scale.set(1,0.75,1.1); m.position.set(x,0.32,z); m.castShadow=true; scene.add(m);
  const s=new THREE.Mesh(new THREE.DodecahedronGeometry(0.18,0),mcol(0x777777)); s.position.set(x+0.3,0.12,z+0.2); scene.add(s); return m; }
function makeGrass(x,z){ const g=new THREE.Group(); for(let i=0;i<4;i++){const b=new THREE.Mesh(new THREE.ConeGeometry(0.08,0.5,4),mcol(0x7fb069)); b.position.set(rand(-.3,.3),0.25,rand(-.3,.3)); g.add(b);} g.position.set(x,0,z); scene.add(g); return g; }
function makeMeat(x,z){ const m=new THREE.Mesh(new THREE.BoxGeometry(0.5,0.25,0.35),mcol(0xb8543f)); m.position.set(x,0.25,z); m.castShadow=true; scene.add(m); return m; }
function makeBerry(x,z){ const g=new THREE.Group(); const bush=new THREE.Mesh(new THREE.SphereGeometry(0.35,8,6),mcol(0x4f8a45)); bush.position.y=0.3; g.add(bush);
  for(let i=0;i<4;i++){ const b=new THREE.Mesh(new THREE.SphereGeometry(0.07,6,5),mcol(0x9a4fb0)); b.position.set(rand(-.2,.2),rand(.3,.5),rand(-.2,.2)); g.add(b); }
  g.traverse(o=>{if(o.isMesh)o.castShadow=true;}); g.position.set(x,0,z); scene.add(g); return g; }

function makeCave(x,z){
  const g=new THREE.Group();
  const stone=mcol(0x6f6a62);
  const left=new THREE.Mesh(new THREE.BoxGeometry(0.5,1.8,0.6),stone); left.position.set(-0.9,0.9,0); g.add(left);
  const right=left.clone(); right.position.x=0.9; g.add(right);
  const top=new THREE.Mesh(new THREE.BoxGeometry(2.2,0.55,0.7),stone); top.position.y=1.85; g.add(top);
  const dark=new THREE.Mesh(new THREE.PlaneGeometry(1.45,1.4),new THREE.MeshBasicMaterial({color:0x15120f})); dark.position.set(0,0.85,-0.25); g.add(dark);
  g.traverse(o=>{if(o.isMesh)o.castShadow=true;}); g.position.set(x,0,z); g.rotation.y=Math.atan2(-x,-z); scene.add(g); S.landmarks.push({group:g,kind:'cave'});
}
function makeRuins(x,z){
  const g=new THREE.Group(); const stone=mcol(0x8b857a);
  for(let i=0;i<3;i++){ const pillar=new THREE.Mesh(new THREE.BoxGeometry(0.35,rand(0.9,1.6),0.35),stone); pillar.position.set((i-1)*0.95,pillar.geometry.parameters.height/2,0); g.add(pillar); }
  const fallen=new THREE.Mesh(new THREE.BoxGeometry(1.2,0.25,0.35),stone); fallen.position.set(0.5,0.18,0.55); fallen.rotation.y=0.5; g.add(fallen);
  g.traverse(o=>{if(o.isMesh)o.castShadow=true;}); g.position.set(x,0,z); scene.add(g); S.landmarks.push({group:g,kind:'ruins'});
}
function makeCamp(x,z){
  const g=new THREE.Group();
  const tent=new THREE.Mesh(new THREE.ConeGeometry(0.9,1.3,4),mcol(0x8a6a43)); tent.position.y=0.65; g.add(tent);
  const box=new THREE.Mesh(new THREE.BoxGeometry(0.55,0.45,0.55),mcol(0x8a6238)); box.position.set(0.8,0.23,0.35); g.add(box);
  g.traverse(o=>{if(o.isMesh)o.castShadow=true;}); g.position.set(x,0,z); scene.add(g); S.landmarks.push({group:g,kind:'camp'});
}

function spawnResources(){
  S.resources=[];
  for(let i=0;i<44;i++){
    const a=rand(0,Math.PI*2), r=rand(2,ISLAND-2);
    const x=Math.cos(a)*r, z=Math.sin(a)*r;
    const roll=i%6; const type=roll===0?'tree':roll===1?'sapling':roll===2?'rock':roll===3?'grass':roll===4?'meat':'berry';
    let mesh;
    if(type==='tree')mesh=makeTree(x,z); else if(type==='sapling')mesh=makeSapling(x,z); else if(type==='rock')mesh=makeRock(x,z);
    else if(type==='grass')mesh=makeGrass(x,z); else if(type==='meat')mesh=makeMeat(x,z); else mesh=makeBerry(x,z);
    S.resources.push({id:i,x,z,type,mesh,alive:true,respawn:0,hp:type==='tree'?3:1});
  }
}

function makeFire(x,z){ const g=new THREE.Group();
  const l1=new THREE.Mesh(new THREE.CylinderGeometry(0.08,0.08,0.7,6),mcol(0x5a3a22)); l1.rotation.z=Math.PI/2; g.add(l1);
  const l2=l1.clone(); l2.rotation.x=Math.PI/2; g.add(l2);
  const flame=new THREE.Mesh(new THREE.ConeGeometry(0.25,0.6,6),new THREE.MeshBasicMaterial({color:0xffb347})); flame.position.y=0.5; g.add(flame);
  const light=new THREE.PointLight(0xff9a4a,1.6,8); light.position.y=0.8; g.add(light);
  g.traverse(o=>{if(o.isMesh)o.castShadow=true;}); g.position.set(x,0,z); scene.add(g);
  S.fires.push({group:g,light,flame,life:60}); S.builds.push({group:g,kind:'fire'}); }
function makeCrate(x,z){ const g=new THREE.Group();
  const box=new THREE.Mesh(new THREE.BoxGeometry(0.8,0.7,0.8),mcol(0x8a6238)); box.castShadow=true; g.add(box);
  const strip=new THREE.Mesh(new THREE.BoxGeometry(0.84,0.1,0.84),mcol(0x6b4a2c)); g.add(strip);
  g.position.set(x,0,z); scene.add(g); S.builds.push({group:g,kind:'crate'}); }
function makeWall(x,z,ry){ const g=new THREE.Group();
  const wall=new THREE.Mesh(new THREE.BoxGeometry(1.4,1.4,0.2),mcol(0x9a7444)); wall.castShadow=true; g.add(wall);
  g.position.set(x,0,z); g.rotation.y=ry; scene.add(g); S.builds.push({group:g,kind:'wall'}); }

function spawnAnimal(){
  const g=new THREE.Group();
  const body=new THREE.Mesh(new THREE.SphereGeometry(0.28,8,6),mcol(0xb8a99a)); body.scale.set(1.25,0.85,1); g.add(body);
  const earL=new THREE.Mesh(new THREE.ConeGeometry(0.07,0.22,5),mcol(0xb8a99a)); earL.position.set(-0.12,0.35,0); g.add(earL);
  const earR=earL.clone(); earR.position.x=0.12; g.add(earR);
  const tail=new THREE.Mesh(new THREE.SphereGeometry(0.08,6,5),mcol(0xd8cfc6)); tail.position.set(0,0.15,-0.32); g.add(tail);
  const a=rand(0,Math.PI*2), r=rand(3,ISLAND-4); g.position.set(Math.cos(a)*r,0.18,Math.sin(a)*r);
  g.traverse(o=>{if(o.isMesh)o.castShadow=true;}); scene.add(g);
  S.animals.push({group:g,dir:rand(0,Math.PI*2),speed:rand(.55,1.05),wander:rand(1,4),alive:true});
}
function spawnEnemy(){ const g=new THREE.Group();
  const body=new THREE.Mesh(new THREE.BoxGeometry(0.5,0.8,0.4),mcol(0x3a2430)); body.position.y=0.6; g.add(body);
  const eye=new THREE.Mesh(new THREE.BoxGeometry(0.3,0.12,0.05),new THREE.MeshBasicMaterial({color:0xff4444})); eye.position.set(0,0.75,0.22); g.add(eye);
  g.traverse(o=>{if(o.isMesh)o.castShadow=true;});
  const a=rand(0,Math.PI*2), r=ISLAND-2; g.position.set(Math.cos(a)*r,0,Math.sin(a)*r); scene.add(g);
  S.enemies.push({group:g,speed:2.2,life:30,attackCd:0}); }

const RECIPES=[
  {id:'stick',name:'树枝',need:{log:1},icon:'🥢',buildable:false,make:()=>{S.inv.log--;S.inv.stick++;}},
  {id:'axe',name:'石斧',need:{stick:1,stone:2},icon:'🪓',buildable:false,make:()=>{S.inv.stick--;S.inv.stone-=2;S.inv.axe=1; S.player.parts.axe.visible=true;}},
  {id:'fire',name:'篝火',need:{log:2,grass:3},icon:'🔥',buildable:true,make:(x,z)=>{S.inv.log-=2;S.inv.grass-=3;makeFire(x,z);}},
  {id:'crate',name:'木箱',need:{log:2,grass:2},icon:'📦',buildable:true,make:(x,z)=>{S.inv.log-=2;S.inv.grass-=2;makeCrate(x,z);}},
  {id:'wall',name:'木墙',need:{log:2},icon:'🧱',buildable:true,make:(x,z)=>{S.inv.log-=2;makeWall(x,z,S.player.group.rotation.y);}},
  {id:'cooked',name:'烤肉',need:{meat:1},icon:'🍗',buildable:false,make:()=>{ if(!nearFire()){say('需要站在篝火旁才能烤肉'); return false;} S.inv.meat--; S.inv.cooked++; }}
];
function canMake(r){ return Object.entries(r.need).every(([k,v])=>S.inv[k]>=v); }
const NEED_NAME={log:'木头',grass:'草',stone:'石头',stick:'树枝',meat:'生肉'};

const panel=document.getElementById('panel'), recipeList=document.getElementById('recipeList');
const bagPanel=document.getElementById('bagPanel'), bagList=document.getElementById('bagList');
const mapPanel=document.getElementById('mapPanel'), mapCanvas=document.getElementById('mapCanvas');
const settingsPanel=document.getElementById('settingsPanel');
const questEl=document.getElementById('questInfo');
function closePanels(){ panel.classList.remove('open'); bagPanel.classList.remove('open'); mapPanel.classList.remove('open'); settingsPanel.classList.remove('open'); removeGhost(); }
let buildRecipe=null, ghost=null;
function removeGhost(){ if(ghost){scene.remove(ghost);ghost=null;} buildRecipe=null; }
function makeGhost(r){
  removeGhost();
  const mat=new THREE.MeshStandardMaterial({color:0xffe1a1,transparent:true,opacity:.45,roughness:.7});
  ghost=new THREE.Group();
  if(r.id==='fire'){ const f=new THREE.Mesh(new THREE.ConeGeometry(0.25,0.6,6),mat); f.position.y=0.5; ghost.add(f); }
  else if(r.id==='crate'){ const b=new THREE.Mesh(new THREE.BoxGeometry(0.8,0.7,0.8),mat); b.position.y=0.35; ghost.add(b); }
  else { const w=new THREE.Mesh(new THREE.BoxGeometry(1.4,1.4,0.2),mat); w.position.y=0.7; ghost.add(w); }
  ghost.position.copy(S.player.pos); ghost.rotation.y=S.player.group.rotation.y; scene.add(ghost);
}
function enterBuild(r){ if(!r.buildable)return; buildRecipe=r; closePanels(); panel.classList.add('open'); document.getElementById('panelTitle').textContent='建造：'+r.name; document.getElementById('buildControls').style.display='flex'; makeGhost(r); renderRecipes(); }
function renderRecipes(){
  recipeList.innerHTML='';
  RECIPES.forEach(r=>{
    const row=document.createElement('div'); row.className='row';
    const left=document.createElement('div');
    left.innerHTML=`<div class="name">${r.icon} ${r.name}</div><div class="need">${Object.entries(r.need).map(([k,v])=>`${NEED_NAME[k]}×${v}`).join(' ')}</div>`;
    const btn=document.createElement('button'); btn.textContent=r.buildable?'建造':'制作'; btn.disabled=!canMake(r);
    btn.onclick=()=>{ if(r.buildable){enterBuild(r);} else { const ok=r.make(); if(ok===false){renderRecipes();renderBag();updateHud();return;} say('已制作 '+r.name); renderRecipes(); renderBag(); updateHud(); } };
    row.appendChild(left); row.appendChild(btn); recipeList.appendChild(row);
  });
}
const ITEM_NAME={log:'木头',grass:'草',stone:'石头',stick:'树枝',meat:'生肉',berry:'浆果',axe:'斧头',cooked:'烤肉'};
function renderBag(){ bagList.innerHTML=Object.entries(S.inv).filter(([,v])=>v>0).map(([k,v])=>`${ITEM_NAME[k]} × ${v}`).join('<br>')||'背包是空的'; }

const joy=document.getElementById('joy'),stick=document.getElementById('stick'); let joyId=null;
joy.addEventListener('touchstart',e=>{e.preventDefault();const t=e.changedTouches&&e.changedTouches[0];if(!t)return;joyId=t.identifier;updateJoy(t);});
joy.addEventListener('touchmove',e=>{e.preventDefault();if(!e.changedTouches)return;for(const t of e.changedTouches)if(t.identifier===joyId)updateJoy(t);});
joy.addEventListener('touchend',e=>{e.preventDefault();joyId=null;S.player.moveX=0;S.player.moveZ=0;stick.style.transform='translate(0,0)';});
function updateJoy(t){ const r=joy.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;
  let dx=t.clientX-cx,dy=t.clientY-cy,max=r.width/2-10,len=Math.hypot(dx,dy);
  if(len>max){dx=dx/len*max;dy=dy/len*max;}
  stick.style.transform=`translate(${dx}px,${dy}px)`; S.player.moveX=len<6?0:dx/max; S.player.moveZ=len<6?0:dy/max; }

const pinch={id1:null,id2:null,start:0};
addEventListener('touchstart',e=>{ if(e.touches&&e.touches.length===2){ pinch.id1=e.touches[0].identifier; pinch.id2=e.touches[1].identifier; pinch.start=camDist; } });
addEventListener('touchmove',e=>{ if(e.touches&&e.touches.length===2){ const a=e.touches[0],b=e.touches[1]; const d=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY); camDist=Math.max(5,Math.min(12,pinch.start*120/Math.max(1,d))); } });
addEventListener('wheel',e=>{ camDist=Math.max(5,Math.min(12,camDist+e.deltaY*0.01)); });

function nearestResource(){ let best=null,bd=Infinity;
  for(const r of S.resources){ if(!r.alive)continue; const d=Math.hypot(r.x-S.player.pos.x,r.z-S.player.pos.z); if(d<1.3&&d<bd){best=r;bd=d;} } return best; }
function nearestAnimal(){ let best=null,bd=1.4;
  for(const a of S.animals){ if(!a.alive)continue; const d=Math.hypot(a.group.position.x-S.player.pos.x,a.group.position.z-S.player.pos.z); if(d<bd){best=a;bd=d;} } return best; }
function nearestEnemy(){ let best=null,bd=1.8;
  for(const e of S.enemies){ if(e.life<=0)continue; const d=Math.hypot(e.group.position.x-S.player.pos.x,e.group.position.z-S.player.pos.z); if(d<bd){best=e;bd=d;} } return best; }
function attackEnemy(e){
  const p=S.player, dmg=S.inv.axe>0?12:6;
  e.life-=dmg;
  const dir=new THREE.Vector3(e.group.position.x-p.pos.x,0,e.group.position.z-p.pos.z); if(dir.length()>0)dir.normalize();
  e.group.position.addScaledVector(dir,0.5);
  const P=p.parts; P.armR.rotation.x=-1.2; setTimeout(()=>P.armR.rotation.x=0,220);
  if(e.life<=0){ scene.remove(e.group); S.enemies=S.enemies.filter(x=>x!==e); S.inv.meat++; say('击退夜敌，掉落生肉'); }
  else say('击中夜敌，继续攻击');
}
function say(t){ const m=document.getElementById('msg'); m.textContent=t; m.style.opacity=1; clearTimeout(m._t); m._t=setTimeout(()=>m.style.opacity=0,1600); }

function collect(){
  const e=nearestEnemy();
  if(e){ attackEnemy(e); renderRecipes(); renderBag(); updateHud(); return; }
  const r=nearestResource(), a=nearestAnimal();
  const rd=r?Math.hypot(r.x-S.player.pos.x,r.z-S.player.pos.z):Infinity;
  const ad=a?Math.hypot(a.group.position.x-S.player.pos.x,a.group.position.z-S.player.pos.z):Infinity;
  if(a&&ad<rd){ a.alive=false; a.group.visible=false; S.inv.meat++; say('抓到野兔，获得肉'); }
  else if(r){
    r.hp--;
    if(r.type==='tree'){ const n=S.inv.axe>0?2:1; S.inv.log+=n; say(S.inv.axe>0?'挥斧砍下木头':'采到木头'); }
    else if(r.type==='sapling'){ S.inv.stick++; S.inv.grass++; say('采到树枝和草'); }
    else if(r.type==='rock'){ S.inv.stone++; say('采到石头'); }
    else if(r.type==='grass'){ S.inv.grass++; say('采到草'); }
    else if(r.type==='meat'){ S.inv.meat++; say('获得肉'); }
    else { S.inv.berry++; say('采到浆果'); }
    const P=S.player.parts; P.armR.rotation.x=-1.2; setTimeout(()=>P.armR.rotation.x=0,220);
    if(r.hp<=0){ r.alive=false; r.mesh.visible=false; r.respawn=rand(12,25); }
  } else { say('附近没有可采集的资源'); return; }
  renderRecipes(); renderBag(); updateHud();
}
function jump(){ const p=S.player; if(!inWater()&&p.grounded){ p.vy=6.5; p.grounded=false; } }
function eat(){
  if(shoreNear()&&S.thirst<100){ S.thirst=Math.min(100,S.thirst+35); say('喝了水，缓解口渴'); renderBag(); updateHud(); return; }
  if(S.inv.cooked>0){ S.inv.cooked--; S.hunger=Math.min(100,S.hunger+45); say('吃了烤肉，吃饱了'); }
  else if(S.inv.meat>0){ S.inv.meat--; S.hunger=Math.min(100,S.hunger+30); say('吃了生肉'); }
  else if(S.inv.berry>0){ S.inv.berry--; S.hunger=Math.min(100,S.hunger+15); say('吃了浆果'); }
  else { say('没有食物，先去采集或烤肉'); return; }
  renderBag(); updateHud();
}
function inWater(){ return Math.hypot(S.player.pos.x,S.player.pos.z)>ISLAND; }
function shoreNear(){ const r=Math.hypot(S.player.pos.x,S.player.pos.z); return r>ISLAND-2.2 && r<MAX_WATER+0.5; }

function bind(id,fn){ const el=document.getElementById(id); if(!el)return; el.addEventListener('touchstart',e=>{e.preventDefault();el.classList.add('active');fn();}); el.addEventListener('touchend',()=>el.classList.remove('active')); }
bind('btnCollect',collect); bind('btnJump',jump); bind('btnEat',eat);
document.getElementById('btnCraft').addEventListener('touchstart',e=>{e.preventDefault(); closePanels(); document.getElementById('buildControls').style.display='none'; panel.classList.add('open'); document.getElementById('panelTitle').textContent='制作'; renderRecipes();});
document.getElementById('btnBuild').addEventListener('touchstart',e=>{e.preventDefault(); closePanels(); document.getElementById('buildControls').style.display='none'; panel.classList.add('open'); document.getElementById('panelTitle').textContent='建造'; renderRecipes();});
document.getElementById('btnBag').addEventListener('touchstart',e=>{e.preventDefault(); closePanels(); bagPanel.classList.add('open'); renderBag();});
document.getElementById('btnMap').addEventListener('touchstart',e=>{e.preventDefault(); closePanels(); mapPanel.classList.add('open'); drawMap();});
document.getElementById('btnSettings').addEventListener('touchstart',e=>{e.preventDefault(); closePanels(); settingsPanel.classList.add('open');});
document.querySelectorAll('.panel-close').forEach(btn=>{
  const close=e=>{e.preventDefault();closePanels();};
  btn.addEventListener('touchstart',close); btn.addEventListener('click',close);
});
document.getElementById('btnRotate').addEventListener('touchstart',e=>{e.preventDefault(); if(ghost)ghost.rotation.y+=Math.PI/4;});
document.getElementById('btnPlace').addEventListener('touchstart',e=>{e.preventDefault(); if(!buildRecipe){say('先选择要建造的东西');return;} if(!canMake(buildRecipe)){say('材料不够');return;} const p=S.player; buildRecipe.make(p.pos.x,p.pos.z); removeGhost(); document.getElementById('buildControls').style.display='none'; say('放置完成'); renderRecipes(); renderBag(); updateHud();});
document.getElementById('btnCancelBuild').addEventListener('touchstart',e=>{e.preventDefault(); removeGhost(); closePanels();});
document.getElementById('btnOutfit').addEventListener('touchstart',e=>{e.preventDefault(); S.outfit=(S.outfit+1)%OUTFITS.length; applyOutfit(); say('已切换：'+OUTFITS[S.outfit].name); saveGame();});

function nearFire(){ for(const f of S.fires) if(Math.hypot(f.group.position.x-S.player.pos.x,f.group.position.z-S.player.pos.z)<3.2)return true; return false; }

function drawMap(){
  const ctx=mapCanvas.getContext('2d'); const w=mapCanvas.width, h=mapCanvas.height;
  ctx.fillStyle='#2f5d3a'; ctx.fillRect(0,0,w,h);
  ctx.strokeStyle='#e6d39a'; ctx.lineWidth=3; ctx.beginPath(); ctx.arc(w/2,h/2,w/2-4,0,Math.PI*2); ctx.stroke();
  const px=w/2+(S.player.pos.x/ISLAND)*(w/2-6), py=h/2+(S.player.pos.z/ISLAND)*(h/2-6);
  for(const b of S.builds){ const bx=w/2+(b.group.position.x/ISLAND)*(w/2-6), by=h/2+(b.group.position.z/ISLAND)*(h/2-6); ctx.fillStyle='#c89a62'; ctx.fillRect(bx-2,by-2,4,4); }
  for(const lm of S.landmarks){ const lx=w/2+(lm.group.position.x/ISLAND)*(w/2-6), ly=h/2+(lm.group.position.z/ISLAND)*(h/2-6); ctx.fillStyle='#e8c96a'; ctx.beginPath(); ctx.arc(lx,ly,3,0,Math.PI*2); ctx.fill(); }
  ctx.fillStyle='#e06a5e'; ctx.beginPath(); ctx.arc(px,py,5,0,Math.PI*2); ctx.fill();
}

function applyQuality(q){
  if(!renderer)return;
  if(q==='high'){ renderer.setPixelRatio(Math.min(devicePixelRatio,2)); renderer.shadowMap.enabled=true; }
  else if(q==='balanced'){ renderer.setPixelRatio(1); renderer.shadowMap.enabled=true; }
  else { renderer.setPixelRatio(1); renderer.shadowMap.enabled=false; }
}
document.getElementById('qHigh').addEventListener('touchstart',e=>{e.preventDefault();applyQuality('high');markQ('qHigh');});
document.getElementById('qBalanced').addEventListener('touchstart',e=>{e.preventDefault();applyQuality('balanced');markQ('qBalanced');});
document.getElementById('qPerf').addEventListener('touchstart',e=>{e.preventDefault();applyQuality('performance');markQ('qPerf');});
function markQ(id){ ['qHigh','qBalanced','qPerf'].forEach(x=>document.getElementById(x).classList.toggle('on',x===id)); }

const LAYOUT_KEY='islandBtnLayout';
let layout={}; try{ layout=JSON.parse(localStorage.getItem(LAYOUT_KEY))||{}; }catch(e){}
function saveLayout(){ try{ localStorage.setItem(LAYOUT_KEY,JSON.stringify(layout)); }catch(e){} }
document.querySelectorAll('.act').forEach(btn=>{
  const key=btn.id;
  if(layout[key]){ btn.style.left=layout[key].x+'px'; btn.style.top=layout[key].y+'px'; }
  let drag=false,ox=0,oy=0;
  btn.addEventListener('touchstart',e=>{ const t=e.changedTouches&&e.changedTouches[0]; if(!t)return; ox=t.clientX-btn.offsetLeft; oy=t.clientY-btn.offsetTop; drag=true; });
  btn.addEventListener('touchmove',e=>{ if(!drag||!e.changedTouches)return; e.preventDefault(); const t=e.changedTouches[0]; btn.style.left=(t.clientX-ox)+'px'; btn.style.top=(t.clientY-oy)+'px'; layout[key]={x:btn.offsetLeft,y:btn.offsetTop}; saveLayout(); });
  btn.addEventListener('touchend',()=>{ drag=false; });
});

function updateQuest(){
  while(S.quest<QUESTS.length && QUESTS[S.quest].done()) S.quest++;
  questEl.textContent=S.quest<QUESTS.length?('任务：'+QUESTS[S.quest].text):'任务已全部完成';
}
function updateHud(){
  const set=(id,val)=>{document.querySelector('#'+id+'Bar i').style.width=Math.max(0,Math.min(100,val))+'%'; document.getElementById(id+'Text').textContent=Math.round(val);};
  set('health',S.health); set('hunger',S.hunger); set('thirst',S.thirst); set('stamina',S.stamina);
  document.getElementById('logCount').textContent=S.inv.log; document.getElementById('grassCount').textContent=S.inv.grass;
  document.getElementById('stoneCount').textContent=S.inv.stone; document.getElementById('stickCount').textContent=S.inv.stick;
  document.getElementById('meatCount').textContent=S.inv.meat; document.getElementById('berryCount').textContent=S.inv.berry;
  document.getElementById('axeCount').textContent=S.inv.axe;
  document.getElementById('equipSlot').textContent=S.inv.axe>0?'🪓':'✊';
  const weatherName={sunny:'晴',cloudy:'多云',rain:'雨'}[S.weather];
  document.getElementById('dayInfo').textContent=`第 ${S.day} 天 · ${S.isNight?'黑夜':'白天'} · ${weatherName}`;
  updateQuest();
}

const SAVE_KEY='islandSurvivalSave';
function saveGame(){
  try{ localStorage.setItem(SAVE_KEY,JSON.stringify({
    x:S.player.pos.x, z:S.player.pos.z, health:S.health, hunger:S.hunger, thirst:S.thirst, stamina:S.stamina, sanity:S.sanity,
    inv:S.inv, time:S.time, day:S.day, outfit:S.outfit, quest:S.quest,
    resources:S.resources.map(r=>({id:r.id,type:r.type,x:r.x,z:r.z,alive:r.alive,hp:r.hp})),
    builds:S.builds.map(b=>({kind:b.kind,x:b.group.position.x,z:b.group.position.z,ry:b.group.rotation.y}))
  })); }catch(x){}
}
function loadGame(){
  try{ const d=JSON.parse(localStorage.getItem(SAVE_KEY)); if(!d)return false;
    S.player.pos.x=d.x; S.player.pos.z=d.z; S.health=d.health; S.hunger=d.hunger; S.thirst=d.thirst; S.stamina=d.stamina; S.sanity=d.sanity||100;
    S.inv=d.inv; S.inv.cooked=S.inv.cooked||0; S.time=d.time; S.day=d.day; S.outfit=d.outfit||0; S.quest=d.quest||0;
    if(d.resources) for(const saved of d.resources){ const r=S.resources.find(v=>v.id===saved.id)||S.resources.find(v=>v.type===saved.type&&Math.abs(v.x-saved.x)<.1&&Math.abs(v.z-saved.z)<.1); if(r){r.alive=saved.alive;r.hp=saved.hp;r.mesh.visible=saved.alive;} }
    if(d.builds) for(const b of d.builds){ if(b.kind==='fire')makeFire(b.x,b.z); else if(b.kind==='crate')makeCrate(b.x,b.z); else makeWall(b.x,b.z,b.ry); }
    applyOutfit(); return true;
  }catch(x){ return false; }
}
document.getElementById('btnResetSave').addEventListener('touchstart',e=>{ e.preventDefault(); try{localStorage.removeItem(SAVE_KEY);}catch(x){} location.reload(); });
addEventListener('beforeunload',saveGame);

function updateAnimals(dt){
  for(const a of S.animals){ if(!a.alive)continue;
    const dx=a.group.position.x-S.player.pos.x, dz=a.group.position.z-S.player.pos.z, d=Math.hypot(dx,dz);
    if(d<3){ a.dir=Math.atan2(dx,dz); a.speed=1.5; }
    else { a.wander-=dt; if(a.wander<=0){a.dir=rand(0,Math.PI*2);a.wander=rand(1.5,4);a.speed=rand(.55,1.05);} }
    a.group.position.x+=Math.sin(a.dir)*a.speed*dt; a.group.position.z+=Math.cos(a.dir)*a.speed*dt;
    const r=Math.hypot(a.group.position.x,a.group.position.z); if(r>ISLAND-1){a.group.position.x*=(ISLAND-1)/r;a.group.position.z*=(ISLAND-1)/r;}
    a.group.rotation.y=a.dir;
  }
  for(const a of S.animals){ if(!a.alive&&a.group.parent)scene.remove(a.group); }
  S.animals=S.animals.filter(a=>a.alive);
  if(S.animals.length<3&&Math.random()<dt*0.4)spawnAnimal();
}
function updateRain(dt){
  rainGroup.visible=S.weather==='rain';
  if(!rainGroup.visible)return;
  const px=S.player.pos.x,pz=S.player.pos.z;
  for(const r of rain){ r.mesh.position.y-=dt*8; if(r.mesh.position.y<0){r.mesh.position.y=rand(4,8);r.mesh.position.x=px+rand(-18,18);r.mesh.position.z=pz+rand(-18,18);} }
}

let last=performance.now(), saveTick=0, fpsFrames=0, fpsTime=0, fps=0, avgFps=0, minFps=999;
function loop(now){
  const dt=Math.min(.05,(now-last)/1000); last=now;
  if(S.running&&!S.gameOver){
    S.time+=dt; const cycle=(S.time%90)/90; S.isNight=cycle>=0.55; S.day=Math.floor(S.time/90)+1;
    S.weatherT+=dt; const wt=S.weatherT%40; S.weather=wt<14?'sunny':wt<24?'cloudy':'rain';
    const p=S.player;
    const inputX=p.moveX, inputY=p.moveZ;
    const yaw=p.group.rotation.y;
    const fwdX=Math.sin(yaw), fwdZ=Math.cos(yaw);
    const rightX=-Math.cos(yaw), rightZ=Math.sin(yaw);
    let moveX=fwdX*(-inputY)+rightX*inputX;
    let moveZ=fwdZ*(-inputY)+rightZ*inputX;
    const mag=Math.hypot(moveX,moveZ);
    if(mag>1){ moveX/=mag; moveZ/=mag; }
    const water=inWater();
    p.speed=water?3.2:5.5;
    p.pos.x+=moveX*p.speed*dt; p.pos.z+=moveZ*p.speed*dt;
    const dc=Math.hypot(p.pos.x,p.pos.z); const maxR=water?MAX_WATER:ISLAND; if(dc>maxR){ p.pos.x=p.pos.x/dc*maxR; p.pos.z=p.pos.z/dc*maxR; }
    if(water){ p.grounded=false; p.pos.y=0.12+Math.sin(S.time*4)*0.08; if(S.stamina>0)S.stamina=Math.max(0,S.stamina-dt*5); }
    else if(!p.grounded){ p.vy-=18*dt; p.pos.y+=p.vy*dt; if(p.pos.y<=0){p.pos.y=0;p.vy=0;p.grounded=true;} }
    p.walk+=mag>0.1?dt*8:0;
    p.group.position.copy(p.pos);
    if(mag>0.1) p.group.rotation.y=Math.atan2(moveX,moveZ);

    S.hunger=Math.max(0,S.hunger-dt*0.8); S.thirst=Math.max(0,S.thirst-dt*(S.weather==='rain'?0.3:0.5));
    if(mag>0.75&&S.stamina>0){ S.stamina=Math.max(0,S.stamina-dt*8); } else { S.stamina=Math.min(100,S.stamina+dt*10); }
    if(S.hunger<=0||S.thirst<=0)S.health=Math.max(0,S.health-dt*2);
    if(S.isNight&&!nearFire()){S.sanity=Math.max(0,S.sanity-dt*3);S.health=Math.max(0,S.health-dt*1.2);}
    else if(S.isNight&&nearFire()){S.sanity=Math.min(100,S.sanity+dt*1.5);} else S.sanity=Math.min(100,S.sanity+dt*1);

    for(const f of S.fires)f.life-=dt;
    S.fires=S.fires.filter(f=>{if(f.life<=0){scene.remove(f.group);return false;}return true;});
    for(const r of S.resources){ if(!r.alive){ r.respawn-=dt; if(r.respawn<=0){ r.alive=true; r.mesh.visible=true; r.hp=r.type==='tree'?3:1; } } }
    updateAnimals(dt); updateRain(dt);
    if(S.isNight&&S.enemies.length<5&&Math.random()<dt*0.5)spawnEnemy();
    for(const e of S.enemies){ const dir=new THREE.Vector3(p.pos.x-e.group.position.x,0,p.pos.z-e.group.position.z); const d=dir.length(); if(d>0.001)dir.normalize();
      e.group.position.addScaledVector(dir,e.speed*dt); e.group.lookAt(p.pos.x,0,p.pos.z); e.attackCd-=dt;
      if(d<1.1&&e.attackCd<=0){S.health=Math.max(0,S.health-dt*8);e.attackCd=.8;} }
    if(!S.isNight){ for(const e of S.enemies) scene.remove(e.group); S.enemies=[]; }
    S.enemies=S.enemies.filter(e=>e.life>0);

    const P=p.parts, w=p.walk, swing=Math.sin(w)*0.6;
    if(p.mixer){
      p.mixer.update(dt);
      const target=mag>0.1?(p.actions.Walk||p.actions.Run):p.actions.Idle;
      if(target&&p.currentAction!==target){ if(p.currentAction)p.currentAction.fadeOut(0.2); target.reset().fadeIn(0.2).play(); p.currentAction=target; }
    } else {
      P.legL.rotation.x=swing; P.legR.rotation.x=-swing; P.armL.rotation.x=-swing;
      P.body.position.y=1.02+(Math.sin(w)*0.03); P.mouth.scale.y=S.sanity>40?1:0.4;
    }

    const ang=p.group.rotation.y;
    camera.position.set(p.pos.x-Math.sin(ang)*camDist, 5.5, p.pos.z-Math.cos(ang)*camDist);
    camera.lookAt(p.pos.x,1,p.pos.z);

    if(S.isNight){sun.intensity=0.15;hemi.intensity=0.35;scene.background.set(0x10162a);scene.fog.color.set(0x10162a);}
    else if(S.weather==='rain'){sun.intensity=.65;hemi.intensity=.65;scene.background.set(0x6e7f88);scene.fog.color.set(0x6e7f88);}
    else if(S.weather==='cloudy'){sun.intensity=1.05;hemi.intensity=.8;scene.background.set(0xaebfc2);scene.fog.color.set(0xaebfc2);}
    else{sun.intensity=1.4;hemi.intensity=0.9;scene.background.set(0x9fc8d8);scene.fog.color.set(0x9fc8d8);}

    saveTick+=dt; if(saveTick>5){ saveTick=0; saveGame(); }
    if(S.health<=0&&!S.gameOver){ S.gameOver=true; showGameOver(); }
    updateHud();
  }
  clouds.forEach(c=>{c.position.x+=dt*0.15; if(c.position.x>24)c.position.x=-24;});
  water.position.y=-0.08+Math.sin(S.time*1.5)*0.06;
  fpsFrames++; fpsTime+=dt;
  if(fpsTime>=1){ fps=fpsFrames/fpsTime; avgFps=avgFps*0.8+fps*0.2; minFps=Math.min(minFps,fps); fpsFrames=0; fpsTime=0;
    document.getElementById('fpsInfo').textContent=`FPS ${Math.round(fps)} · 均 ${Math.round(avgFps)} · 低 ${Math.round(minFps)}`; }
  if(renderer)renderer.render(scene,camera); requestAnimationFrame(loop);
}

function initGame(){
  if(typeof THREE==='undefined'){document.getElementById('msg').textContent='3D 引擎没加载出来，请刷新';document.getElementById('msg').style.opacity=1;return;}
  if(!webglOK()){document.getElementById('msg').textContent='这台手机浏览器不支持 WebGL，3D 画面打不开';document.getElementById('msg').style.opacity=1;return;}
  buildPlayer(); loadCharacterModel(); spawnResources(); makeCave(-14,-8); makeRuins(13,-9); makeCamp(9,12); spawnAnimal(); spawnAnimal(); spawnAnimal();
  renderRecipes(); renderBag(); updateHud(); loop(performance.now());
}
const startBtn=document.getElementById('startBtn'), continueBtn=document.getElementById('continueBtn');
function showGameOver(){
  const ov=document.getElementById('overlay'); ov.classList.remove('hidden');
  ov.querySelector('h1').textContent='你倒下了';
  ov.querySelector('p').textContent='生命值耗尽：白天多采集食物和水，夜晚待在篝火旁取暖；夜敌靠近时用斧头击退。可以重新开始。';
  continueBtn.style.display='none';
  startBtn.textContent='重新开始';
  startBtn.onclick=()=>{ try{localStorage.removeItem(SAVE_KEY);}catch(x){} location.reload(); };
}
startBtn.addEventListener('click',()=>{ S.running=true; closePanels(); document.getElementById('overlay').classList.add('hidden'); });
continueBtn.addEventListener('click',()=>{ if(loadGame()){ S.running=true; closePanels(); document.getElementById('overlay').classList.add('hidden'); } });
if(localStorage.getItem(SAVE_KEY)){ continueBtn.style.display='block'; }
initGame();