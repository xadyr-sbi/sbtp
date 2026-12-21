"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

export default function Pintasan({children}:{children:ReactNode}) {
  const rail = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x:number; start:number; moved:boolean } | null>(null);
  const [pos,setPos] = useState(0);
  function sync(){
    const el = rail.current;
    if(el) setPos(Math.max(0,Math.min(100,Math.round(100*el.scrollLeft/Math.max(1,el.scrollWidth-el.clientWidth)))));
  }
  useEffect(()=>{
    const watcher=new ResizeObserver(sync);
    if(rail.current) watcher.observe(rail.current);
    return ()=>watcher.disconnect();
  },[]);
  function step(dir:number) {
    const el=rail.current;
    if(!el) return;
    const gap=parseFloat(getComputedStyle(el).columnGap)||0;
    el.scrollBy({left:dir*((el.firstElementChild?.getBoundingClientRect().width||150)+gap),
      behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
  }
  return <section aria-label="Akses cepat" className="quick">
    <div className="quick-head">
      <h2>Akses cepat</h2><small>Geser untuk melihat</small>
      <button type="button" aria-label="Pintasan sebelumnya" disabled={pos===0} onClick={()=>step(-1)}>←</button>
      <button type="button" aria-label="Pintasan berikutnya" disabled={pos===100} onClick={()=>step(1)}>→</button>
    </div>
    <div className="rail" ref={rail} onScroll={sync} onDragStart={e=>e.preventDefault()}
      onPointerDown={e=>{
        drag.current=e.pointerType==="mouse" && e.button===0 ? {x:e.clientX,start:e.currentTarget.scrollLeft,moved:false}:null;
      }}
      onPointerMove={e=>{
        const d=drag.current;
        if(!d || !(e.buttons&1)) return;
        const dx=e.clientX-d.x;
        if(!d.moved && Math.abs(dx)<6) return;
        if(!d.moved) e.currentTarget.setPointerCapture(e.pointerId);
        d.moved=true;
        e.currentTarget.scrollLeft=d.start-dx;
      }}
      onPointerCancel={()=>{drag.current=null}}
      onClickCapture={e=>{
        if(drag.current?.moved && e.detail!==0){e.preventDefault();e.stopPropagation()}
        drag.current=null;
      }}>{children}</div>
    <input aria-label="Geser pintasan" type="range" min="0" max="100" value={pos}
      onChange={e=>{const el=rail.current;if(el)el.scrollLeft=(el.scrollWidth-el.clientWidth)*Number(e.target.value)/100}}
      style={{backgroundImage:"linear-gradient(to right,#f31325 "+pos+"%,#4a4a50 "+pos+"%)"}}/>
  </section>;
}
