// Appearance is local to this browser; vehicle colours remain part of the vehicle record.
let themePreference='system';
try{const saved=localStorage.getItem('carception-theme');if(['light','dark','system'].includes(saved))themePreference=saved;}catch{}
const systemTheme=window.matchMedia('(prefers-color-scheme: dark)');
const bodyColours={black:'#303238',white:'#ecece5',grey:'#777d83',silver:'#aeb7c1',blue:'#2965b1',red:'#b93642',green:'#377c58',brown:'#805c43',beige:'#c9b18b',yellow:'#dfba32',orange:'#cf7028',purple:'#8052a0',gold:'#b29345'};
function colourAccent(colour,dark){
 const key=String(colour||'').trim().toLowerCase();
 const base=bodyColours[key]||'#37795f';
 const rgb=base.slice(1).match(/../g).map(x=>parseInt(x,16));
 const luminance=c=>c.map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;}).reduce((n,v,i)=>n+v*[.2126,.7152,.0722][i],0);
 const blend=(base,weight)=>rgb.map((v,i)=>Math.round(base[i]+(v-base[i])*weight));
 const hex=c=>'#'+c.map(v=>v.toString(16).padStart(2,'0')).join('');
 const white=[255,255,255],black=[0,0,0];
 const surface=dark?blend([25,25,25],.15):blend(white,.015),bg=luminance(surface);
 const tones={
  surface:hex(surface),
  'surface-soft':hex(dark?blend([36,36,36],.18):blend(white,.10)),
  canvas:hex(dark?blend([14,14,14],.10):blend(white,.055)),
  ink:hex(dark?blend([245,245,245],.08):blend(black,.28)),
  muted:hex(dark?blend([197,197,197],.25):blend([85,85,85],.12)),
  line:hex(dark?blend([66,66,66],.24):blend(white,.25)),
  sidebar:hex(dark?blend([16,16,16],.14):blend(black,.32)),
  'sidebar-ink':hex(blend(white,.06)),
  'sidebar-muted':hex(blend([216,216,216],.22)),
  'sidebar-line':hex(blend([125,125,125],.30)),
  'on-accent':dark?'#111111':'#ffffff'
 };
 let result=rgb;
 for(let step=0;step<=100;step++){
  result=rgb.map(v=>Math.round(v+((dark?255:0)-v)*step/100));
  const light=luminance(result);if((Math.max(light,bg)+.05)/(Math.min(light,bg)+.05)>=4.8)break;
 }
 return {tones,body:base,accent:'#'+result.map(v=>v.toString(16).padStart(2,'0')).join('')};
}
function applyTheme(){
 const dark=themePreference==='dark'||themePreference==='system'&&systemTheme.matches;
 const car=typeof page!=='undefined'&&page==='car'?carById(carId):null;
 const palette=colourAccent(car?.color,dark),root=document.documentElement;
 root.dataset.theme=dark?'dark':'light';root.style.setProperty('--green',palette.accent);root.style.setProperty('--body-color',palette.body);
 for(const [key,value] of Object.entries(palette.tones))root.style.setProperty('--'+key,value);
 const arrow=colour=>`url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='12' height='8'><path d='m1 1 5 5 5-5' fill='none' stroke='${colour}' stroke-width='1.5'/></svg>`)}")`;
 root.style.setProperty('--select-arrow',arrow(palette.tones.muted));root.style.setProperty('--sidebar-arrow',arrow(palette.tones['sidebar-muted']));
 const meta=document.querySelector('meta[name="theme-color"]');if(meta)meta.content=palette.tones.canvas;
}
function themeControl(){return `<label class="theme-control"><span>${t('Appearance')}</span><select id="theme-switch" aria-label="${t('Appearance')}">${[['system','System'],['light','Light'],['dark','Dark']].map(([value,label])=>`<option value="${value}" ${themePreference===value?'selected':''}>${t(label)}</option>`).join('')}</select></label>`;}
function bindTheme(){const control=document.querySelector('#theme-switch');if(control)control.onchange=()=>{themePreference=control.value;try{localStorage.setItem('carception-theme',themePreference);}catch{}applyTheme();};}
systemTheme.addEventListener('change',()=>{if(themePreference==='system')applyTheme();});
applyTheme();
