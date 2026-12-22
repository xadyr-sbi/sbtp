import { memo } from "react";
import { H, W, type Paper } from "./compose";

export const Sheet = memo(function Sheet({page, image, label}:{page:Paper; image:string; label:string}){
  return <svg role="img" aria-label={label} viewBox={"0 0 "+W+" "+H} width="100%" style={{display:"block",height:"auto",background:"#fff"}}>
    {page.map((o,k)=>{
      switch(o.type){
        case "rect":return <rect key={k} x={o.x} y={o.y} width={o.w} height={o.h} fill={o.color}/>;
        case "circle":return <circle key={k} cx={o.x} cy={o.y} r={o.r} fill={o.color}/>;
        case "poly":return <polygon key={k} points={o.points.map(pair=>pair.join(",")).join(" ")} fill={o.color}/>;
        case "photo":return <image key={k} href={image} x={o.x} y={o.y} width={o.w} height={o.h}
          preserveAspectRatio="xMidYMid slice" style={{clipPath:o.round?"circle(50%) fill-box":undefined}}/>;
        case "text":return <text key={k} x={o.x} y={o.y} fill={o.color}
          style={{fontFamily:o.font<2?"Arial, Helvetica, sans-serif":"'Times New Roman', Times, serif",fontSize:o.size+"px",
            fontWeight:o.font===1||o.font===4?700:400,fontStyle:o.font===3?"italic":"normal",
            fontKerning:"none",letterSpacing:o.track+"px",textTransform:"none"}}>{o.s}</text>;
      }
    })}
  </svg>;
});

