import { useId } from 'react';
import { roundGlasses,bowTie,smallPipe,headphones,ballHands,teachingPointer,bookAccessory,accessoryColors,accessorySceneScale } from '../core/accessories';
import { fitFace,hatTop } from '../core/layout';
import { compileFace,animateStyledFace,animatePupils,transformedStrokes,faceStrokeWidth,styledMotion,characterColors } from '../core/face';
import { shapePath,hasBeret,accessorySettings,type OrbConfig } from '../core/catalog';
import { eyeColor,strokePath,type MotionPose,type ExpressionId } from '../engine/core/character';
export interface SvgProps { config:OrbConfig;size:number;expression:ExpressionId;pose:MotionPose;detail:'full'|'eyes' }
export function OrbSvg({config:c,size,expression,pose,detail}:SvgProps) {
  const maskId=`orb-eye-hole-${useId().replace(/[^a-zA-Z0-9_-]/g,'')}`;
  const motion=styledMotion(c.face.style,pose,expression);
  const compiled=compileFace(c.face.style,expression,c.face.spacing,pose.eyeGlyphs);
  const face=transformedStrokes(fitFace(animateStyledFace(compiled.face,c.face.style,expression,pose,detail),c.shape.id),pose,c.face.style,expression);
  const pupils=transformedStrokes(fitFace(animatePupils(compiled.pupils,pose,expression),c.shape.id),pose,c.face.style,expression);
  const highlights=fitFace(animateStyledFace(compiled.highlights,c.face.style,expression,pose,detail),c.shape.id);
  const outline=c.material.id==='outline',ink=outline?c.material.color:eyeColor(c.material.color),actor=c.face.style==='character',cutout=outline&&actor,palette=characterColors(c.material.color);
  const strokes=(layer:typeof face,part:'face'|'pupils'|'highlights')=>layer.map((s,i)=>s.weight>0.001?<path key={i} data-part={part} mask={cutout&&part==='face'&&i<8?`url(#${maskId})`:undefined} d={strokePath(s.points)} fill="none" stroke={outline?ink:part==='highlights'?palette.highlight:part==='pupils'?palette.pupil:actor?(i<8?palette.eye:palette.detail):ink} strokeWidth={faceStrokeWidth(s.weight)}/>:null);
  const top=hatTop(c.shape.id),settings=accessorySettings(c),colors=accessoryColors(c),glasses=roundGlasses(c),bow=bowTie(c),pipe=smallPipe(c),headset=headphones(c),hands=ballHands(c),pointer=teachingPointer(c),book=bookAccessory(c),frameScale=accessorySceneScale(c);
  return <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 100 100" className="orb-svg" aria-hidden="true" data-shape={c.shape.id} data-face-style={c.face.style} data-material-character={c.material.character} data-hat={hasBeret(c)?'beret':'none'} data-glasses={glasses?'round':'none'} data-bow-tie={bow?'classic':'none'} data-pipe={pipe?'classic':'none'} data-headphones={headset?'over-ear':'none'} data-hands={c.accessories?.hands??'none'} data-pointer={pointer?'teaching':'none'} data-book={book?'classic':'none'}>
    {cutout&&<defs><mask id={maskId} maskUnits="userSpaceOnUse" maskContentUnits="userSpaceOnUse" x="0" y="0" width="100" height="100" style={{maskType:'luminance'}}>
      <rect x="0" y="0" width="100" height="100" fill="#ffffff"/>
      <g strokeLinecap="round" strokeLinejoin="round">{pupils.map((s,i)=>s.weight>0.001?<path key={i} data-part="pupil-cutout" d={strokePath(s.points)} fill="none" stroke="#000000" strokeWidth={faceStrokeWidth(s.weight)}/>:null)}</g>
    </mask></defs>}
    <g transform={frameScale<1?`translate(50 50) scale(${frameScale}) translate(-50 -50)`:undefined}>
    <g transform={`translate(${50+motion.x*23} ${50-motion.y*23}) rotate(${motion.roll*180/Math.PI}) scale(${motion.sx} ${motion.sy}) translate(-50 -50)`}>
      <path d={shapePath(c.shape.id)} fill={outline?'none':c.material.color} stroke={outline?c.material.color:'none'} strokeWidth="3"/>
      <g strokeLinecap="round" strokeLinejoin="round" transform={`translate(${Math.sin(motion.yaw)*6} ${Math.sin(motion.pitch)*4})`}>{strokes(face,'face')}{actor&&!outline&&strokes(pupils,'pupils')}{actor&&!outline&&strokes(highlights,'highlights')}{glasses&&<g data-accessory="round-glasses" fill="none" stroke={glasses.color}>{glasses.strokes.map((s,i)=><path key={i} d={strokePath(s.points)+(i<2?' Z':'')} strokeWidth={s.weight}/>)}</g>}</g>
      {bow&&<g data-accessory="bow-tie" fill={bow.color} transform={`translate(${Math.sin(motion.yaw)*6} ${Math.sin(motion.pitch)*4})`}>{bow.pieces.map(p=><path key={p.name} data-bow-part={p.name} d={strokePath(p.points)+' Z'}/>)}</g>}
      {pipe&&<g data-accessory="pipe" transform={`translate(${Math.sin(motion.yaw)*6} ${Math.sin(motion.pitch)*4})`}>
        <path data-pipe-part="stem" d={strokePath(pipe.stem)} fill="none" stroke={pipe.stemColor} strokeWidth={1.7*pipe.scale} strokeLinecap="round"/>
        <g transform={`translate(${pipe.bowl[0]} ${pipe.bowl[1]}) scale(${pipe.scale})`}>
          <path data-pipe-part="bowl" d="M-4 -5 L-3.9 1 C-3.9 4 -2.5 5 0 5 C2.5 5 3.9 4 3.9 1 L4 -5 Z" fill={pipe.color}/>
          <ellipse data-pipe-part="rim" cy="-5" rx="4" ry="1.35" fill={pipe.color}/>
          <ellipse data-pipe-part="cavity" cy="-5" rx="2.9" ry="0.85" fill="#30251f"/>
        </g>
      </g>}
      {headset&&<g data-accessory="headphones" fill={headset.color}>
        <path data-headphones-part="band" d={strokePath(headset.band)} fill="none" stroke={headset.color} strokeWidth={headset.weight} strokeLinecap="round" strokeLinejoin="round"/>
        {headset.cups.map(([x,y],i)=><ellipse key={i} data-headphones-part={i===0?'left':'right'} cx={x} cy={y} rx={headset.width} ry={headset.height}/>) }
      </g>}
      {pointer&&<g data-accessory="teaching-pointer" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path data-pointer-part="shaft" d={pointer.outlinePath} fill={outline?'none':pointer.color} stroke={outline?pointer.color:'none'} strokeWidth={outline?'1.2':'0'}/>
        {pointer.collarPath&&<path data-pointer-part="grip" d={pointer.collarPath} stroke={outline?pointer.color:'#ffffff'} strokeOpacity={outline?1:0.35} strokeWidth={0.8*pointer.scale}/>}
      </g>}
      {book&&<g data-accessory="book" strokeLinecap="round" strokeLinejoin="round">
        <path data-book-part="cover" d={book.coverPath} fill={outline?'none':book.color} stroke={outline?book.color:'none'} strokeWidth={outline?'1.2':'0'}/>
        <path data-book-part="pages" d={book.pagesPath} fill={outline?'none':book.pagesColor} stroke={outline?book.color:'none'} strokeWidth={outline?'1.2':'0'}/>
        <path data-book-part="crease" d={book.creasePath} stroke={outline?book.color:'#2d231e'} strokeOpacity={outline?1:0.35} strokeWidth={0.7*book.scale}/>
        <path data-book-part="ribbon" d={book.ribbonPath} fill={outline?'none':'#d32f2f'} stroke={outline?book.color:'none'} strokeWidth={outline?'1.2':'0'}/>
      </g>}
      {hands&&<g data-accessory="ball-hands" fill={outline?'none':hands.color} stroke={outline?hands.color:'none'} strokeWidth="2.4">{hands.pieces.map(piece=><circle key={piece.side} data-hand-side={piece.side} cx={piece.center[0]} cy={piece.center[1]} r={hands.radius}/>)}</g>}
      {hasBeret(c)&&<g data-accessory="beret" fill={colors.hat} transform={`translate(${50+settings.hatX} ${top+settings.hatY}) scale(${settings.hatSize}) translate(0 3) rotate(-10)`}><ellipse rx="26" ry="6"/><circle cx="-3" cy="-6" r="2"/></g>}
    </g>
    </g>
  </svg>;
}
