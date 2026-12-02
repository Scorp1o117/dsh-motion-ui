import React from 'react';
const h=React.createElement;

// Layered category artwork. The light layer and the ink layer take separate
// theme colors so the rail reads as a quiet two-tone set in both themes.
function artwork(name){
 if(name==='guide')return [
  h('g',{key:'layer',className:'dgui-icon-layer',fill:'none',stroke:'currentColor',strokeWidth:2},h('circle',{cx:12,cy:12,r:8.5})),
  h('g',{key:'ink',className:'dgui-icon-ink',fill:'currentColor'},h('path',{d:'M16 8 13.7 13.7 8 16 10.3 10.3Z'}),h('circle',{cx:12,cy:12,r:1.15,fill:'var(--dgui-paper, #fcfcfd)'}))
 ];
 if(name==='style')return [
  h('g',{key:'layer',className:'dgui-icon-layer',fill:'currentColor'},h('path',{d:'M12 3a9 9 0 1 0 0 18c1.4 0 2.2-.9 2.2-2 0-.8-.4-1.3-.8-1.8-.4-.5-.8-1-.8-1.7 0-1.2 1-2.2 2.2-2.2H17a4 4 0 0 0 4-4c0-3.5-4-6.3-9-6.3Z'})),
  h('g',{key:'ink',className:'dgui-icon-ink',fill:'currentColor'},h('circle',{cx:7.6,cy:10.4,r:1.35}),h('circle',{cx:11.8,cy:7.4,r:1.35}),h('circle',{cx:6.9,cy:14.6,r:1.35}))
 ];
 if(name==='display')return [
  h('g',{key:'layer',className:'dgui-icon-layer',fill:'currentColor'},h('rect',{x:3.5,y:3.5,width:17,height:17,rx:3})),
  h('g',{key:'ink',className:'dgui-icon-ink',fill:'none',stroke:'currentColor',strokeWidth:2,strokeLinecap:'round'},h('path',{d:'M7.5 8.5h9M7.5 12h6.5M7.5 15.5h4'}))
 ];
 if(name==='examples')return [
  h('g',{key:'layer',className:'dgui-icon-layer',fill:'currentColor'},h('rect',{x:3.5,y:3.5,width:7.5,height:7.5,rx:2}),h('rect',{x:13,y:3.5,width:7.5,height:7.5,rx:2}),h('rect',{x:3.5,y:13,width:7.5,height:7.5,rx:2}),h('rect',{x:13,y:13,width:7.5,height:7.5,rx:2})),
  h('g',{key:'ink',className:'dgui-icon-ink',fill:'currentColor'},h('rect',{x:3.5,y:3.5,width:7.5,height:7.5,rx:2}),h('rect',{x:13,y:13,width:7.5,height:7.5,rx:2}))
 ];
 return [
  h('g',{key:'layer',className:'dgui-icon-layer',fill:'none',stroke:'currentColor',strokeWidth:2.4,strokeLinecap:'round'},h('path',{d:'M4 17a8 8 0 1 1 16 0'})),
  h('g',{key:'ink',className:'dgui-icon-ink',fill:'none',stroke:'currentColor',strokeWidth:2.2,strokeLinecap:'round'},h('path',{d:'M12 17l4.3-5.6'}),h('circle',{cx:12,cy:17,r:1.8,fill:'currentColor',stroke:'none'}))
 ];
}

export function CategoryIcon({name,size=32}){
 return h('svg',{viewBox:'2 2 20 20',width:size,height:size,fill:'none','aria-hidden':true,focusable:false},artwork(name));
}
