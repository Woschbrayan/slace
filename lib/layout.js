// Layout and contrast checks that run INSIDE the page (videos and carousels use the same ones).
// SL.fix(scene): text or icon that cannot be read on what is behind it gets a readable colour.
// SL.issues(scene, opt): list of layout problems, written for the AI that redesigns the scene.
export const LAYOUT_JS = String.raw`
window.SL=(()=>{
const parse=(c)=>{c=String(c||'').trim();if(c[0]==='#'){c=c.slice(1);if(c.length===3)c=[...c].map((x)=>x+x).join('');return[0,2,4].map((i)=>parseInt(c.slice(i,i+2),16)).concat(1)}
  const n=(c.match(/-?[\d.]+(?:e-?\d+)?/g)||[]).map(Number);if(n.length<3)return[0,0,0,0];
  if(/^color\(srgb/.test(c))return[n[0]*255,n[1]*255,n[2]*255,n[3]??1];return[n[0],n[1],n[2],n[3]??1]};
const L=([r,g,b])=>{const f=(v)=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)};return .2126*f(r)+.7152*f(g)+.0722*f(b)};
const cr=(a,b)=>{const x=L(a),y=L(b);return(Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
const V=(n)=>parse(getComputedStyle(document.documentElement).getPropertyValue(n)||'#fff');
const hasText=(el)=>[...el.childNodes].some((n)=>n.nodeType===3&&n.textContent.trim());
// part of a box still hidden by an animated clip-path (reveals and wipes): inset(top right bottom left)
const clipOf=(p,q)=>{const m=/^inset\(([^)]*)\)/.exec(getComputedStyle(p).clipPath||'');if(!m)return null;const v=m[1].split(' round ')[0].trim().split(/\s+/),g=[v[0],v[1]??v[0],v[2]??v[0],v[3]??v[1]??v[0]].map((x,i)=>x.endsWith('%')?parseFloat(x)/100*(i%2?q.width:q.height):parseFloat(x)||0);return{left:q.left+g[3],top:q.top+g[0],right:q.right-g[1],bottom:q.bottom-g[2]}};
const shown=(el,sc,r)=>{const S=sc.getBoundingClientRect();if(r.right<=S.left+4||r.left>=S.right-4||r.bottom<=S.top+4||r.top>=S.bottom-4)return false;let p=el;while(p&&p!==sc){const c=clipOf(p,p.getBoundingClientRect());if(c){const w=Math.min(r.right,c.right)-Math.max(r.left,c.left),h=Math.min(r.bottom,c.bottom)-Math.max(r.top,c.top);if(w<=0||h<=0||w*h<.5*r.width*r.height)return false}p=p.parentElement}return true};
// in a video a panel may cover the whole text on purpose (it opens over the cards): that text is gone, not overlapped
const alpha=(p,sc)=>{let a=1;while(p&&p!==sc&&!(p.classList&&p.classList.contains('scene'))){a*=+getComputedStyle(p).opacity;p=p.parentElement}return a};
const over=(el,sc,r)=>{let n=0;if(alpha(el,sc)<.6)return 0;for(const[x,y]of[[.04,.5],[.27,.5],[.5,.5],[.73,.5],[.96,.5]]){const t=document.elementFromPoint(r.left+r.width*x,r.top+r.height*y);if(!t||!sc.contains(t)||t===el||el.contains(t)||t.contains(el))continue;
  let p=t;while(p&&p!==sc&&!p.contains(el)){const c=getComputedStyle(p);if(alpha(p,sc)<.6)break;if(parse(c.backgroundColor)[3]>.9||/gradient/.test(c.backgroundImage)&&!/rgba|transparent/.test(c.backgroundImage)){n++;break}p=p.parentElement}}return n};
const buried=(el,sc,r)=>over(el,sc,r)===5;
const vis=(el,sc)=>{const r=el.getBoundingClientRect();if(r.width<=2||r.height<=2)return false;let p=el;while(p&&p!==sc){const c=getComputedStyle(p);if(c.visibility==='hidden'||c.display==='none'||+c.opacity<.15)return false;p=p.parentElement}return true};
const rectOf=(el)=>{const g=document.createRange();const t=[...el.childNodes].filter((n)=>n.nodeType===3&&n.textContent.trim());if(!t.length)return el.getBoundingClientRect();g.setStartBefore(t[0]);g.setEndAfter(t[t.length-1]);const r=g.getBoundingClientRect(),k=Math.min(r.height/2-1,parseFloat(getComputedStyle(el).fontSize)*.17);return k>0?new DOMRect(r.left,r.top+k,r.width,r.height-2*k):r};
// colours behind an element (at 3 points of its text); photo = there is a picture behind it
// real pixels of a picture inside a rectangle of the screen (24 points), with the dark layer that may be over it
const cache=new WeakMap();
const pixels=(img,r,veil)=>{try{let g=cache.get(img);const b=img.getBoundingClientRect();if(!g){const c=document.createElement('canvas');c.width=108;c.height=Math.max(8,Math.round(108*b.height/b.width));const x=c.getContext('2d',{willReadFrequently:true}),k=Math.max(c.width/img.naturalWidth,c.height/img.naturalHeight),w=img.naturalWidth*k,h=img.naturalHeight*k;x.drawImage(img,(c.width-w)/2,(c.height-h)/2,w,h);g={x,w:c.width,h:c.height};cache.set(img,g)}
  const out=[];for(let i=0;i<6;i++)for(let j=0;j<4;j++){const px=r.left+r.width*(i+.5)/6,py=r.top+r.height*(j+.5)/4;if(px<b.left||px>b.right||py<b.top||py>b.bottom)continue;const d=g.x.getImageData(Math.min(g.w-1,Math.floor((px-b.left)/b.width*g.w)),Math.min(g.h-1,Math.floor((py-b.top)/b.height*g.h)),1,1).data;const a=veil(px,py),f=+(img.dataset.dim||1);out.push([d[0]*f*(1-a[3])+a[0]*a[3],d[1]*f*(1-a[3])+a[1]*a[3],d[2]*f*(1-a[3])+a[2]*a[3]])}return out}catch(e){return[]}};
// a translucent layer (colour or gradient, whatever the designer wrote) at one point of the screen
const layers=(im)=>{const o=[];let d=0,a=0;for(let i=0;i<=im.length;i++){const ch=im[i];if(ch==='(')d++;else if(ch===')')d--;if((ch===','&&!d)||i===im.length){o.push(im.slice(a,i).trim());a=i+1}}return o};
const layerAt=(n,x,y)=>{const g=getComputedStyle(n),b=n.getBoundingClientRect(),o=alpha(n,null),c=parse(g.backgroundColor);let q=[c[0],c[1],c[2],c[3]];
  for(const l of layers(g.backgroundImage||'').reverse()){if(!/gradient/.test(l))continue;const st=[...l.matchAll(/((?:rgba?|color)\([^)]*\))\s*(-?[\d.]+%)?/g)].map((m)=>({c:parse(m[1]),p:m[2]===undefined?null:parseFloat(m[2])/100}));if(!st.length)continue;
    if(st[0].p===null)st[0].p=0;if(st[st.length-1].p===null)st[st.length-1].p=1;for(let i=1;i<st.length-1;i++)if(st[i].p===null){let k=i;while(st[k].p===null)k++;const a=st[i-1].p,z=st[k].p;for(let w=i;w<k;w++)st[w].p=a+(z-a)*(w-i+1)/(k-i+1)}
    let p;if(/^radial|^-webkit-radial/.test(l))p=Math.hypot(x-(b.left+b.width/2),y-(b.top+b.height/2))/Math.hypot(b.width/2,b.height/2);
    else{const m=/gradient\(\s*(-?[\d.]+)deg/.exec(l),t=/gradient\(\s*to ([a-z ]+)/.exec(l),K={top:0,right:90,bottom:180,left:270,'right top':45,'top right':45,'right bottom':135,'bottom right':135,'left bottom':225,'bottom left':225,'left top':315,'top left':315};const a=(m?+m[1]:t?K[t[1].trim()]??180:180)*Math.PI/180,dx=Math.sin(a),dy=-Math.cos(a),len=Math.abs(b.width*dx)+Math.abs(b.height*dy);p=.5+((x-(b.left+b.width/2))*dx+(y-(b.top+b.height/2))*dy)/len}
    let e=st[0].c;if(p>=st[st.length-1].p)e=st[st.length-1].c;else for(let i=1;i<st.length;i++)if(p>=st[i-1].p&&p<st[i].p){const f=(p-st[i-1].p)/(st[i].p-st[i-1].p),A=st[i-1].c,B=st[i].c,al=A[3]+(B[3]-A[3])*f;e=[0,1,2].map((k)=>al?(A[k]*A[3]*(1-f)+B[k]*B[3]*f)/al:0).concat(al);break}
    q=mixOver(e,q)}
  return[q[0],q[1],q[2],q[3]*o]};
// top colour painted over a lower one
const mixOver=(t,u)=>{const a=t[3]+u[3]*(1-t[3]);return a?[0,1,2].map((k)=>(t[k]*t[3]+u[k]*u[3]*(1-t[3]))/a).concat(a):[0,0,0,0]};
const veilOf=(ns)=>(x,y)=>ns.reduce((q,n)=>mixOver(q,layerAt(n,x,y)),[0,0,0,0]);
const mean=(cs)=>[0,1,2].map((k)=>cs.reduce((a,c)=>a+c[k],0)/cs.length);
const behind=(el,sc)=>{const r=rectOf(el),out=[];let photo=false;
  for(const fx of[.08,.5,.92]){const x=r.left+r.width*fx,y=r.top+r.height/2;const st=document.elementsFromPoint(x,y);let i=st.indexOf(el);
    if(i<0){let p=el;while(p&&p!==sc&&i<0){i=st.indexOf(p);p=p.parentElement}}
    if(i<0){continue}
    let done=false;const over=[];
    for(;i<st.length&&!done;i++){const n=st[i];if(n.ownerSVGElement||n.tagName==='svg'||n!==el&&el.contains(n))continue;if(n.tagName==='IMG'){const px=pixels(n,r,veilOf(over));if(px.length)return{colors:px,photo:true,img:n};photo=true;done=true;break}
      const c=getComputedStyle(n),im=c.backgroundImage||'none';
      if(/url\(/.test(im)&&!n.matches('html,body,.scene,[data-tex]')){photo=true;done=true;break}
      const gr=/gradient/.test(im)&&!n.hasAttribute('data-tex'),stops=gr?(im.match(/(?:rgba?|color)\([^)]*\)/g)||[]).map(parse):[],veil=veilOf(over),lay=(q)=>{const m=mixOver(veil(x,y),[q[0],q[1],q[2],1]);return[m[0],m[1],m[2],1]};
      if(gr&&stops.length&&stops.every((q)=>q[3]>.9)){out.push(...(over.length?stops.map(lay):stops));done=true;break}
      const b=parse(c.backgroundColor);if(b[3]>.9){out.push(lay(gr?layerAt(n,x,y):b));done=true}else if(gr||b[3]>.03)over.push(n)}
    if(!done){const m=mixOver(veilOf(over)(x,y),[...V('--bg').slice(0,3),1]);out.push([m[0],m[1],m[2],1])}}
  return{colors:out.length?out:[V('--bg')],photo:photo&&!out.length||photo}};
const worst=(col,cs)=>Math.min(...cs.map((b)=>cr(col,b)));
const need=(el,mark)=>{const s=parseFloat(getComputedStyle(el).fontSize);return mark?2.4:s>=56?2.8:s>=28&&lumOf(parse(getComputedStyle(el).color))>.8?2.8:3.8}; // white letters on a strong colour of the brand stay white, like the title next to them
const targets=(sc)=>[...sc.querySelectorAll('*')].filter((el)=>!el.closest('svg')&&(el.classList.contains('ix')||hasText(el))&&!el.classList.contains('bx'));
// an icon alone in a tile or circle fills about half of it (never a tiny mark in a big shape)
const size=(sc)=>{for(const ic of sc.querySelectorAll('.ix,.bx')){const p=ic.parentElement;if(!p||p===sc||hasText(p)||[...p.children].filter((x)=>x!==ic).length)continue;const a=ic.getBoundingClientRect(),b=p.getBoundingClientRect(),c=getComputedStyle(p);
  const box=parse(c.backgroundColor)[3]>.1||/gradient/.test(c.backgroundImage)||parseFloat(c.borderTopWidth)>0;if(!box||!a.width||Math.max(b.width,b.height)>1.6*Math.min(b.width,b.height)||b.width<50)continue;
  const m=Math.min(p.offsetWidth,p.offsetHeight);if(ic.offsetWidth<m*.36)ic.style.fontSize=Math.round(m*.5)+'px'}};
// account without a logo: the circle that would hold it leaves too
// texts over a picture share one tone, like in a magazine: dark letters only if all of them read well there; otherwise white, and the picture gets darker just enough
const onPhoto=(list,sc)=>{const by=new Map();for(const x of list){if(!x.b.colors.length||!x.b.img)continue;if(!by.has(x.b.img))by.set(x.b.img,[]);by.get(x.b.img).push(x.el)}
  for(const[img,els]of by){const bad=(el,c)=>{const px=behind(el,sc).colors;return!px.length||cr(c,mean(px))<(parseFloat(getComputedStyle(el).fontSize)>=56?3.2:4.5)||px.filter((p)=>cr(c,p)<2.6).length>px.length*.12};
    const col=(el)=>parse(getComputedStyle(el).color).slice(0,3),light=(c)=>lumOf(c)>.45;
    if(els.every((el)=>!bad(el,col(el)))&&new Set(els.map((el)=>light(col(el)))).size===1)continue;
    for(const el of els)if(!light(col(el))){el.style.color='#fff';el.style.webkitTextFillColor='currentColor';el.style.textDecorationColor='currentColor'}
    let f=1;while(f>.36&&els.some((el)=>bad(el,col(el)))){f-=.06;img.dataset.dim=f.toFixed(2)}
    if(f<1)img.style.filter='brightness('+f.toFixed(2)+')';
    for(const el of els)if(bad(el,col(el))){el.style.textShadow='0 2px 10px rgba(0,0,0,.55),0 0 34px rgba(0,0,0,.5)';for(const k of el.querySelectorAll('*'))if(parse(getComputedStyle(k).backgroundColor)[3]>.5)k.style.textShadow='none'}}};
const lumOf=(c)=>(cr(c,[0,0,0])-1)*.05;
const nologo=(sc)=>{if(V0('--logo'))return;for(const l of sc.querySelectorAll('.k-logo,.k-slogo')){let p=l.parentElement;l.remove();while(p&&p!==sc&&!p.children.length&&!p.textContent.trim()){const q=p.parentElement;p.remove();p=q}}};
const V0=(n)=>getComputedStyle(document.documentElement).getPropertyValue(n).trim();
// the box of an icon follows the drawing inside it (an svg sized by hand used to spill over the text below)
const hug=(sc)=>{for(const ic of sc.querySelectorAll('.ix,.bx')){const g=ic.querySelector('svg');if(!g)continue;const c=getComputedStyle(g),w=parseFloat(c.width),h=parseFloat(c.height);
  if(w>ic.offsetWidth+2||h>ic.offsetHeight+2){g.style.width=w+'px';g.style.height=h+'px';ic.style.width=w+'px';ic.style.height=h+'px';ic.style.flexShrink='0'}}};
// a picture that fills the canvas goes to the corners (no rounded edges showing the background)
const bleed=(sc)=>{const S=sc.getBoundingClientRect();for(const m of sc.querySelectorAll('img')){const b=m.getBoundingClientRect();if(b.width<S.width*.97||b.height<S.height*.97)continue;let p=m;while(p&&p!==sc){p.style.borderRadius='0';p=p.parentElement}}};
// titles in capitals: the accent of a line never touches the line above (each font needs its own space)
const cx=document.createElement('canvas').getContext('2d');
const caps=(sc)=>{for(const el of sc.querySelectorAll('*')){if(el.closest('svg')||!hasText(el))continue;const c=getComputedStyle(el),fs=parseFloat(c.fontSize),lh=parseFloat(c.lineHeight);if(fs<48||!lh)continue;
  let t=el.textContent;if(c.textTransform==='uppercase')t=t.toUpperCase();if(t!==t.toUpperCase()||!/[A-Z]/.test(t)||el.offsetHeight<lh*1.6)continue;
  cx.font=c.fontWeight+' '+fs+'px '+c.fontFamily;const m=cx.measureText(t),need=m.actualBoundingBoxAscent+m.actualBoundingBoxDescent+fs*(el.querySelector('.k-tape')?.16:.03);if(need>lh+1)el.style.lineHeight=(need/fs).toFixed(3)}};
// the band behind a highlighted word follows its letters (the line box of tall fonts is much bigger and used to cover the line above)
const tape=(sc)=>{for(const el of sc.querySelectorAll('.k-title .k-tape,h1 .k-tape,h2 .k-tape')){const c=getComputedStyle(el);if(c.display!=='inline'||el.getClientRects().length!==1||!hasText(el)||el.children.length)continue;
  const fs=parseFloat(c.fontSize),pad=fs*.07;let t=el.textContent;if(c.textTransform==='uppercase')t=t.toUpperCase();cx.font=c.fontWeight+' '+fs+'px '+c.fontFamily;const m=cx.measureText('H'+t),A=m.fontBoundingBoxAscent,D=m.fontBoundingBoxDescent,a=m.actualBoundingBoxAscent+pad,d=m.actualBoundingBoxDescent+pad;
  let L=2*a-A+D,top=0,bot=a+d-L;if(bot<0){L=2*d+A-D;bot=0;top=a+d-L}
  Object.assign(el.style,{display:'inline-block',lineHeight:L+'px',paddingTop:Math.max(0,top)+'px',paddingBottom:Math.max(0,bot)+'px',marginTop:-fs*.3+'px',marginBottom:-fs*.3+'px'})}};
const fix=(sc)=>{nologo(sc);size(sc);hug(sc);tape(sc);caps(sc);bleed(sc);const pic=[];for(const el of targets(sc)){if(!vis(el,sc))continue;const mark=el.classList.contains('ix'),b=behind(el,sc);if(b.photo){pic.push({el,b});continue}const col=parse(getComputedStyle(el).color);
  if(worst(col,b.colors)>=need(el,mark))continue;const c=[[255,255,255],V('--ink').slice(0,3),[17,17,17]].sort((x,y)=>worst(y,b.colors)-worst(x,b.colors))[0];
  el.style.color='rgb('+c.map(Math.round).join(',')+')';el.style.webkitTextFillColor='currentColor'}
  onPhoto(pic,sc)};
// where the letters really end (the box of a font goes well below its numbers and capitals)
const inkEnd=(el)=>{const g=document.createRange(),n=[...el.childNodes].filter((x)=>x.nodeType===3&&x.textContent.trim());if(!n.length)return el.getBoundingClientRect().bottom;g.selectNodeContents(n[n.length-1]);const b=g.getBoundingClientRect(),c=getComputedStyle(el);
  let t=n[n.length-1].textContent;if(c.textTransform==='uppercase')t=t.toUpperCase();cx.font=c.fontWeight+' '+c.fontSize+' '+c.fontFamily;const m=cx.measureText(t);return b.bottom-Math.max(0,m.fontBoundingBoxDescent-m.actualBoundingBoxDescent)};
const label=(el)=>(el.textContent||'').trim().replace(/\s+/g,' ').slice(0,40);
const area=(r)=>Math.max(0,r.width)*Math.max(0,r.height);
const inter=(a,b)=>area({width:Math.min(a.right,b.right)-Math.max(a.left,b.left),height:Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)});
const issues=(sc,o)=>{const res=[],ok=(el)=>vis(el,sc)&&shown(el,sc,rectOf(el));
  const all=[...sc.querySelectorAll('*')].filter((el)=>!el.closest('svg'));
  const texts=all.filter((el)=>hasText(el)&&ok(el)&&!(o.motion&&buried(el,sc,rectOf(el)))),R=texts.map(rectOf);
  const marks=[...sc.querySelectorAll('.ix,.bx,.k-ic,.k-logo,.k-avatar,img:not([data-ph])')].filter(ok);
  const BOX='.k-card,.k-item,.k-notif,.k-pill,.k-btn,.k-msg,.k-tag,.k-browser,.k-phone';
  const[l,t,r,b]=o.safe;
  texts.forEach((el,i)=>{const q=R[i];
    if(q.left<l||q.right>r||q.top<t||q.bottom>b)res.push('text "'+label(el)+'" goes outside the safe area');
    if(el.scrollWidth>el.clientWidth+3&&getComputedStyle(el).overflow!=='visible')res.push('text "'+label(el)+'" is cut (does not fit its box)');
    const fs=parseFloat(getComputedStyle(el).fontSize);if(fs<o.minFont)res.push('text "'+label(el)+'" is too small ('+Math.round(fs)+'px): use at least '+o.minFont+'px');
    for(let j=i+1;j<texts.length;j++){if(el.contains(texts[j])||texts[j].contains(el))continue;if(inter(q,R[j])>.12*Math.min(area(q),area(R[j])))res.push('text "'+label(el)+'" overlaps text "'+label(texts[j])+'"')}
    for(const m of marks){if(m.contains(el)||el.contains(m))continue;const mr=m.getBoundingClientRect();if(inter(q,mr)>.18*Math.min(area(q),area(mr)))res.push('an icon/badge covers the text "'+label(el)+'"')}
    let p=el.parentElement;while(p&&p!==sc&&getComputedStyle(p).overflow==='visible')p=p.parentElement;
    if(p&&p!==sc){const c=p.getBoundingClientRect();if(q.right>c.right+4||q.left<c.left-4||q.bottom>c.bottom+4||q.top<c.top-4)res.push('text "'+label(el)+'" is cut by its container (make it smaller or shorter)')}
    const bh=behind(el,sc);if(!bh.photo&&worst(parse(getComputedStyle(el).color),bh.colors)<2.2)res.push('text "'+label(el)+'" cannot be read on its background')});
  // the content of a box stays inside the box
  for(const box of sc.querySelectorAll(BOX)){if(!ok(box))continue;const c=box.getBoundingClientRect(),out=(q)=>q.left<c.left-6||q.right>c.right+6||q.top<c.top-6||q.bottom>c.bottom+6;
    const k=texts.findIndex((el,i)=>box.contains(el)&&out(R[i]));
    if(k>=0)res.push('text "'+label(texts[k])+'" is outside its '+box.className.split(' ')[0]+': the box is smaller than its content');
    else if(marks.some((m)=>m!==box&&box.contains(m)&&out(m.getBoundingClientRect())))res.push('an icon is outside its '+box.className.split(' ')[0]+': the box is smaller than its content')}
  // separate boxes do not sit on top of each other
  const boxes=[...sc.querySelectorAll(BOX+',.k-title,.k-sub')].filter(ok);
  for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++){if(boxes[i].contains(boxes[j])||boxes[j].contains(boxes[i]))continue;const x=boxes[i].getBoundingClientRect(),y=boxes[j].getBoundingClientRect();
    if(inter(x,y)>.06*Math.min(area(x),area(y)))res.push('"'+label(boxes[i])+'" is on top of "'+label(boxes[j])+'"')}
  // cards side by side: icons and first texts on the same line, and no tall empty cards
  const rows=new Set([...sc.querySelectorAll('.k-card,.k-item')].map((x)=>x.parentElement));
  for(const g of rows){const k0=[...g.children].filter((x)=>x.matches('.k-card,.k-item')&&ok(x)),t0=k0.length?k0[0].getBoundingClientRect().top:0,k=k0.filter((x)=>Math.abs(x.getBoundingClientRect().top-t0)<=12);if(k.length<2)continue;
    const ic=k.map((x)=>x.querySelector('.k-ic,.ix,.bx')).filter(Boolean).map((x)=>x.getBoundingClientRect().top);if(ic.length===k.length&&Math.max(...ic)-Math.min(...ic)>8)res.push('the icons of the cards side by side are not on the same line: align the content of every card to the top')}
  const S0=sc.getBoundingClientRect();
  for(const x of all){if(!ok(x)||x.querySelector('img')||!(x.textContent||'').trim())continue;const c=x.getBoundingClientRect();if(o.motion&&over(x,sc,c)>=3)continue;if(c.height<340||c.width<180||c.width>S0.width*.97||hasText(x))continue;const cs=getComputedStyle(x);if(!(parse(cs.backgroundColor)[3]>.5||/gradient/.test(cs.backgroundImage)||parseFloat(cs.borderTopWidth)>0&&parseFloat(cs.borderLeftWidth)>0))continue;const inn=[...R.filter((q,i)=>x.contains(texts[i])),...marks.filter((m)=>x.contains(m)).map((m)=>m.getBoundingClientRect()),...[...x.querySelectorAll('.k-track,svg')].map((m)=>m.getBoundingClientRect()),...[...x.querySelectorAll('*')].filter((m)=>{if(m.closest('svg')||!ok(m))return false;const q=m.getBoundingClientRect(),z=getComputedStyle(m);return q.height>=6&&q.height<c.height*.8&&(parse(z.backgroundColor)[3]>.05||/gradient|url/.test(z.backgroundImage)||parseFloat(z.borderTopWidth)>0)}).map((m)=>m.getBoundingClientRect())];if(!inn.length)continue;const h=Math.max(...inn.map((q)=>q.bottom))-Math.min(...inn.map((q)=>q.top));if(h<c.height*.5)res.push('a card is mostly empty ('+Math.round(100*h/c.height)+'% used): let its height follow the content, or make the content bigger')}
  // a box glued to another one of a different width (a badge touching a card) needs air; an even list may touch
  const filled=all.filter((x)=>{if(!ok(x)||x.closest('.k-browser,.k-phone'))return false;const c=x.getBoundingClientRect(),s=getComputedStyle(x);return c.height>=44&&c.width>=90&&c.width<S0.width*.97&&(parse(s.backgroundColor)[3]>.5||/gradient/.test(s.backgroundImage))});
  for(let i=0;i<filled.length;i++)for(let j=0;j<filled.length;j++){const A=filled[i],B=filled[j];if(i===j||A.contains(B)||B.contains(A)||!(A.textContent||'').trim()||!(B.textContent||'').trim())continue;const x=A.getBoundingClientRect(),y=B.getBoundingClientRect(),gap=y.top-x.bottom,ov=Math.min(x.right,y.right)-Math.max(x.left,y.left);
    if(ov>40&&gap>-14&&gap<10&&(Math.abs(x.left-y.left)>8||Math.abs(x.right-y.right)>8))res.push('"'+label(A)+'" is glued to "'+label(B)+'": leave at least 24px between them')}
  // a text needs air before the box below it
  texts.forEach((el,i)=>{const q=R[i];if(parseFloat(getComputedStyle(el).fontSize)<24||alpha(el,sc)<.6)return;for(const B of filled){if(B.contains(el)||el.contains(B)||el.closest('.k-title')&&el.closest('.k-title')===B.closest('.k-title')||alpha(B,sc)<.6||!(B.textContent||'').trim()||filled.some((F)=>F!==B&&F.contains(el)&&!F.contains(B)))continue;const y=B.getBoundingClientRect(),gap=y.top-inkEnd(el),ov=Math.min(q.right,y.right)-Math.max(q.left,y.left);
    if(ov>40&&gap>-.6*q.height&&gap<10){res.push('text "'+label(el)+'" touches the box "'+label(B)+'" below it: leave at least 28px between them');break}}});
  // the signature stays free: no shape under or over it, no shape cut by the bottom edge
  const sg=sc.querySelector('.k-sign span');if(sg){const z=sg.getBoundingClientRect();for(const m of all){if(!ok(m)||m.closest('.k-sign'))continue;const c=m.getBoundingClientRect(),g=getComputedStyle(m);if(c.width>S0.width*.9&&c.height>S0.height*.5||m.matches('.k-photo,.k-scrim')||c.width>S0.width*.97)continue;if((parse(g.backgroundColor)[3]>.25||/gradient/.test(g.backgroundImage))&&inter(z,c)>.05*area(z)&&!(c.left<=z.left-8&&c.right>=z.right+8&&c.top<=z.top-4&&c.bottom>=z.bottom+4)){res.push('a shape covers part of the signature: end the visual above it');break}}}
  // sisters in a column share the same width and the same left edge
  for(const g of sc.querySelectorAll('.k-stage,.k-list,.k-chat')){if(g.classList.contains('k-chat'))continue;const k=[...g.children].filter((x)=>x.matches('.k-card,.k-item,.k-notif')&&ok(x)).map((x)=>x.getBoundingClientRect());
    if(k.length>1&&k.some((x)=>Math.abs(x.left-k[0].left)>8||Math.abs(x.right-k[0].right)>8))res.push('the cards of the list are not aligned: same left edge and same width for all')}
  for(const box of sc.querySelectorAll('.k-card,.k-item,.k-ic,.k-avatar,.k-pill,.k-btn,.k-notif,.k-page,.k-screen,.k-msg')){if(!ok(box))continue;if(!(box.textContent||'').trim()&&!box.querySelector('svg,img'))res.push('an empty '+box.className.split(' ')[0]+' (every box needs real text, an icon or a logo)')}
  const n=all.filter(ok).length;if(n>90)res.push('too many elements on screen ('+n+'): simplify');
  texts.forEach((el,i)=>{const n=over(el,sc,R[i]);if(n>0&&n<5&&!res.some((x)=>x.includes('"'+label(el)+'"')))res.push('a box covers the text "'+label(el)+'"')});
  if(texts.reduce((n,el)=>n+((el.textContent||'').trim().length<=10?.6:1),0)>(o.maxTexts||16))res.push('too much text on screen ('+texts.length+' text blocks): keep the title and at most 4 short items');
  if(!texts.length)res.push('there is no visible text');
  return[...new Set(res)].slice(0,8)};
// the colour for a text that sits over the scene but is not part of it (the @ of the video); '' = the one it has is fine
const tone=(el)=>{const b=behind(el,document.body);if(b.photo&&!b.colors.length)return'';const col=parse(getComputedStyle(el).color);if(worst(col,b.colors)>=3)return'';const c=[[255,255,255],[17,17,17]].sort((x,y)=>worst(y,b.colors)-worst(x,b.colors))[0];return'rgb('+c.join(',')+')'};
// same for the captions of the video, that pass over every scene: '' = the colours of the brand are fine there
const capTone=(el,second)=>{const b=behind(el,document.body);if(!b.colors.length)return'';const col=parse(getComputedStyle(el).color);if(worst(col,b.colors)>=3.5&&worst(parse(second),b.colors)>=2.6)return'';const m=b.photo?[mean(b.colors)]:b.colors;return[[255,255,255],[17,17,17]].sort((x,y)=>worst(y,m)-worst(x,m))[0].join(',')};
return{fix,issues,tone,capTone}})();`;

// ---------- fonts: the ones in assets/fonts work offline; the others come from Google Fonts when the page is drawn
// [weights available, capital letters only, size factor, letter spacing (em), font of the texts]
const LOCAL = {
  Inter: { file: 'Inter.ttf', w: [400, 500, 600, 700, 800], size: 1.04, ls: '-.035em' },
  Poppins: { file: 'Poppins-ExtraBold.ttf', w: [800], size: 0.96, ls: '-.02em' },
  Anton: { file: 'Anton-Regular.ttf', w: [400], upper: true, size: 1.12, ls: '0' },
  'Bebas Neue': { file: 'BebasNeue-Regular.ttf', w: [400], upper: true, size: 1.28, ls: '.01em' },
  'Archivo Black': { file: 'ArchivoBlack-Regular.ttf', w: [400], size: 0.9, ls: '-.02em' },
};
const WEB = {
  Montserrat: { w: [500, 600, 700, 800], size: 0.94, ls: '-.02em' }, 'Plus Jakarta Sans': { w: [500, 600, 700, 800], size: 0.96, ls: '-.03em' }, 'DM Sans': { w: [500, 600, 700, 800], size: 1, ls: '-.03em' },
  Outfit: { w: [500, 600, 700, 800], size: 1.02, ls: '-.02em' }, Sora: { w: [500, 600, 700, 800], size: 0.9, ls: '-.03em' }, 'Space Grotesk': { w: [500, 600, 700], size: 0.98, ls: '-.03em' }, Syne: { w: [600, 700, 800], size: 0.94, ls: '-.02em' },
  Raleway: { w: [500, 600, 700, 800], size: 0.98, ls: '-.01em' }, 'Josefin Sans': { w: [400, 600, 700], size: 1.04, ls: '-.01em' }, 'League Spartan': { w: [500, 600, 700, 800], size: 1.08, ls: '-.03em' },
  Nunito: { w: [600, 700, 800], size: 1, ls: '-.01em' }, Quicksand: { w: [500, 600, 700], size: 1, ls: '-.01em' }, Fredoka: { w: [500, 600, 700], size: 1.02, ls: '0' }, 'Baloo 2': { w: [500, 600, 700, 800], size: 1.02, ls: '-.01em' },
  Oswald: { w: [500, 600, 700], size: 1.08, ls: '-.005em' }, 'Barlow Condensed': { w: [500, 600, 700, 800], size: 1.2, ls: '-.005em' },
  'Playfair Display': { w: [500, 600, 700, 800], size: 0.96, ls: '-.015em', serif: true }, 'DM Serif Display': { w: [400], size: 1.02, ls: '-.01em', serif: true }, 'Cormorant Garamond': { w: [500, 600, 700], size: 1.16, ls: '-.015em', serif: true },
  Lora: { w: [500, 600, 700], size: 0.94, ls: '-.015em', serif: true }, 'Abril Fatface': { w: [400], size: 1, ls: '0', serif: true }, Fraunces: { w: [500, 600, 700, 800], size: 0.96, ls: '-.02em', serif: true },
};
const BODY = new Set(['Inter', 'Poppins', 'Montserrat', 'Plus Jakarta Sans', 'DM Sans', 'Outfit', 'Raleway', 'Nunito', 'Quicksand', 'Josefin Sans', 'Lora']);
export const FONT_LIST = [...Object.keys(LOCAL), ...Object.keys(WEB)];
export const FONT_GUIDE = `neutral/grotesque: Inter, DM Sans, Plus Jakarta Sans · geometric: Poppins, Montserrat, Outfit, Sora, League Spartan · tech: Space Grotesk, Syne · rounded, friendly, kids, pets, food: Nunito, Quicksand, Fredoka, Baloo 2 · elegant thin sans: Raleway, Josefin Sans · condensed, sport, impact: Anton, Bebas Neue, Oswald, Barlow Condensed · heavy: Archivo Black · serif, elegant, beauty, law, weddings, health: Playfair Display, DM Serif Display, Cormorant Garamond, Lora, Fraunces, Abril Fatface`;
export function fontOf(style = {}, b64) {
  const name = LOCAL[style.font] || WEB[style.font] ? style.font : 'Inter', f = LOCAL[name] || WEB[name];
  const want = Number(style.weight) || 700, weight = f.w.reduce((a, b) => (Math.abs(b - want) < Math.abs(a - want) ? b : a));
  const bodyName = BODY.has(style.body) ? style.body : BODY.has(name) ? name : name === 'Fredoka' || name === 'Baloo 2' ? 'Nunito' : 'Inter';
  const web = [[name, f.w], [bodyName, WEB[bodyName]?.w]].filter(([n], i, a) => WEB[n] && a.findIndex((x) => x[0] === n) === i);
  const links = web.map(([n, w]) => `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=${n.replace(/ /g, '+')}:wght@${w.join(';')}&display=block">`).join('');
  const face = LOCAL[name] ? `@font-face{font-family:T;font-weight:100 900;src:url(data:font/ttf;base64,${b64(f.file)})}` : '';
  const inter = bodyName === 'Inter' ? `@font-face{font-family:I;font-weight:100 900;src:url(data:font/ttf;base64,${b64('Inter.ttf')})}` : '';
  const title = LOCAL[name] ? 'T,U,sans-serif' : `'${name}',U,${f.serif ? 'serif' : 'sans-serif'}`;
  const body = bodyName === 'Inter' ? 'I,U,sans-serif' : bodyName === 'Poppins' ? 'U,sans-serif' : `'${bodyName}',U,sans-serif`;
  // hidden scenes do not load fonts by themselves: ask for them before the first frame
  const load = `window.fontsOk=Promise.race([Promise.all(${JSON.stringify([[weight, title], [500, body], [600, body], [700, body]])}.map(([w,f])=>document.fonts.load(w+' 40px '+f,'Aáçãõé1').catch(()=>{}))).then(()=>document.fonts.ready).then(()=>true),new Promise((r)=>setTimeout(()=>r(false),12000))]);`;
  return { name, weight, upper: !!f.upper || style.upper === true, size: f.size, ls: f.ls, links, css: face + inter, title, body, load };
}

// ---------- the look of the brand: what changes from one account to another besides colours and fonts
export const LOOK = { align: ['left', 'center'], corners: ['square', 'soft', 'round'], surface: ['shadow', 'flat', 'outline'], backdrop: ['clean', 'glow', 'paper', 'grid', 'dots', 'gradient'] };
export function cleanStyle(st = {}, font) {
  const one = (k, d) => (LOOK[k].includes(st?.[k]) ? st[k] : d);
  const f = FONT_LIST.includes(st?.font) ? st.font : FONT_LIST.includes(font) ? font : 'Inter';
  return { font: f, body: BODY.has(st?.body) ? st.body : null, weight: String([400, 500, 600, 700, 800].includes(Number(st?.weight)) ? Number(st.weight) : 700), highlight: ['tape', 'underline', 'none'].includes(st?.highlight) ? st.highlight : 'color',
    align: one('align', null), period: st?.period === true, upper: st?.upper === true, corners: one('corners', 'soft'), surface: one('surface', 'shadow'), backdrop: one('backdrop', 'clean') };
}
export const STYLE_GUIDE = `"style":{"font":"the closest to the titles you SEE in the posts of the brand, one of: ${FONT_GUIDE}",
   "body":"font of the small texts: Inter|Poppins|Montserrat|Plus Jakarta Sans|DM Sans|Outfit|Raleway|Nunito|Quicksand|Josefin Sans|Lora",
   "weight":"400|500|600|700|800 as in the titles of the brand",
   "upper":true only if the titles of the brand are in capital letters,
   "highlight":"color|tape|underline|none (how the brand highlights a word: tape = solid band behind it)",
   "period":true only if the titles of the brand end with a full stop,
   "align":"left|center (alignment of the titles in the posts of the brand; every title of this piece follows it)",
   "corners":"square|soft|round (corners of cards, buttons and photos in the brand)",
   "surface":"shadow|flat|outline (cards with soft shadow, flat colour blocks, or thin outlines)",
   "backdrop":"clean|glow|paper|grid|dots|gradient (background of the posts of the brand)"}`;
const TEX = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='300' height='300'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.75' numOctaves='3'/%3E%3CfeColorMatrix values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 .035 0'/%3E%3C/filter%3E%3Crect width='300' height='300' filter='url(%23n)'/%3E%3C/svg%3E\")";
export const BACKDROP = { paper: `background-image:${TEX}`, grid: 'background-image:linear-gradient(var(--line) 2px,transparent 2px),linear-gradient(90deg,var(--line) 2px,transparent 2px);background-size:90px 90px;background-position:center', dots: 'background-image:radial-gradient(circle,var(--line) 4px,transparent 5px);background-size:54px 54px;background-position:center', gradient: 'background-image:linear-gradient(160deg,color-mix(in srgb,var(--accent) 14%,transparent),transparent 45%,color-mix(in srgb,var(--accent2) 16%,transparent))', clean: '', glow: '' };
export function lookCss(style, logo, colors = {}) {
  const R = { square: [6, 6, 4], soft: [32, 999, 26], round: [56, 999, 48] }[style.corners] || [32, 999, 26];
  const s = style.surface;
  return `.k-card,.k-item,.k-notif,.k-browser{border-radius:${R[0]}px}.k-pill,.k-btn{border-radius:${R[1]}px}.k-tag,.k-ic{border-radius:${R[2]}px}.k-ic.sm{border-radius:${Math.round(R[2] * 0.7)}px}.k-ic.round{border-radius:50%}
.k-photo{border-radius:${R[0]}px}.k-photo.full{border-radius:0}${style.corners === 'square' ? '.k-tape,.k-msg,.k-track,.k-fill{border-radius:4px}' : ''}
${s === 'shadow' ? '' : `.k-card,.k-item,.k-notif,.k-pill,.k-browser,.k-btn{box-shadow:none}${s === 'outline' ? '.k-card,.k-item,.k-notif,.k-browser,.k-pill:not(.acc){border:3px solid color-mix(in srgb,var(--ink) 82%,transparent)}' : '.k-card,.k-item,.k-notif,.k-browser{border:2px solid var(--line)}'}`}
${style.align === 'center' ? '.k-col{align-items:center;text-align:center}.k-kicker{justify-content:center}' : style.align === 'left' ? '.k-col,.k-col.center{align-items:flex-start;text-align:left}' : ''}
${logo ? '' : '.k-logo{display:none}'}
${style.highlight === 'underline' || (style.highlight === 'color' && colors.accentInk && colors.accentInk === colors.ink) ? '.k-hl{color:inherit;text-decoration:underline;text-decoration-color:var(--accent);text-decoration-thickness:.09em;text-underline-offset:.12em}' : ''}`;
}
