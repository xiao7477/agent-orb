import assert from 'node:assert/strict';
import { mkdtemp,readFile,writeFile,mkdir,readdir,rm,symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join,resolve,dirname } from 'node:path';
import { pathToFileURL } from 'node:url';
import ts from 'typescript';
const root=resolve('.'),temp=await mkdtemp(join(tmpdir(),'agent-orb-check-'));
try {
  await writeFile(join(temp,'package.json'),'{"type":"module"}');
  await symlink(join(root,'node_modules'),join(temp,'node_modules'));
  async function transpile(dir){for(const entry of await readdir(join(root,dir),{withFileTypes:true})){const path=join(dir,entry.name);if(entry.isDirectory())await transpile(path);else if(/\.tsx?$/.test(path)){
    const source=await readFile(join(root,path),'utf8');
    let code=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext,jsx:ts.JsxEmit.ReactJSX}}).outputText;
    code=code.replace(/(from\s*|import\s*\()(['"])(\.[^'"]+)\2/g,(_,start,q,id)=>`${start}${q}${id}.js${q}`);
    const out=join(temp,path.replace(/\.tsx?$/,'.js'));await mkdir(dirname(out),{recursive:true});await writeFile(out,code);
  }}}
  await transpile('src');
  const mod=path=>import(pathToFileURL(join(temp,path)).href);
  const catalog=await mod('src/core/catalog.js'),f=await mod('src/core/face.js'),g=await mod('src/engine/three/geometry.js'),char=await mod('src/engine/core/character.js'),activity=await mod('src/engine/core/activities.js');
  const layout=await mod('src/core/layout.js');
  const {AgentOrb}=await mod('src/components/AgentOrb.js');
  const React=(await import('react')).default,{renderToStaticMarkup}=await import('react-dom/server');
  const config=structuredClone(catalog.DEFAULT_CONFIG);assert.deepEqual(catalog.parseConfig(config),config);
  for(const bad of [{...config,accessories:{hat:'unknown'}},{...config,accessories:{hat:'none',glasses:'unknown'}},{...config,accessories:{hat:'none',hatColor:'red'}},{...config,accessories:{hat:'none',glassesSize:NaN}},{...config,accessories:{hat:'none',hatSize:2}},{...config,accessories:{hat:'none',hatX:Infinity}},{...config,accessories:{hat:'none',glassesY:31}},{...config,accessories:{hat:'none',bowTie:'unknown'}},{...config,accessories:{hat:'none',bowColor:'blue'}},{...config,accessories:{hat:'none',bowSize:0}},{...config,accessories:{hat:'none',pipe:'unknown'}},{...config,accessories:{hat:'none',pipeColor:'brown'}},{...config,accessories:{hat:'none',pipeSize:NaN}},{...config,accessories:null},{...config,version:4},{...config,shape:{id:'unknown',depth:1}},{...config,material:{id:'fur',color:'url(x)'}},{...config,face:{...config.face,spacing:Infinity}},{...config,scene:{...config.scene,badge:'unknown'}}])assert.throws(()=>catalog.parseConfig(bad));
  for(const key of ['hatX','hatY','glassesX','glassesY','bowX','bowY','pipeX','pipeY','headphonesX','headphonesY','headphonesZ','handsX','handsY','handsZ'])for(const offset of [-30,30]){const c={...config,accessories:{...config.accessories,[key]:offset}};assert.deepEqual(catalog.parseConfig(c),c);assert.throws(()=>catalog.parseConfig({...c,accessories:{...c.accessories,[key]:offset<0?-30.2:30.2}}));}
  const legacy={...config,version:1,material:{id:'fur',color:'#315cff'},face:{...config.face,accessories:['cap','glasses']}};
  const migrated=catalog.parseConfig(legacy);assert.equal(migrated.version,3);assert.equal(migrated.material.character,'plain');assert.equal(migrated.accessories.hat,'beret');assert.ok(!('accessories' in migrated.face));
  for(const material of catalog.MATERIALS)assert.equal(catalog.parseConfig({...legacy,material:{id:material.id,color:'#315cff'}}).accessories.hat,'beret','legacy cap must migrate on every material');
  for(const material of [{...config.material,character:'unknown'},{...config.material,character:'fur-adventurer'}])assert.throws(()=>catalog.parseConfig({...config,material}));
  const v2={...config,version:2,material:{id:'fur',color:'#315cff',character:'fur-adventurer'}};delete v2.accessories;
  assert.equal(catalog.parseConfig(v2).accessories.hat,'beret');
  assert.equal(catalog.parseConfig({...v2,material:{...v2.material,character:'plain'}}).accessories.hat,'none');
  assert.equal(catalog.parseConfig({...config,material:v2.material,accessories:{hat:'none'}}).accessories.hat,'none','explicit off must override legacy character identity');
  for(const fields of [{headphones:'unknown'},{headphonesColor:'pink'},{headphonesSize:NaN},{headphonesSize:0.64},{headphonesSize:1.31},{hands:'unknown'},{hands:null},{handsColor:'pink'},{handsSize:NaN},{handsSize:0.64},{handsSize:1.31},{handsX:Infinity},{handsY:NaN},{handsZ:NaN},{handsZ:null}])assert.throws(()=>catalog.parseConfig({...config,accessories:{...config.accessories,...fields}}));
  const oldV3={...config,accessories:{hat:'beret'}};assert.equal(catalog.parseConfig(oldV3).accessories.headphones,'none');assert.equal(catalog.parseConfig(oldV3).accessories.headphonesColor,'#17191e');assert.equal(catalog.parseConfig(oldV3).accessories.glasses,'none');assert.equal(catalog.parseConfig(oldV3).accessories.bowTie,'none');assert.equal(catalog.parseConfig(oldV3).accessories.pipe,'none');
  assert.equal(catalog.parseConfig(oldV3).accessories.hands,'none');assert.equal(catalog.parseConfig(oldV3).accessories.handsColor,'auto');
  const {createAccessories}=await mod('src/engine/three/accessories.js');
  const autoFields=['hatColor','glassesColor','bowColor','pipeColor','pipeStemColor','headphonesColor','handsColor'];
  let autoAccessoryColorCases=0;
  for(const material of catalog.MATERIALS)for(const color of catalog.COLORS){
    const c={...config,material:{...config.material,id:material.id,color:color.color},accessories:{...config.accessories,hat:'beret',glasses:'round',bowTie:'classic',pipe:'classic',headphones:'over-ear',...Object.fromEntries(autoFields.map(key=>[key,'auto']))}};
    assert.deepEqual(catalog.parseConfig(c),c,'automatic choices must survive import without becoming fixed colors');
    const expected=(material.id==='outline'?color.color:color.color==='#ffffff'?'#000000':'#ffffff').slice(1);
    const model=createAccessories(c);
    for(const name of ['beret_body','glasses_ring_0','glasses_ring_1','glasses_bridge','bow_left','bow_right','bow_knot','pipe_bowl','pipe_rim','pipe_stem','pipe_mouthpiece','headphones_band','headphones_cup_left','headphones_cup_right','headphones_cushion_left','headphones_cushion_right'])assert.equal(model.group.getObjectByName(name).material.color.getHexString(),expected,`${name} auto color on ${material.id} ${color.color}`);
    model.dispose();
    const svg=renderToStaticMarkup(React.createElement(AgentOrb,{config:c,size:120,playing:false,renderMode:'svg'}));assert.ok(!/\b(?:fill|stroke)="auto"/.test(svg),'SVG must contain resolved colors');
    autoAccessoryColorCases++;
  }
  for(const key of autoFields)assert.throws(()=>catalog.parseConfig({...config,accessories:{...config.accessories,[key]:'automatic'}}));
  assert.equal(catalog.parseConfig(oldV3).accessories.headphonesZ,0,'old schemes default to centered depth');
  assert.equal(catalog.parseConfig(oldV3).accessories.handsZ,0,'old hands retain their default depth');
  assert.equal(catalog.parseConfig(oldV3).accessories.pipeStemColor,'#242328','old pipe stems retain their charcoal default');
  for(const bodyColor of ['#315cff','#ffffff']){
    const c={...config,material:{...config.material,color:bodyColor},accessories:{...config.accessories,pipe:'classic',pipeColor:'#ff7700',pipeStemColor:'#00d46a'}},model=createAccessories(c);
    assert.equal(model.group.getObjectByName('pipe_bowl').material.color.getHexString(),'ff7700');assert.equal(model.group.getObjectByName('pipe_stem').material.color.getHexString(),'00d46a');model.dispose();
  }
  let accessoryCombinations=0;
  for(const shape of catalog.SHAPE_OPTIONS)for(const material of catalog.MATERIALS)for(const hat of catalog.HATS)for(const glasses of catalog.GLASSES)for(const bow of catalog.BOW_TIES)for(const pipe of catalog.PIPES)for(const headset of catalog.HEADPHONES){
    const combo={...config,shape:{...config.shape,id:shape.id},material:{...config.material,id:material.id},accessories:{...config.accessories,hat:hat.id,glasses:glasses.id,bowTie:bow.id,pipe:pipe.id,headphones:headset.id}};
    assert.deepEqual(catalog.parseConfig(combo),combo);const role=createAccessories(combo);assert.equal(role.group.children.length,(hat.id==='beret'?1:0)+(glasses.id==='round'?1:0)+(bow.id==='classic'?1:0)+(pipe.id==='classic'?1:0)+(headset.id==='over-ear'?1:0));
    const frame=role.group.getObjectByName('round_glasses');assert.equal(!!frame,glasses.id==='round');
    if(frame){assert.equal(frame.children.length,3);for(const mesh of frame.children){const positions=mesh.geometry.getAttribute('position'),normals=mesh.geometry.getAttribute('normal');for(let i=0;i<positions.count;i++){const x=positions.getX(i),y=positions.getY(i),z=positions.getZ(i);assert.ok(Number.isFinite(x+y+z));assert.ok(z>g.surfaceZ(x,y,combo.shape.depth,shape.id),'frames must remain above the body');assert.ok(Math.abs(Math.hypot(normals.getX(i),normals.getY(i),normals.getZ(i))-1)<1e-5);}}}
    const tie=role.group.getObjectByName('bow_tie');assert.equal(!!tie,bow.id==='classic');
    if(tie){assert.equal(tie.children.length,3);for(const mesh of tie.children){const positions=mesh.geometry.getAttribute('position'),normals=mesh.geometry.getAttribute('normal');for(let i=0;i<positions.count;i++){const x=positions.getX(i),y=positions.getY(i),z=positions.getZ(i);assert.ok(Number.isFinite(x+y+z));assert.ok(z>g.surfaceZ(x,y,combo.shape.depth,shape.id),'bow tie must remain outside the body');assert.ok(g.surfaceZ(x,y,combo.shape.depth,shape.id)>0,`default bow tie must stay within ${shape.id} silhouette (${x}, ${y})`);assert.ok(Math.abs(Math.hypot(normals.getX(i),normals.getY(i),normals.getZ(i))-1)<1e-5);}}}
    const headModel=role.group.getObjectByName('headphones');assert.equal(!!headModel,headset.id==='over-ear');
    if(headModel)headModel.traverse(mesh=>{if(mesh.geometry)for(const key of ['position','normal'])assert.ok([...mesh.geometry.getAttribute(key).array].every(Number.isFinite),'headphones geometry must be finite on every shape and material');});
    const smallPipe=role.group.getObjectByName('small_pipe');assert.equal(!!smallPipe,pipe.id==='classic');
    if(smallPipe)smallPipe.traverse(mesh=>{if(mesh.geometry)for(const key of ['position','normal'])assert.ok([...mesh.geometry.getAttribute(key).array].every(Number.isFinite),'pipe geometry must be finite on every shape and material');});
    const stem=role.group.getObjectByName('pipe_stem');if(stem){const p=stem.geometry.getAttribute('position');for(let i=0;i<p.count;i++)assert.ok(p.getZ(i)>g.surfaceZ(p.getX(i),p.getY(i),combo.shape.depth,shape.id),'pipe stem must remain outside the body');}
    if(hat.id==='beret')assert.ok(Math.abs(role.group.getObjectByName('beret_mount').position.y-((50-layout.hatTop(shape.id))*0.035))<1e-8);
    role.dispose();accessoryCombinations++;
    for(const style of catalog.FACE_STYLES){const markup=renderToStaticMarkup(React.createElement(AgentOrb,{config:{...combo,face:{...config.face,style:style.id}},size:24,playing:false,renderMode:'svg'}));assert.equal(markup.includes('data-accessory="beret"'),hat.id==='beret');assert.equal(markup.includes('data-accessory="round-glasses"'),glasses.id==='round');assert.equal(markup.includes('data-accessory="bow-tie"'),bow.id==='classic');assert.equal(markup.includes('data-accessory="pipe"'),pipe.id==='classic');assert.equal(markup.includes('data-accessory="headphones"'),headset.id==='over-ear');}
  }
  let accessorySizeChecks=0;
  for(const shape of catalog.SHAPE_OPTIONS)for(const size of [0.65,1,1.3]) {
    const c={...config,shape:{...config.shape,id:shape.id},accessories:{...config.accessories,hat:'beret',glasses:'round',bowTie:'classic',hatColor:'#ff7700',hatSize:size,glassesColor:'#00d46a',glassesSize:size,bowColor:'#f03aa6',bowSize:size}};
    assert.deepEqual(catalog.parseConfig(c),c);
    const model=createAccessories(c),hat=model.group.getObjectByName('beret_mount'),frames=model.group.getObjectByName('round_glasses');
    assert.equal(hat.scale.x,size);assert.equal(hat.getObjectByName('beret_body').material.color.getHexString(),'ff7700');
    for(const frame of frames.children){assert.equal(frame.material.color.getHexString(),'00d46a');const p=frame.geometry.getAttribute('position');for(let i=0;i<p.count;i++)assert.ok(Number.isFinite(p.getX(i)+p.getY(i)+p.getZ(i)));}
    for(const mesh of model.group.getObjectByName('bow_tie').children){assert.equal(mesh.material.color.getHexString(),'f03aa6');const p=mesh.geometry.getAttribute('position');for(let i=0;i<p.count;i++)assert.ok(g.surfaceZ(p.getX(i),p.getY(i),c.shape.depth,shape.id)>0,`bow tie must fit ${shape.id} at size ${size}`);}
    model.dispose();accessorySizeChecks++;
  }
  const {roundGlasses,bowTie,headphones,ballHands,teachingPointer,bookAccessory,handSceneScale,accessorySceneScale}=await mod('src/core/accessories.js');
  const {Box3,Vector3}=await import('three');
  const near=(a,b,message)=>assert.ok(Math.abs(a-b)<1e-6,message);
  let headphonesScaleChecks=0,headphonesDepthChecks=0;
  for(const shape of catalog.SHAPE_OPTIONS)for(const material of ['soft','fur']){
    const base={...config,shape:{...config.shape,id:shape.id},material:{...config.material,id:material},accessories:{...config.accessories,headphones:'over-ear'}},role=createAccessories(base),headset=role.group.getObjectByName('headphones');
    const bounds=()=>new Box3().setFromObject(headset),baseBox=bounds(),baseSize=baseBox.getSize(new Vector3()),baseCenter=baseBox.getCenter(new Vector3());
    const drawing=headphones(base),drawingWidth=Math.max(...drawing.band.map(p=>p[0]))-Math.min(...drawing.band.map(p=>p[0])),drawingHeight=Math.max(...drawing.band.map(p=>p[1]))-Math.min(...drawing.band.map(p=>p[1]));
    for(const size of [0.65,1,1.3]){
      const scaled={...base,accessories:{...base.accessories,headphonesSize:size}},scaledRole=createAccessories(scaled),scaledHead=scaledRole.group.getObjectByName('headphones'),box=new Box3().setFromObject(scaledHead),extent=box.getSize(new Vector3()),center=box.getCenter(new Vector3());
      for(const axis of ['x','y','z'])near(extent[axis],baseSize[axis]*size,'the whole headset bounding box scales uniformly');
      near(center.x,baseCenter.x,'scale keeps horizontal center');
      for(const name of ['headphones_band','headphones_cup_left','headphones_cushion_right']){
        const a=new Box3().setFromObject(headset.getObjectByName(name)).getSize(new Vector3()),b=new Box3().setFromObject(scaledHead.getObjectByName(name)).getSize(new Vector3());
        for(const axis of ['x','y','z'])near(b[axis],a[axis]*size,name+' scales with the assembly');
      }
      const svg=headphones(scaled);near(Math.max(...svg.band.map(p=>p[0]))-Math.min(...svg.band.map(p=>p[0])),drawingWidth*size,'SVG headband width shrinks');near(Math.max(...svg.band.map(p=>p[1]))-Math.min(...svg.band.map(p=>p[1])),drawingHeight*size,'SVG headband height shrinks');
      scaledRole.dispose();headphonesScaleChecks++;
    }
    for(const depth of [-30,-4,4,30]){
      const moved={...base,accessories:{...base.accessories,headphonesX:25,headphonesZ:depth}},movedRole=createAccessories(moved),movedBox=new Box3().setFromObject(movedRole.group.getObjectByName('headphones'));
      for(const corner of ['min','max']){near(movedBox[corner].x,baseBox[corner].x,'depth changes never move left or right');near(movedBox[corner].y,baseBox[corner].y,'depth changes never move up or down');near(movedBox[corner].z-baseBox[corner].z,depth*.035,'depth moves the entire model forward or backward');}
      assert.deepEqual(headphones(moved),drawing,'SVG projection stays centered and ignores depth and legacy X');movedRole.dispose();headphonesDepthChecks++;
    }
    role.dispose();
  }
  let compactHeadbandChecks=0;
  for(const shape of ['heart','b','triangle','pillow','u','D','star'])for(const material of catalog.MATERIALS){
    const c={...config,shape:{...config.shape,id:shape},material:{...config.material,id:material.id},accessories:{...config.accessories,headphones:'over-ear'}},role=createAccessories(c),headset=role.group.getObjectByName('headphones'),band=headset.getObjectByName('headphones_band');
    const p=band.geometry.getAttribute('position'),{SHAPES}=await mod('src/engine/core/shapes.js'),bodyTop=Math.min(...SHAPES[shape].points.map(point=>point[1]));
    let crown=Infinity;
    for(let i=0;i<p.count;i++){
      const y=p.getY(i)+headset.position.y;
      crown=Math.min(crown,50-y/.035);
    }
    assert.ok(crown>0&&bodyTop-crown<9,'broad shoulders must not push the crown above the preview');
    assert.ok(bodyTop-crown>2,'compact crown keeps room above the head');
    if(['triangle','pillow','u','D','star'].includes(shape))for(const [x,y] of headphones(c).band)assert.equal(g.surfaceZ((x-50)*.035,(50-y)*.035,c.shape.depth,shape),0,'fitted headband must clear the upper outline');
    const largest={...c,accessories:{...c.accessories,headphonesSize:1.3}},large=createAccessories(largest),frame=accessorySceneScale(largest);large.group.updateMatrixWorld(true);
    near(frame,accessorySceneScale(c),'compact headset keeps the frame stable while resizing');
    large.group.getObjectByName('headphones').traverse(mesh=>{if(!mesh.geometry)return;const positions=mesh.geometry.getAttribute('position');for(let i=0;i<positions.count;i++){
      const v=new Vector3().fromBufferAttribute(positions,i).applyMatrix4(mesh.matrixWorld),x=50+v.x/.035*frame,y=50-v.y/.035*frame;
      assert.ok(x>4&&x<96&&y>4&&y<96,'largest compact headset fits the preview');
    }});
    const svg=headphones(largest);for(const [x,y] of svg.band)assert.ok(50+(y-50)*frame>4&&50+(x-50)*frame>4&&50+(x-50)*frame<96,'SVG crown fits too');
    large.dispose();role.dispose();compactHeadbandChecks++;
  }
  let ballHandsDepthChecks=0;
  for(const shape of catalog.SHAPE_OPTIONS)for(const material of ['soft','fur'])for(const mode of ['left','right','both']){
    const base={...config,shape:{...config.shape,id:shape.id},material:{...config.material,id:material},accessories:{...config.accessories,hands:mode}},role=createAccessories(base),baseBox=new Box3().setFromObject(role.group.getObjectByName('ball_hands')),drawing=ballHands(base);
    for(const depth of [-30,-4,4,30]){
      const moved={...base,accessories:{...base.accessories,handsZ:depth}},movedRole=createAccessories(moved),box=new Box3().setFromObject(movedRole.group.getObjectByName('ball_hands'));
      for(const corner of ['min','max']){near(box[corner].x,baseBox[corner].x,'hand depth keeps the left and right positions');near(box[corner].y,baseBox[corner].y,'hand depth keeps the height');near(box[corner].z-baseBox[corner].z,depth*.035,'selected hands move forward and backward together');}
      assert.deepEqual(ballHands(moved),drawing,'SVG hands ignore depth');near(accessorySceneScale(moved),accessorySceneScale(base),'hand depth keeps the frame');movedRole.dispose();ballHandsDepthChecks++;
    }
    role.dispose();
  }
  let ballHandsChecks=0,ballHandsStackChecks=0;
  for(const shape of catalog.SHAPE_OPTIONS)for(const material of catalog.MATERIALS)for(const mode of catalog.HANDS)for(const size of [0.65,1,1.3]){
    const c={...config,shape:{...config.shape,id:shape.id},material:{...config.material,id:material.id},accessories:{...config.accessories,hands:mode.id,handsSize:size}},drawing=ballHands(c),role=createAccessories(c),mount=role.group.getObjectByName('ball_hands');role.group.updateMatrixWorld(true);
    assert.deepEqual(catalog.parseConfig(c),c);const sides=mode.id==='none'?[]:mode.id==='both'?['left','right']:[mode.id];assert.equal(!!mount,sides.length>0);
    const markup=renderToStaticMarkup(React.createElement(AgentOrb,{config:c,size:120,playing:false,renderMode:'svg'}));assert.equal((markup.match(/data-hand-side=/g)??[]).length,sides.length);
    if(drawing){
      assert.equal(drawing.color,c.material.color,'auto hands match the character color');assert.deepEqual(drawing.pieces.map(p=>p.side),sides);
      for(const piece of drawing.pieces){
        const hand=mount.getObjectByName('hand_'+piece.side),box=new Box3().setFromObject(hand),center=box.getCenter(new Vector3()),extent=box.getSize(new Vector3());
        for(const axis of ['x','y','z'])near(extent[axis],drawing.radius*.035*2,'hands are true spheres');near(center.x,(piece.center[0]-50)*.035,'SVG and 3D use the same hand mount');near(center.y,(50-piece.center[1])*.035,'SVG and 3D use the same hand height');
        const p=hand.geometry.getAttribute('position'),n=hand.geometry.getAttribute('normal');hand.updateWorldMatrix(true,false);
        for(let i=0;i<p.count;i++){
          near(Math.hypot(p.getX(i),p.getY(i),p.getZ(i)),drawing.radius*.035,'the palm remains round');near(Math.hypot(n.getX(i),n.getY(i),n.getZ(i)),1,'hand normals are smooth');
          const v=new Vector3().fromBufferAttribute(p,i).applyMatrix4(hand.matrixWorld);assert.ok(Number.isFinite(v.x+v.y+v.z));assert.equal(g.surfaceZ(v.x,v.y,c.shape.depth,shape.id),0,'default hands float clear of the body');
        }
        for(const coordinate of piece.center)for(const edge of [-1,1]){const projected=50+(coordinate+edge*(drawing.radius+1.2)-50)*drawing.frameScale;assert.ok(projected>1&&projected<99,'maximum hand size fits the SVG export');}
        const coat=mount.getObjectByName('hand_fur_'+piece.side);assert.equal(!!coat,material.id==='fur');
        if(coat){const {DEFAULT_FUR}=await mod('src/engine/core/fur.js'),scale=new Vector3().setFromMatrixScale(coat.matrixWorld);for(const axis of ['x','y','z'])near(coat.material.uniforms.furLength.value*scale[axis],DEFAULT_FUR.length,'hand strands keep the body length at every ball size');assert.equal(coat.material.uniforms.furFaceTrim.value,0,'detached hands have no facial haircut');}
        assert.equal(new Vector3().setFromMatrixScale(hand.matrixWorld).x,1,'material coordinates retain the body scale');
      }
      const shifted={...c,accessories:{...c.accessories,handsX:3,handsY:-2,handsColor:'#315cff'}},moved=ballHands(shifted);
      assert.equal(moved.color,'#315cff');for(let i=0;i<moved.pieces.length;i++){near(moved.pieces[i].center[0]-drawing.pieces[i].center[0],3,'horizontal placement applies to selected hands');near(moved.pieces[i].center[1]-drawing.pieces[i].center[1],-2,'vertical placement applies to selected hands');}
      near(handSceneScale(shifted),handSceneScale(c),'manual position does not change the frame scale');
    }
    const resources=new Set();role.group.traverse(mesh=>{if(mesh.geometry)resources.add(mesh.geometry);if(mesh.material)resources.add(mesh.material);});let disposed=0;for(const resource of resources)resource.addEventListener('dispose',()=>disposed++);role.dispose();assert.equal(disposed,resources.size,'hands release shared geometry, material and fur resources');ballHandsChecks++;
  }
  for(const material of catalog.MATERIALS)for(const mode of catalog.HANDS){
    const c={...config,material:{...config.material,id:material.id},accessories:{...config.accessories,hat:'beret',glasses:'round',bowTie:'classic',pipe:'classic',headphones:'over-ear',hands:mode.id}},role=createAccessories(c);assert.equal(role.group.children.length,mode.id==='none'?5:6);role.dispose();ballHandsStackChecks++;
  }
  let wandChecks=0;
  for(const shape of ['pillow','triangle','star'])for(const mode of ['left','right','both'])for(const size of [0.7,1,1.25])for(const angle of [-35,0,40]){
    const c={...config,shape:{...config.shape,id:shape},accessories:{...config.accessories,hands:mode,pointer:'teaching',pointerSize:size,pointerAngle:angle}};
    assert.deepEqual(catalog.parseConfig(c),c);
    const drawing=teachingPointer(c);
    assert.ok(drawing,'teaching pointer must exist when hands are equipped');
    assert.ok(drawing.curvePoints.length>=16,'wand centerline has smooth curve samples');
    const pStart=drawing.curvePoints[0], pEnd=drawing.curvePoints[drawing.curvePoints.length-1];
    const dx=pEnd[0]-pStart[0], dy=pEnd[1]-pStart[1], len=Math.hypot(dx,dy);
    let maxDeviation=0;
    for(const pt of drawing.curvePoints){
      const cross=Math.abs((pt[0]-pStart[0])*dy-(pt[1]-pStart[1])*dx)/len;
      maxDeviation=Math.max(maxDeviation,cross);
    }
    assert.ok(maxDeviation>0.5,'wand must have noticeable organic curvature, not a straight cylinder');
    assert.ok(drawing.outlinePath.startsWith('M'),'outline path is a valid SVG path');
    const role=createAccessories(c);
    const wandMesh=role.group.getObjectByName('pointer_shaft');
    assert.ok(wandMesh,'wand mesh exists in 3D');
    const pos=wandMesh.geometry.getAttribute('position'), norm=wandMesh.geometry.getAttribute('normal');
    assert.ok(pos.count>100&&norm.count>100,'wand 3D geometry is dense and smooth');
    for(let i=0;i<pos.count;i++){
      assert.ok(Number.isFinite(pos.getX(i)+pos.getY(i)+pos.getZ(i)),'position must be finite');
      assert.ok(Math.abs(Math.hypot(norm.getX(i),norm.getY(i),norm.getZ(i))-1)<1e-3,'normal must be unit length');
    }
    const markup=renderToStaticMarkup(React.createElement(AgentOrb,{config:c,size:120,playing:false,renderMode:'svg'}));
    assert.ok(markup.includes('data-accessory="teaching-pointer"'),'SVG contains teaching pointer');
    assert.ok(markup.includes('data-pointer-part="shaft"'),'SVG contains wand shaft');
    role.dispose();
    wandChecks++;
  }
  let bookChecks=0;
  for(const shape of ['pillow','triangle','heart'])for(const material of ['flat','fur','soft'])for(const size of [0.7,1,1.25])for(const depth of [-10,0,15]){
    const handMode=bookChecks%2===0?'right':'left';
    const c={...config,shape:{...config.shape,id:shape},material:{...config.material,id:material},accessories:{...config.accessories,hands:'both',book:'classic',bookHand:handMode,bookSize:size,bookZ:depth,bookColor:'#8b263e',bookPagesColor:'#f6f1e3'}};
    assert.deepEqual(catalog.parseConfig(c),c);
    const drawing=bookAccessory(c);
    assert.ok(drawing,'book accessory drawing must exist when book is classic');
    assert.equal(drawing.side,handMode,'drawing side matches bookHand');
    assert.ok(drawing.handCenter,'book is tracked to hand center');
    assert.ok(drawing.coverPath.startsWith('M'),'coverPath is a valid SVG path');
    assert.ok(drawing.pagesPath.startsWith('M'),'pagesPath is a valid SVG path');
    assert.ok(drawing.ribbonPath.startsWith('M'),'ribbonPath is a valid SVG path');
    const role=createAccessories(c);
    const bookGroup=role.group.getObjectByName('magic_book');
    assert.ok(bookGroup,'magic_book group exists in 3D');
    bookGroup.traverse(mesh=>{
      if(mesh.geometry){
        const pos=mesh.geometry.getAttribute('position');
        assert.ok(pos.count>0,'mesh has vertices');
        for(let i=0;i<pos.count;i++){
          assert.ok(Number.isFinite(pos.getX(i)+pos.getY(i)+pos.getZ(i)),'position must be finite');
        }
      }
    });
    const markup=renderToStaticMarkup(React.createElement(AgentOrb,{config:c,size:120,playing:false,renderMode:'svg'}));
    assert.ok(markup.includes('data-accessory="book"'),'SVG contains book accessory');
    assert.ok(markup.includes('data-book-part="cover"'),'SVG contains book cover');
    assert.ok(markup.includes('data-book-part="pages"'),'SVG contains book pages');
    role.dispose();
    bookChecks++;
  }
  const baseBow={...config,accessories:{...config.accessories,bowTie:'classic'}},movedBow={...baseBow,accessories:{...baseBow.accessories,bowX:-3,bowY:2}};
  const bowA=bowTie(baseBow),bowB=bowTie(movedBow);for(let k=0;k<3;k++)for(let i=0;i<bowA.pieces[k].points.length;i++){assert.ok(Math.abs(bowB.pieces[k].points[i][0]-bowA.pieces[k].points[i][0]+3)<1e-8);assert.ok(Math.abs(bowB.pieces[k].points[i][1]-bowA.pieces[k].points[i][1]-2)<1e-8);}
  let centeredGlassesChecks=0;
  for(const shape of catalog.SHAPE_OPTIONS)for(const style of catalog.FACE_STYLES)for(const spacing of [0.75,1,1.2])for(const size of [0.65,1,1.3]){
    const c={...config,shape:{...config.shape,id:shape.id},face:{...config.face,style:style.id,spacing},accessories:{...config.accessories,glasses:'round',glassesSize:size,glassesX:0}},rings=roundGlasses(c).strokes.slice(0,2);
    const centers=rings.map(r=>{const xs=r.points.map(p=>p[0]);return (Math.min(...xs)+Math.max(...xs))/2;});
    assert.ok(Math.abs((centers[0]+centers[1])/2-51)<1e-8,'default glasses must center on the two eyes at every size and spacing');centeredGlassesChecks++;
    if(style.id!=='character'&&size===1&&shape.id==='pillow')for(let eye=0;eye<2;eye++)assert.ok(Math.abs(centers[eye]-(char.EYE_CENTERS[eye][0]+(eye?1:-1)*15*(spacing-1)))<1e-8);
  }
  for(const style of catalog.FACE_STYLES){
    const base={...config,face:{...config.face,style:style.id},accessories:{...config.accessories,hat:'beret',glasses:'round'}},shifted={...base,accessories:{...base.accessories,hatX:3,hatY:-2,glassesX:-4,glassesY:2}};
    const a=roundGlasses(base).strokes,b=roundGlasses(shifted).strokes;
    for(let k=0;k<a.length;k++)for(let i=0;i<a[k].points.length;i++){assert.ok(Math.abs(b[k].points[i][0]-a[k].points[i][0]+4)<1e-8);assert.ok(Math.abs(b[k].points[i][1]-a[k].points[i][1]-2)<1e-8);}
    const model=createAccessories(shifted),mount=model.group.getObjectByName('beret_mount');assert.ok(Math.abs(mount.position.x-3*0.035)<1e-8);assert.ok(Math.abs(mount.position.y-((50-layout.hatTop(base.shape.id))*0.035+2*0.035))<1e-8);model.dispose();
  }
  // Sample actual three-second responses, including independent wink and global blink.
  let sparkHeights=[];
  for(const emotion of catalog.EMOTIONS) for(let frame=0;frame<=90;frame++) {
    const pose=char.sampleMotion(frame/30,'idle',frame/30,false,emotion.id,frame/30),adapted=f.styledMotion('bars',pose);
    assert.ok(adapted.eyes.every(e=>e.rotate===0));
    const compiled=f.compileFace('bars',emotion.id),animated=f.animateStyledFace(compiled.face,'bars',emotion.id,pose,'full');
    const final=f.transformedStrokes(animated,pose,'bars',emotion.id);
    if(!['happy'].includes(emotion.id))for(const k of [0,4])assert.ok(Math.max(...final[k].points.map(p=>p[0]))-Math.min(...final[k].points.map(p=>p[0]))<1e-6,'long eyes must not rotate into slashes');
    if(emotion.id==='spark')sparkHeights.push(Math.max(...animated[0].points.map(p=>p[1]))-Math.min(...animated[0].points.map(p=>p[1])));
    const actor=f.compileFace('character',emotion.id),white=f.animateStyledFace(actor.face,'character',emotion.id,pose,'full'),pupil=f.animatePupils(actor.pupils,pose,emotion.id);
    assert.ok([...white,...pupil].every(s=>Number.isFinite(s.weight)&&s.points.flat().every(Number.isFinite)));
  }
  assert.ok(Math.min(...sparkHeights)<0.1&&Math.max(...sparkHeights)>12);
  assert.ok(sparkHeights.slice(1).every((h,i)=>Math.abs(h-sparkHeights[i])<2),'round-to-bar morph must remain continuous');
  const cue=f.compileFace('character','calm');assert.ok(cue.pupils[0].weight/cue.face[0].weight>0.55,'large pupils must remain readable');
  const blink={...char.sampleMotion(0,'idle',0,true),blink:0};
  assert.ok(f.animatePupils(cue.pupils,blink)[0].weight>cue.pupils[0].weight*0.98,'legacy blink must not collapse character pupils');
  assert.ok(f.animateStyledFace(cue.face,'character','calm',blink,'full')[0].points.every(p=>p[0]===cue.face[0].points[0][0]),'legacy blink must not turn whites into lids');
  const centerY=s=>(Math.min(...s.points.map(p=>p[1]))+Math.max(...s.points.map(p=>p[1])))/2;
  const totalHeight=s=>span(s,1)+f.faceStrokeWidth(s.weight);
  const span=(s,axis)=>Math.max(...s.points.map(p=>p[axis]))-Math.min(...s.points.map(p=>p[axis]));
  for(const expression of catalog.EMOTIONS){
    const face=f.compileFace('character',expression.id,0.75);
    const leftRight=Math.max(...face.face[0].points.map(p=>p[0]))+f.faceStrokeWidth(face.face[0].weight)/2;
    const rightLeft=Math.min(...face.face[4].points.map(p=>p[0]))-f.faceStrokeWidth(face.face[4].weight)/2;
    assert.ok(rightLeft-leftRight>0.5,'large eye whites must keep a gap at minimum spacing');
  }
  assert.equal(cue.face[9].weight+cue.face[10].weight,0,'friendly baseline must not have mandatory eyebrows');
  for(const closure of [1,0.75,0.5,0.25,0]){
    const pose={...blink,blink:closure},p=f.animatePupils(cue.pupils,pose);
    for(const k of [0,4])for(const axis of [0,1])assert.ok(span(p[k],axis)<=f.faceStrokeWidth(p[k].weight),'pupil should stay solid while blinking');
  }
  const actors=char.EXPRESSIONS.map(e=>({id:e.id,...f.compileFace('character',e.id)}));
  const exclusive=face=>assert.ok(!(face[8].weight>0&&face.slice(9).some(s=>s.weight>0)),'brows and mouth must never appear together');
  for(const actor of actors){
    assert.deepEqual(actor.face.slice(0,8),cue.face.slice(0,8),'expression changes must keep the same white capsules');
    assert.deepEqual(actor.pupils,cue.pupils,'expression changes must keep the same pupil capsules');
    exclusive(actor.face);
    for(let frame=0;frame<=30;frame++){
      const pose=char.sampleMotion(frame/10,'idle',frame/10,false,actor.id,frame/10);
      const fixed=f.styledMotion('character',pose);
      assert.ok(fixed.eyes.every(e=>e.x===0&&e.y===0&&e.sx===1&&e.sy===1&&e.rotate===0));
      const white=f.animateStyledFace(actor.face,'character',actor.id,pose,'full'),pupil=f.animatePupils(actor.pupils,pose,actor.id);
      exclusive(white);
      assert.ok(fixed.sx>=0.985&&fixed.sx<=1.015&&fixed.sy>=0.985&&fixed.sy<=1.015,'character body squash must stay subtle');
      for(const k of [0,4]){
        assert.ok(white[k].weight>=actor.face[k].weight*0.98&&white[k].weight<=actor.face[k].weight*1.04,'eye pulse must stay small');
        assert.ok(white[k].points.every(p=>p[0]===white[k].points[0][0]),'character eyes must stay open capsules');
        assert.ok(pupil[k].weight>=actor.pupils[k].weight*0.98,'pupils must not shrink away');
        assert.ok(Math.abs(pupil[k].weight/white[k].weight-actor.pupils[k].weight/actor.face[k].weight)<1e-9,'white and pupil must pulse together');
        assert.ok(Math.abs(centerY(white[k])-centerY(pupil[k]))<1e-9,'upward glances must move whites and pupils together');
        const whiteHeight=totalHeight(white[k])/totalHeight(actor.face[k]),pupilHeight=totalHeight(pupil[k])/totalHeight(actor.pupils[k]);
        assert.ok(whiteHeight>=0.94&&whiteHeight<=1.14,'vertical spring must stay an open, lightly stretched capsule');
        assert.ok(Math.abs(whiteHeight-pupilHeight)<1e-9,'white and pupil total heights must change proportionally');
      }
    }
    for(const from of actors)for(const t of [0,0.1,0.5,0.9,1]){
      exclusive(f.animateStyledFace(g.blendFace(from.face,actor.face,t),'character',actor.id,blink,'full'));
    }
  }
  const eyeRanges={};
  for(const id of ['curious','spark','happy','focus','relaxed']){
    const base=f.compileFace('character',id).face,heights=[],lifts=[];
    for(let frame=0;frame<=90;frame++){
      const pose=char.sampleMotion(frame/30,'idle',frame/30,false,id,frame/30),face=f.animateStyledFace(base,'character',id,pose,'full');
      heights.push(totalHeight(face[0])/totalHeight(base[0]));lifts.push(centerY(base[0])-centerY(face[0]));
      if(frame===0||frame===90){assert.ok(Math.abs(lifts.at(-1))<1e-9);assert.ok(Math.abs(heights.at(-1)-1)<1e-9,'eye motion must settle back to the original capsule');}
    }
    eyeRanges[id]={lift:Math.max(...lifts)-Math.min(...lifts),height:Math.max(...heights)-Math.min(...heights)};
  }
  assert.ok(eyeRanges.curious.lift>eyeRanges.relaxed.lift*2&&eyeRanges.spark.height>eyeRanges.focus.height*2,'expression-specific eyes must have distinct amplitudes');
  assert.ok(eyeRanges.spark.lift>1&&eyeRanges.spark.height>0.08,'vertical spring and lift must be visible');
  const idlePose=char.sampleMotion(0,'idle',0,true);
  for(const id of ['curious','focus','dizzy','wink','relaxed']){
    const face=f.compileFace('character',id).face;
    const response=char.sampleMotion(0.9,'idle',0.9,false,id,0.9);
    assert.notDeepEqual(f.animateStyledFace(face,'character',id,idlePose,'full').slice(8),f.animateStyledFace(face,'character',id,response,'full').slice(8),'the visible acting detail must animate');
  }
  const relaxed=f.compileFace('character','relaxed').face;assert.equal(relaxed[8].weight,0);assert.ok(relaxed[9].weight>0&&relaxed[10].weight>0,'relaxed must act with brows');
  const wry=f.compileFace('character','wink').face;assert.ok(wry[8].weight>0);assert.equal(wry[9].weight+wry[10].weight,0,'wry mouth must have no brows');
  const wryFrames=Array.from({length:91},(_,frame)=>{
    const pose=char.sampleMotion(frame/30,'idle',frame/30,false,'wink',frame/30),motion=f.styledMotion('character',pose,'wink'),face=f.animateStyledFace(wry,'character','wink',pose,'full');
    assert.equal(face[9].weight+face[10].weight,0);assert.ok(face[8].weight>0);assert.ok(span(face[8],0)+f.faceStrokeWidth(face[8].weight)<10,'wry mouth must stay a short arc');
    assert.strictEqual(f.styledMotion('symbols',pose,'wink'),pose,'symbol motion must retain its original response');
    return {motion,face};
  });
  assert.ok(Math.min(...wryFrames.map(f=>f.motion.roll))<-0.1&&Math.max(...wryFrames.map(f=>f.motion.roll))>0.1,'wry head must tilt both ways');
  assert.ok(Math.max(...wryFrames.map(f=>centerY(wry[0])-centerY(f.face[0])))>1.2,'wry eyes must glance upward');
  const mouthCenter=s=>(s.points[0][0]+s.points.at(-1)[0])/2;
  assert.ok(Math.max(...wryFrames.map(f=>mouthCenter(f.face[8])))>52&&Math.min(...wryFrames.map(f=>mouthCenter(f.face[8])))<50,'wry mouth must move to both sides');
  const slope=f=>f.face[8].points.at(-1)[1]-f.face[8].points[0][1];
  assert.ok(Math.min(...wryFrames.map(slope))<-1&&Math.max(...wryFrames.map(slope))>1,'mouth corner must switch sides without collapsing');
  assert.deepEqual(wryFrames.at(-1).face[8],wry[8],'mouth must settle back to its original short arc');
  assert.ok(['roll','yaw','pitch'].every(k=>Math.abs(wryFrames.at(-1).motion[k])<1e-9),'head must return to neutral');
  const stare=f.compileFace('character','surprised').face;
  assert.equal(f.animateStyledFace(stare,'character','surprised',idlePose,'full')[8].weight,0);
  assert.ok(f.animateStyledFace(stare,'character','surprised',char.sampleMotion(1.5,'idle',1.5,false,'surprised',1.5),'full')[8].weight>0);
  // Thin fur eyes must stay on the curved body at every supported shape/depth,
  // with separated white/pupil layers and valid smooth normals during their pulse.
  const thinWhite=new g.SurfaceFace('#08090b'),thinPupil=new g.SurfaceFace('#08090b');
  thinWhite.setRaised(true);thinWhite.setEyeColor('#ffffff');thinWhite.setThinEyes(g.FUR_CHARACTER_EYE_LAYERS.white);
  thinPupil.setRaised(true);thinPupil.setThinEyes(g.FUR_CHARACTER_EYE_LAYERS.pupil);
  const {FurSurface}=await mod('src/engine/three/fur.js');
  const furBody=g.createBodyGeometry(1.02,'pillow'),fur=new FurSurface(furBody,'#00b5ff',undefined,24);assert.equal(fur.mesh.material.uniforms.furFaceTrim.value,1,'body face trimming stays enabled');
  let thinEyeSurfaceChecks=0;
  const checkThinEyes=(shape,depth,id,seconds)=>{
    const compiled=f.compileFace('character',id),raw=char.sampleMotion(seconds,'idle',seconds,false,id,seconds),motion=f.styledMotion('character',raw,id);
    const white=layout.fitFace(f.animateStyledFace(compiled.face,'character',id,raw,'full'),shape),pupil=layout.fitFace(f.animatePupils(compiled.pupils,raw,id),shape);
    thinWhite.setShape(shape);thinPupil.setShape(shape);thinWhite.update(white,depth,motion.blink,motion,id);thinPupil.update(pupil,depth,motion.blink,motion,id);
    const layers=[thinWhite,thinPupil].map(face=>face.group.children.filter(mesh=>mesh.visible&&mesh.name.startsWith('thin_eye_')));
    assert.ok(layers.every(meshes=>meshes.length===2),'both white and pupil must be single continuous patches');
    for(const [layer,meshes] of layers.entries())for(const mesh of meshes){
      const positions=mesh.geometry.getAttribute('position'),normals=mesh.geometry.getAttribute('normal');
      let min=Infinity,max=-Infinity;
      for(let i=0;i<positions.count;i++){
        const x=positions.getX(i),y=positions.getY(i),z=positions.getZ(i),surface=g.surfaceZ(x,y,depth,shape);
        assert.ok(surface>0.05&&[x,y,z].every(Number.isFinite),'thin eyes must stay on the body');
        const height=z-surface;min=Math.min(min,height);max=Math.max(max,height);
        const length=Math.hypot(normals.getX(i),normals.getY(i),normals.getZ(i));
        assert.ok(Number.isFinite(length)&&Math.abs(length-1)<1e-5,'thin eye normals must remain valid');
      }
      const offset=layer?g.FUR_CHARACTER_EYE_LAYERS.pupil:g.FUR_CHARACTER_EYE_LAYERS.white;
      assert.ok(min>=offset-1e-5&&max<=offset+0.00401&&max<0.065,'fur eyes must stay a thin layer without a radius-sized bulge');
    }
    assert.ok(thinWhite.group.children.filter(mesh=>mesh.visible).every(mesh=>!mesh.name.startsWith('eye_stroke_')),'old raised eyes and overlapping endcaps must be hidden');
    assert.ok(g.FUR_CHARACTER_EYE_LAYERS.pupil>g.FUR_CHARACTER_EYE_LAYERS.white+g.FUR_CHARACTER_EYE_LAYERS.relief,'pupils must clear the entire white layer');
    fur.setEyeGroom(white,motion,id);
    assert.equal(fur.mesh.material.uniforms.furEyeGroom.value,1);
    for(let eye=0;eye<2;eye++){
      const points=g.strokeCoordinates(white[eye*4],eye*4,motion.blink,motion,id),segment=fur.mesh.material.uniforms.furEyeSegments.value[eye];
      assert.deepEqual(segment.toArray(),[...points[0],...points.at(-1)],'fur grooming must follow the animated whites exactly');
    }
    thinEyeSurfaceChecks++;
  };
  for(const shape of catalog.SHAPE_OPTIONS)for(const depth of [0.6,1.02,1.4])checkThinEyes(shape.id,depth,'calm',0);
  for(const id of ['happy','curious','relaxed','wink'])for(const seconds of [0.7,1.8,3])checkThinEyes('pillow',1.02,id,seconds);
  fur.setEyeGroom();assert.equal(fur.mesh.material.uniforms.furEyeGroom.value,0,'switching away from character eyes must restore the original fur');
  thinWhite.setThinEyes();thinWhite.update(cue.face,1.02,1);assert.ok(thinWhite.group.children.filter(mesh=>mesh.name.startsWith('thin_eye_')).every(mesh=>!mesh.visible),'switching material must hide thin patches');
  assert.ok(thinWhite.group.children.some(mesh=>mesh.visible&&mesh.name.startsWith('eye_stroke_')),'raised symbol/bar rendering must be restored');
  thinWhite.dispose();thinPupil.dispose();fur.dispose();furBody.dispose();
  const shapes=await mod('src/engine/core/shapes.js');
  assert.deepEqual([...shapes.FAMILY].sort(),catalog.SHAPE_OPTIONS.map(s=>s.id).sort(),'shape catalog and contour family must agree');
  let newShapeFaceClearance=0;
  for(const shape of ['ghost','hexagon']) {
    const contour=char.bodyContour(shape);
    assert.ok(shapes.SHAPES[shape].points.every(p=>p.every(n=>Number.isFinite(n)&&n>0&&n<100)),'new contours must stay in the shared view box');
    // The inflated surface needs exactly one positive outline crossing for every ray.
    for(let i=0;i<360;i++) {
      const a=(i+0.37)/360*Math.PI*2,dx=Math.cos(a),dy=Math.sin(a),hits=[];
      for(let j=0;j<contour.length;j++) {
        const p=contour[j],q=contour[(j+1)%contour.length],ex=q[0]-p[0],ey=q[1]-p[1],det=dx*ey-dy*ex;
        if(Math.abs(det)<1e-10)continue;
        const distance=(p[0]*ey-p[1]*ex)/det,t=(p[0]*dy-p[1]*dx)/det;
        if(distance>0&&t>=0&&t<1)hits.push(distance);
      }
      assert.equal(hits.length,1,`${shape} must have a single-valued inflated outline at angle ${a}`);
    }
    const mesh=g.createBodyGeometry(1.02,shape),positions=mesh.getAttribute('position');
    for(let i=0;i<192;i+=3) {
      const a=i/192*Math.PI*2,r=char.radiusAt(a,shape),k=32*193+i;
      assert.ok(Math.hypot(positions.getX(k)-r*Math.cos(a),positions.getY(k)-r*Math.sin(a))<1e-6,'3D equator must retain the SVG master contour');
    }
    mesh.dispose();
    for(const style of catalog.FACE_STYLES)for(const emotion of catalog.EMOTIONS)for(const second of [0,0.7,1.8]) {
      const compiled=f.compileFace(style.id,emotion.id,1.2),pose=char.sampleMotion(second,'idle',second,false,emotion.id,second);
      const layers=[f.transformedStrokes(layout.fitFace(f.animateStyledFace(compiled.face,style.id,emotion.id,pose,'full'),shape),pose,style.id,emotion.id)];
      if(style.id==='character')layers.push(f.transformedStrokes(layout.fitFace(f.animatePupils(compiled.pupils,pose,emotion.id),shape),pose,style.id,emotion.id));
      for(const layer of layers)for(const stroke of layer)if(stroke.weight>0)for(let k=0;k<128;k+=16)for(let side=0;side<8;side++) {
        const [x,y]=stroke.points[k],a=side/8*Math.PI*2,r=f.faceStrokeWidth(stroke.weight)/2;
        assert.ok(g.surfaceZ((x+r*Math.cos(a)-50)*0.035,(50-y-r*Math.sin(a))*0.035,1.02,shape)>0.05,`${shape} ${style.id} ${emotion.id} must fit its entire facial stroke on the body`);
        newShapeFaceClearance++;
      }
    }
  }
  let combinations=0,faceVertices=0;
  const motion=char.sampleMotion(1.2,'think',1.2,false,'curious',3);
  for(const shape of catalog.SHAPE_OPTIONS){
    for(const depth of [0.6,1.02,1.4]) {
      const body=g.createBodyGeometry(depth,shape.id);assert.ok(body.index.count>1000);
      for(const key of ['position','normal']){const a=body.getAttribute(key);assert.ok([...a.array].every(Number.isFinite),`${shape.id} ${key}`);}
      const normals=body.getAttribute('normal');for(let i=0;i<normals.count;i+=67)assert.ok(Math.abs(Math.hypot(normals.getX(i),normals.getY(i),normals.getZ(i))-1)<0.005);
      body.dispose();
    }
    for(const style of catalog.FACE_STYLES)for(const emotion of catalog.EMOTIONS) {
      const compiled=f.compileFace(style.id,emotion.id,0.9),face=new g.SurfaceFace('#fff',shape.id);
      for(const layer of [compiled.face,compiled.pupils,compiled.highlights])assert.ok(layer.length===11&&layer.every(s=>s.points.length===128&&s.points.flat().every(Number.isFinite)));
      for(const material of catalog.MATERIALS){
        const combo={...config,shape:{id:shape.id,depth:1.02},material:{id:material.id,color:'#8b3dff',character:'plain'},face:{...config.face,style:style.id,expression:emotion.id}};
        assert.deepEqual(catalog.parseConfig(combo),combo);combinations++;
      }
      face.update(layout.fitFace(f.animateStyledFace(compiled.face,style.id,emotion.id,motion,'full'),shape.id),1.02,f.styledMotion(style.id,motion).blink,f.styledMotion(style.id,motion),emotion.id);
      face.group.traverse(mesh=>{if(mesh.geometry){assert.ok([...mesh.geometry.getAttribute('position').array].every(Number.isFinite));faceVertices+=mesh.geometry.getAttribute('position').count;}});face.dispose();
    }
  }
  for(const style of catalog.FACE_STYLES){const a=f.compileFace(style.id,'curious'),b=f.compileFace(style.id,'happy');assert.notDeepEqual(a,b);}
  const base=f.compileFace('character','curious');assert.ok(base.pupils.some(s=>s.weight>0));assert.equal(base.face[8].weight,0);assert.ok(base.face.slice(9).every(s=>s.weight>0));
  for(const state of catalog.STATES){const frames=Array.from({length:60},(_,i)=>activity.sampleActivityMotion(i*0.4,'idle',i*0.4,'curious',i*0.4,false,{activity:state.id,cycleExpressions:true}));assert.ok(frames.every(frame=>[frame.yaw,frame.pitch,frame.x,frame.y,...frame.eyes.flatMap(e=>Object.values(e))].every(Number.isFinite)));if(state.id==='working')assert.ok(Math.max(...frames.map(f=>f.yaw))-Math.min(...frames.map(f=>f.yaw))>1);}
  for(const material of catalog.MATERIALS)for(const style of catalog.FACE_STYLES){const markup=renderToStaticMarkup(React.createElement(AgentOrb,{config:{...config,material:{...config.material,id:material.id},face:{...config.face,style:style.id}},size:24,playing:false}));assert.ok(markup.includes('data-style="'+style.id+'"'));assert.ok(markup.includes('width:24px'));}
  const lightRole=renderToStaticMarkup(React.createElement(AgentOrb,{config:migrated,size:16,playing:false,renderMode:'svg'}));assert.ok(lightRole.includes('data-accessory="beret"')&&!lightRole.includes('orb-renderer'));
  console.log(JSON.stringify({validConfigurations:combinations,shapeDepthChecks:catalog.SHAPE_OPTIONS.length*3,faceVertices,styles:catalog.FACE_STYLES.length,states:catalog.STATES.length,ssrCombinations:catalog.MATERIALS.length*catalog.FACE_STYLES.length,invalidImports:'rejected',legacyMigration:'passed',globalAccessoryCombinations:accessoryCombinations,autoAccessoryColorCases,independentPipeColors:'passed',smallPipeCompatibility:'passed',headphonesCompatibility:'passed',headphonesScaleChecks,headphonesDepthChecks,compactHeadbandChecks,ballHandsChecks,ballHandsStackChecks,ballHandsDepthChecks,wandChecks,bookChecks,globalHatOwnership:'passed',roundGlassesSurfaceClearance:'passed',bowTieSurfaceClearance:'passed',bowTieShapeFit:'passed',accessorySizeChecks,accessoryColors:'passed',accessoryPositions:'passed',centeredGlassesChecks,independentAccessories:'passed',barResponseFrames:910,characterNoBlink:'passed',tightEyeSpacing:'passed',solidPupils:'passed',subtleEyePulse:'passed',verticalEyeSpring:'passed',wryMouthActing:'passed',thinFurEyes:'passed',thinEyeSurfaceChecks,newShapeContours:'passed',newShapeFaceClearance,expressionEyeRanges:eyeRanges,fixedCapsuleEyes:'passed',exclusiveActingChannels:'passed'}));
} finally {await rm(temp,{recursive:true,force:true});}
