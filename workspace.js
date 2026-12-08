// URL navigation and screen-specific controls. No vehicle data is stored here.
let documentKind='',workspaceSearchTimer;
const workspacePages=['garage','activity','maintenance','spending','documents','settings','car'];
const vehicleTabs=['overview','history','maintenance','spending','analytics','documents'];
function workspaceHash(){
 const params=new URLSearchParams();
 if(page==='car'){params.set('car',carId);params.set('tab',tab);}
 if(page==='activity'||page==='car'&&tab==='history')params.set('category',historyCategory);
 if(['activity','spending','documents'].includes(page)&&carFilter)params.set('vehicle',carFilter);
 if((page==='activity'||page==='spending'||page==='car'&&['history','spending'].includes(tab))&&year)params.set('year',year);
 if(page==='car'&&tab==='analytics'){if(typeof writeAnalyticsParams==='function')writeAnalyticsParams(params);else if(analyticsYear)params.set('year',analyticsYear);}
 if(query)params.set('q',query);
 if((page==='documents'||page==='car'&&tab==='documents')&&documentKind)params.set('kind',documentKind);
 return '#'+page+(params.size?'?'+params:'');
}
function readWorkspaceHash(hash){
 const [path,search='']=hash.replace(/^#/,'').split('?'),params=new URLSearchParams(search);
 page=workspacePages.includes(path)?path:'garage';carId=page==='car'?params.get('car'):null;
 if(page==='car'&&(!carById(carId)||carById(carId).deleted)){page='garage';carId=null;}
 tab=vehicleTabs.includes(params.get('tab'))?params.get('tab'):'overview';
 historyCategory=['All',...categories].includes(params.get('category'))?params.get('category'):'All';category='';
 carFilter=activeCars().some(c=>c.id===params.get('vehicle'))?params.get('vehicle'):'';
 year=/^\d{4}$/.test(params.get('year')||'')?params.get('year'):'';analyticsYear=year;if(page==='car'&&tab==='analytics'&&typeof readAnalyticsParams==='function')readAnalyticsParams(params);
 query=params.get('q')||'';documentKind=['files','photos'].includes(params.get('kind'))?params.get('kind'):'';
}
function rememberWorkspace(replace=false){
 if(typeof window==='undefined')return;
 const hash=workspaceHash();if(window.location.hash!==hash)window.history[replace||!window.location.hash?'replaceState':'pushState'](null,'',hash);
}
function clearWorkspaceFilters(){query='';year='';category='';carFilter='';documentKind='';render();}
function documentFilters(id){return `<div class="toolbar document-toolbar">${!id?`<select id="car-filter" aria-label="Filter by car"><option value="">All cars</option>${activeCars().map(c=>`<option value="${esc(c.id)}" ${carFilter===c.id?'selected':''}>${esc(c.name)}</option>`).join('')}</select>`:''}<select id="document-kind" aria-label="Document type"><option value="">All documents</option><option value="files" ${documentKind==='files'?'selected':''}>Documents only</option><option value="photos" ${documentKind==='photos'?'selected':''}>Vehicle photos</option></select><input id="record-search" class="search" type="search" placeholder="Search documents…" aria-label="Search documents" value="${esc(query)}">${query||carFilter||documentKind?'<button data-clear-filters>Clear filters</button>':''}</div>`;}
function specificationGroups(c){
 const groups=[['Technical specifications',['vehicle_type','type_code','variant','engine_cc','emissions','cylinders','valves','hsn','tsn']],['Body & wheels',['seats','doors','length_mm','width_mm','height_mm','gross_mass_kg','registered_tyres']],['Ownership',['previous_keepers','purchase_date','purchase_price','factory','annual_mileage']]];
 return groups.map(([label,keys])=>`<details class="specification-group"><summary>${t(label)}</summary><div class="profile-grid">${keys.map(key=>{const field=vehicleFields.find(f=>f[0]===key),value=c[key];const display=value==null||value===''?t('Unknown'):key==='purchase_price'?eur(value):field[2]==='date'?date(value):field[2]==='number'?num(value):value;return `<div><small>${t(field[1])}</small><span ${field[2]?'':'translate="no"'}>${esc(display)}</span></div>`;}).join('')}</div></details>`).join('');
}
function bindWorkspace(){
 rememberWorkspace();
 const skip=document.querySelector('.skip-link');if(skip)skip.onclick=e=>{e.preventDefault();const main=$('#main-content');main.setAttribute('tabindex','-1');main.focus();main.scrollIntoView();};
 document.querySelectorAll('[data-clear-filters]').forEach(b=>b.onclick=clearWorkspaceFilters);
 const kind=$('#document-kind');if(kind)kind.onchange=()=>{documentKind=kind.value;render();};
 for(const id of ['global-search','record-search']){
  const input=$('#'+id);if(!input)continue;input.onchange=null;
  input.oninput=()=>{clearTimeout(workspaceSearchTimer);const value=input.value,caret=input.selectionStart;workspaceSearchTimer=setTimeout(()=>{
   if(!input.isConnected)return;const enteringSearch=id==='global-search'&&(page!=='activity'||historyCategory!=='All');query=value;
   if(id==='global-search'){page='activity';carId=null;historyCategory='All';category='';year='';carFilter='';documentKind='';}
   rememberWorkspace(!enteringSearch);render();const next=$('#'+id);if(next){next.focus();next.setSelectionRange(caret,caret);}
  },200);};
 }
}
if(typeof window!=='undefined')window.addEventListener('hashchange',()=>{if(!state.cars)return;readWorkspaceHash(window.location.hash);render();window.scrollTo(0,0);});
