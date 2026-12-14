import { useState } from 'react';
import { accessoryColors } from '../core/accessories';
import { accessorySettings,ACCESSORY_POSITION_LIMIT,hasBeret,hasRoundGlasses,hasBowTie,hasPipe,hasHeadphones,hasHands,hasTeachingPointer,hasBook,HANDS,BOOK_HANDS,type OrbConfig } from '../core/catalog';

type AccessoryKind='hat'|'glasses'|'bow'|'pipe'|'headphones'|'hands'|'pointer'|'book';
const OPTIONS=[
  {id:'hat',label:'贝雷帽',prefix:'帽子',note:'一顶圆润的小帽子。'},
  {id:'glasses',label:'小圆框眼镜',prefix:'眼镜',note:'轻轻挂在眼睛下方。'},
  {id:'bow',label:'小领结',prefix:'领结',note:'别在表情下方的小蝴蝶结。'},
  {id:'pipe',label:'小烟斗',prefix:'烟斗',note:'弯曲细管与圆润的小斗口。'},
  {id:'headphones',label:'头戴耳机',prefix:'耳机',note:'整副耳机一起缩放，可调整前后和上下位置。'},
  {id:'hands',label:'悬浮小手',prefix:'小手',note:'圆球小手悬浮在角色下方两侧，自动颜色跟随角色。'},
  {id:'pointer',label:'教官魔杖',prefix:'魔杖',note:'哈利波特风格木质魔杖，手柄粗、顶部细，带优雅弯曲弧度过渡。'},
  {id:'book',label:'魔法书',prefix:'书本',note:'厚实精装书本，微翻内页与金色飘带，可调整大小与位置。'},
] as const;
const isWorn=(id:AccessoryKind,c:OrbConfig)=>id==='hat'?hasBeret(c):id==='glasses'?hasRoundGlasses(c):id==='bow'?hasBowTie(c):id==='pipe'?hasPipe(c):id==='headphones'?hasHeadphones(c):id==='hands'?hasHands(c):id==='book'?hasBook(c):hasTeachingPointer(c);
function AccessoryIcon({kind}:{kind:AccessoryKind}) {
  return <svg className="accessory-pick-icon" width="48" height="38" viewBox="0 0 56 42" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {kind==='hat'&&<><path d="M7 26C8 17 25 10 41 14C49 16 51 21 48 25C39 29 19 32 7 26Z" fill="currentColor" fillOpacity=".12"/><path d="M26 13C25 9 29 8 30 12"/></>}
    {kind==='glasses'&&<><circle cx="13" cy="23" r="9"/><circle cx="43" cy="23" r="9"/><path d="M22 22Q28 14 34 22"/></>}
    {kind==='bow'&&<><path d="M27 21C23 19 17 14 14 13C9 11 9 18 9 21.5C9 25 9 32 14 30C17 29 23 24 27 22ZM29 21C33 19 39 14 42 13C47 11 47 18 47 21.5C47 25 47 32 42 30C39 29 33 24 29 22Z" fill="currentColor" fillOpacity=".12"/><path d="M27 20.5H29V22.5H27Z"/></>}
    {kind==='headphones'&&<><path d="M10 25V21C10 2 46 2 46 21V25"/><ellipse cx="10.5" cy="27.5" rx="3.5" ry="7.5" fill="currentColor" fillOpacity=".12"/><ellipse cx="45.5" cy="27.5" rx="3.5" ry="7.5" fill="currentColor" fillOpacity=".12"/></>}
    {kind==='hands'&&<><path d="M18 25C12 6 44 6 38 25" strokeDasharray="2 4"/><circle cx="11" cy="30" r="5" fill="currentColor" fillOpacity=".12"/><circle cx="45" cy="30" r="5" fill="currentColor" fillOpacity=".12"/></>}
    {kind==='pointer'&&<><circle cx="17" cy="31" r="5" fill="currentColor" fillOpacity=".16"/><path d="M17 30 C20 27 24 23 27 19 C31 14 36 9 43 5" strokeWidth="2.8"/><path d="M17 30 C19 28 22 24 24 22" strokeWidth="4.4"/><path d="M23 23 L25 21" strokeWidth="1.6"/><circle cx="43" cy="5" r="1.3" fill="currentColor" stroke="none"/></>}
    {kind==='pipe'&&<><path d="M5 17C15 14 20 31 36 28"/><path d="M35 16L36 28Q43 37 50 28L51 16" fill="currentColor" fillOpacity=".12"/><ellipse cx="43" cy="16" rx="8" ry="3"/></>}
    {kind==='book'&&<><path d="M7 11 C15 11 23 13 28 15 C33 13 41 11 49 11 L49 32 C41 32 33 34 28 36 C23 34 15 32 7 32 Z" fill="currentColor" fillOpacity=".12"/><path d="M28 15 V36"/><path d="M7 11 C15 11 23 13 28 15 C33 13 41 11 49 11"/><path d="M7 32 C15 32 23 34 28 36 C33 34 41 32 49 32"/><path d="M28 15 Q30 24 33 28 L35 25 Q32 21 28 15" strokeWidth="1.6"/></>}
  </svg>;
}
export function AccessoryPanel({config,onChange}:{config:OrbConfig;onChange:(part:Partial<OrbConfig['accessories']>)=>void}) {
  const [focused,setFocused]=useState<AccessoryKind>('hat');
  const worn=OPTIONS.filter(o=>isWorn(o.id,config));
  const active=worn.find(o=>o.id===focused)??worn[0];
  const settings=accessorySettings(config);
  const wear=(id:AccessoryKind,on:boolean)=>{
    if(id==='hat')onChange({hat:on?'beret':'none'});
    else if(id==='glasses')onChange({glasses:on?'round':'none'});
    else if(id==='bow')onChange({bowTie:on?'classic':'none'});
    else if(id==='pipe')onChange({pipe:on?'classic':'none'});
    else if(id==='headphones')onChange({headphones:on?'over-ear':'none'});
    else if(id==='hands')onChange(on?{hands:'both'}:{hands:'none',pointer:'none'});
    else if(id==='book')onChange({book:on?'classic':'none'});
    else onChange({pointer:on?'teaching':'none',...(on&&!hasHands(config)?{hands:'both'}:{})});
    if(on)setFocused(id);
  };
  const edit=(id:AccessoryKind)=>{if(!isWorn(id,config))wear(id,true);setFocused(id);};
  const update=(field:'Color'|'Size'|'X'|'Y',value:string|number)=>{if(!active)return;if(active.id==='pointer'){if(field==='Color')onChange({pointerColor:value as string});else if(field==='Size')onChange({pointerSize:value as number});return;}onChange({[`${active.id}${field}`]:value});};
  const color=active?settings[`${active.id}Color`]:'#17191e';
  const size=active?settings[`${active.id}Size`]:1;
  const x=active&&active.id!=='pointer'?settings[`${active.id}X`]:0,y=active&&active.id!=='pointer'?settings[`${active.id}Y`]:0;
  const isHeadphones=active?.id==='headphones',isHands=active?.id==='hands',isPointer=active?.id==='pointer',isBook=active?.id==='book',z=isHeadphones?settings.headphonesZ:isHands?settings.handsZ:isBook?settings.bookZ:0,handsZ=settings.handsZ;
  const flatHeadphones=isHeadphones&&(config.material.id==='solid'||config.material.id==='outline');
  const flatHands=isHands&&(config.material.id==='solid'||config.material.id==='outline');
  const flatBook=isBook&&(config.material.id==='solid'||config.material.id==='outline');
  const colors=accessoryColors(config),resolvedColor=active?colors[active.id]:'#17191e';
  return <div className="accessory-workspace">
    <div className="accessory-picker-heading"><h3>选配件</h3><span>{worn.length===0?'自由搭配':`已佩戴 ${worn.length} 件`}</span></div>
    <p className="accessory-picker-help">可多选，点击卡片调整，勾选框控制佩戴。</p>
    <div className="accessory-picker" role="group" aria-label="配件多选">
      {OPTIONS.map(option=>{const enabled=isWorn(option.id,config),editing=active?.id===option.id;
        return <div key={option.id} className={`accessory-pick ${enabled?'worn':''} ${editing?'editing':''}`}>
          <button className="accessory-pick-edit" aria-label={option.label} aria-pressed={editing} onClick={()=>edit(option.id)}>
            <AccessoryIcon kind={option.id}/><b>{option.label}</b><small>{editing?'正在调整':enabled?'已佩戴':'未佩戴'}</small>
          </button>
          <label className="accessory-pick-toggle"><input className="accessory-pick-check" type="checkbox" aria-label={`佩戴${option.label}`} checked={enabled} onChange={e=>wear(option.id,e.target.checked)}/></label>
        </div>;
      })}
    </div>
    {active?<section className="accessory-parameters" aria-label={`${active.prefix}参数`}>
      <div className="accessory-parameter-heading"><div><span>参数调整</span><h3>{active.label}</h3></div><button className="accessory-remove" aria-label={`取下${active.label}`} onClick={()=>wear(active.id,false)}>取下</button></div>
      <p className="accessory-parameter-note">{active.note}</p>
      <div className="accessory-parameter-fields">
        {active.id==='hands'&&<div className="hands-side-controls"><span>显示小手</span><div className="hands-side-options" role="group" aria-label="小手显示方向">{HANDS.filter(option=>option.id!=='none').map(option=><button key={option.id} aria-pressed={config.accessories.hands===option.id} onClick={()=>onChange({hands:option.id})}>{option.label}</button>)}</div></div>}
        {active.id==='book'&&<div className="hands-side-controls"><span>持书小手</span><div className="hands-side-options" role="group" aria-label="持书小手方向">{BOOK_HANDS.map(option=><button key={option.id} aria-pressed={settings.bookHand===option.id} onClick={()=>onChange({bookHand:option.id})}>{option.label}</button>)}</div></div>}
        <label className="custom-color"><span>{active.id==='pipe'?'斗身颜色':active.id==='book'?'封面颜色':`${active.prefix}颜色`}</span><input type="color" aria-label={`${active.prefix}颜色`} value={resolvedColor} onChange={e=>update('Color',e.target.value)}/><code>{resolvedColor.toUpperCase()}</code>{!isPointer&&<button className="auto-accessory-color" aria-label={`${active.prefix}自动配色`} aria-pressed={color==='auto'} onClick={()=>update('Color','auto')}>自动</button>}</label>
        {active.id==='pipe'&&<label className="custom-color"><span>细管颜色</span><input type="color" aria-label="烟斗细管颜色" value={colors.pipeStem} onChange={e=>onChange({pipeStemColor:e.target.value})}/><code>{colors.pipeStem.toUpperCase()}</code><button className="auto-accessory-color" aria-label="烟斗细管自动配色" aria-pressed={settings.pipeStemColor==='auto'} onClick={()=>onChange({pipeStemColor:'auto'})}>自动</button></label>}
        {active.id==='book'&&<label className="custom-color"><span>纸张颜色</span><input type="color" aria-label="书本纸张颜色" value={colors.bookPages} onChange={e=>onChange({bookPagesColor:e.target.value})}/><code>{colors.bookPages.toUpperCase()}</code><button className="auto-accessory-color" aria-label="书本纸张自动配色" aria-pressed={settings.bookPagesColor==='auto'} onClick={()=>onChange({bookPagesColor:'auto'})}>自动</button></label>}
        <label className="range-label"><span>{isPointer?'长度':'大小'}</span><input type="range" aria-label={`${active.prefix}${isPointer?'长度':'大小'}`} min="0.65" max="1.3" step="0.01" value={size} onChange={e=>update('Size',Number(e.target.value))}/><span>{Math.round(size*100)}%</span></label>
        {isPointer&&<label className="range-label"><span>角度</span><input type="range" aria-label="教官魔杖角度" min="-60" max="60" step="1" value={settings.pointerAngle} onChange={e=>onChange({pointerAngle:Number(e.target.value)})}/><span>{settings.pointerAngle===0?'默认':`${settings.pointerAngle>0?'+':''}${settings.pointerAngle}°`}</span></label>}
        {!isPointer&&<div className="accessory-position">
          {(isHeadphones||isBook)?<label className="range-label"><span>前后位置</span><input type="range" aria-label={`${active.prefix}前后位置`} min={-ACCESSORY_POSITION_LIMIT} max={ACCESSORY_POSITION_LIMIT} step="0.2" value={z} disabled={isHeadphones?flatHeadphones:flatBook} onChange={e=>onChange(isHeadphones?{headphonesZ:Number(e.target.value)}:{bookZ:Number(e.target.value)})}/><span>{z===0?'默认':`${z<0?'后':'前'} ${Math.abs(z)}`}</span></label>:<label className="range-label"><span>左右位置</span><input type="range" aria-label={`${active.prefix}左右位置`} min={-ACCESSORY_POSITION_LIMIT} max={ACCESSORY_POSITION_LIMIT} step="0.2" value={x} onChange={e=>update('X',Number(e.target.value))}/><span>{x===0?(active.id==='pipe'?'默认':'居中'):`${x<0?'左':'右'} ${Math.abs(x)}`}</span></label>}
          {isBook&&<label className="range-label"><span>左右位置</span><input type="range" aria-label="书本左右位置" min={-ACCESSORY_POSITION_LIMIT} max={ACCESSORY_POSITION_LIMIT} step="0.2" value={x} onChange={e=>update('X',Number(e.target.value))}/><span>{x===0?'居中':`${x<0?'左':'右'} ${Math.abs(x)}`}</span></label>}
          <label className="range-label"><span>上下位置</span><input type="range" aria-label={`${active.prefix}上下位置`} min={-ACCESSORY_POSITION_LIMIT} max={ACCESSORY_POSITION_LIMIT} step="0.2" value={y} onChange={e=>update('Y',Number(e.target.value))}/><span>{y===0?'默认':`${y<0?'上':'下'} ${Math.abs(y)}`}</span></label>
          {isHands&&<label className="range-label"><span>前后位置</span><input type="range" aria-label="小手前后位置" min={-ACCESSORY_POSITION_LIMIT} max={ACCESSORY_POSITION_LIMIT} step="0.2" value={handsZ} disabled={flatHands} onChange={e=>onChange({handsZ:Number(e.target.value)})}/><span>{handsZ===0?'默认':`${handsZ<0?'后':'前'} ${Math.abs(handsZ)}`}</span></label>}
          <button className="auto-accessory-color" aria-label={`${active.prefix}位置归位`} onClick={()=>onChange(isHeadphones?{headphonesX:0,headphonesY:0,headphonesZ:0}:isHands?{handsX:0,handsY:0,handsZ:0}:isBook?{bookX:0,bookY:0,bookZ:0}:{[`${active.id}X`]:0,[`${active.id}Y`]:0})}>位置归位</button>
          {(flatHeadphones||flatHands||flatBook)&&<p className="accessory-parameter-note">前后位置在三维材质中生效。</p>}
        </div>}
      </div>
    </section>:<div className="accessory-parameter-empty"><span>还没有佩戴配件</span><p>点击上方卡片，开始搭配。</p></div>}
  </div>;
}
