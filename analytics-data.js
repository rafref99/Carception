// Pure analytics model. Missing measurements remain null; currency is summed in cents.
function buildDetailedAnalytics(car, records, options={}){
 const validDate=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T12:00:00Z'))&&new Date(v+'T12:00:00Z').toISOString().slice(0,10)===v;
 const from=validDate(options.from)?options.from:'',to=validDate(options.to)?options.to:'';
 const group=['month','quarter','year'].includes(options.group)?options.group:'month';
 const spendGroup=['Fuel','Accessories','Repairs','Other'].includes(options.spendGroup)?options.spendGroup:'All';
 const inRange=r=>validDate(r.date)?(!from||r.date>=from)&&(!to||r.date<=to):!from&&!to;
 const finite=Number.isFinite,positive=v=>finite(v)&&v>0;
 const money=rs=>rs.reduce((n,r)=>n+Math.round(r.amount*100),0)/100;
 const groupOf=r=>r.category==='Fuel'?'Fuel':r.category==='Accessory'?'Accessories':['Repair','Service'].includes(r.category)?'Repairs':'Other';
 const emptyGroups=()=>({Fuel:0,Accessories:0,Repairs:0,Other:0});
 const selected=records.filter(inRange),actual=selected.filter(r=>r.status!=='planned');
 const actualFuel=records.filter(r=>r.category==='Fuel'&&r.status!=='planned'&&r.cost_type!=='estimate');
 const allPaid=actual.filter(r=>r.cost_type==='expense'&&finite(r.amount));
 const paid=allPaid.filter(r=>spendGroup==='All'||groupOf(r)===spendGroup);
 const positiveCharges=rs=>money(rs.filter(r=>r.amount>=0));
 const refunds=rs=>-money(rs.filter(r=>r.amount<0));
 const keyFor=date=>!validDate(date)?'Undated':group==='year'?date.slice(0,4):group==='quarter'?date.slice(0,4)+'-Q'+Math.ceil(Number(date.slice(5,7))/3):date.slice(0,7);
 const periodIndex=date=>{const y=Number(date.slice(0,4)),m=Number(date.slice(5,7))-1;return group==='year'?y:group==='quarter'?y*4+Math.floor(m/3):y*12+m;};
 const keyAt=i=>group==='year'?String(i):group==='quarter'?Math.floor(i/4)+'-Q'+(i%4+1):Math.floor(i/12)+'-'+String(i%12+1).padStart(2,'0');
 let periodsLimited=false;
 const periodKeys=rs=>{
  const dates=rs.filter(r=>validDate(r.date)).map(r=>r.date).sort();
  const first=from||dates[0],last=to||dates.at(-1),keys=new Set(rs.map(r=>keyFor(r.date)));
  if(first&&last&&first<=last){const a=periodIndex(first),b=periodIndex(last);if(b-a<240)for(let i=a;i<=b;i++)keys.add(keyAt(i));else periodsLimited=true;}
  return [...keys].sort((a,b)=>a==='Undated'?1:b==='Undated'?-1:a.localeCompare(b));
 };
 const periodPaid=new Map();for(const r of paid){const key=keyFor(r.date);if(!periodPaid.has(key))periodPaid.set(key,[]);periodPaid.get(key).push(r);}
 const groups=emptyGroups();for(const g of Object.keys(groups))groups[g]=money(paid.filter(r=>groupOf(r)===g));
 const spendingPeriods=periodKeys(paid).map(key=>{const rows=periodPaid.get(key)||[],groups=emptyGroups();for(const g of Object.keys(groups))groups[g]=money(rows.filter(r=>groupOf(r)===g));return {key,label:key,net:money(rows),charges:positiveCharges(rows),refunds:refunds(rows),groups};});
 const vendors=new Map();for(const r of paid){const name=typeof r.vendor==='string'&&r.vendor.trim()?r.vendor.trim():'Unknown';if(!vendors.has(name))vendors.set(name,[]);vendors.get(name).push(r);}
 const vendorRows=[...vendors].map(([name,rows])=>({name,net:money(rows),charges:positiveCharges(rows),refunds:refunds(rows),count:rows.length})).sort((a,b)=>b.net-a.net||a.name.localeCompare(b.name));
 const rows=actualFuel.filter(inRange);
 const priceOf=r=>positive(r.liters)&&r.cost_type==='expense'&&finite(r.amount)&&r.amount>=0?r.amount/r.liters:positive(r.unit_price)?r.unit_price:null;
 const fills=rows.filter(r=>positive(r.liters)&&(!finite(r.amount)||r.amount>=0)).map(r=>({...r,pricePerLitre:priceOf(r)}));
 const paidFuel=allPaid.filter(r=>r.category==='Fuel');
 const usablePrice=fills.filter(r=>r.pricePerLitre!==null);
 const volume=fills.reduce((n,r)=>n+r.liters,0);
 const weightedPrice=rs=>{const priced=rs.filter(r=>r.pricePerLitre!==null),litres=priced.reduce((n,r)=>n+r.liters,0);return litres?priced.reduce((n,r)=>n+r.pricePerLitre*r.liters,0)/litres:null;};
 const sample=(r,km,litres,estimated,cost,startDate)=>({date:r.date||'',...(startDate?{startDate}:{}),litres,km,consumption:100*litres/km,estimated,cost});
 const tripEligible=fills.filter(r=>positive(r.distance));
 const tripSamples=tripEligible.filter(r=>options.includeEstimates!==false||r.distance_estimated!==true).map(r=>sample(r,r.distance,r.liters,r.distance_estimated===true,r.cost_type==='expense'&&finite(r.amount)&&r.amount>=0?r.amount:null));
 const ordered=actualFuel.filter(r=>validDate(r.date)).sort((a,b)=>a.date.localeCompare(b.date));
 const fullSamples=[];let anchor=null,litres=0,cost=0,knownCost=true,valid=true,lastOdometer=null,highWater=null,recovering=false,odometerConflict=false;
 for(const r of ordered){
  const refund=finite(r.amount)&&r.amount<0,hasOdometer=finite(r.odometer)&&r.odometer>=0;
  // A decreasing reading cannot establish a fresh baseline below the previous maximum.
  // Once readings recover, start again at a full tank; never bridge the uncertain gap.
  if(!refund&&hasOdometer){
   if(highWater!==null&&r.odometer<highWater){recovering=true;odometerConflict=true;anchor=null;}
   highWater=highWater===null?r.odometer:Math.max(highWater,r.odometer);
  }
  if(recovering){
   if(!refund&&r.fill_level==='Full tank'&&hasOdometer&&r.odometer>=highWater){recovering=false;anchor=r;litres=0;cost=0;knownCost=true;valid=true;lastOdometer=r.odometer;}
   continue;
  }
  if(anchor){
   if(!positive(r.liters)||(finite(r.amount)&&r.amount<0)||!['Full tank','Partial fill'].includes(r.fill_level))valid=false;
   else litres+=r.liters;
   if(finite(r.odometer)){if(lastOdometer!==null&&r.odometer<lastOdometer)valid=false;lastOdometer=r.odometer;}
   if(r.cost_type==='expense'&&finite(r.amount)&&r.amount>=0)cost+=Math.round(r.amount*100);else knownCost=false;
  }
  if(!refund&&r.fill_level==='Full tank'&&hasOdometer){
   if(anchor&&valid&&r.date>anchor.date&&r.odometer>anchor.odometer&&inRange(anchor)&&inRange(r))fullSamples.push(sample(r,r.odometer-anchor.odometer,litres,false,knownCost?cost/100:null,anchor.date));
   anchor=r;litres=0;cost=0;knownCost=true;valid=true;lastOdometer=r.odometer;
  }
 }
 const samples=options.consumptionMode==='full'?fullSamples:tripSamples;
 const matchedKm=samples.reduce((n,r)=>n+r.km,0),matchedLitres=samples.reduce((n,r)=>n+r.litres,0);
 const consumption=matchedKm?100*matchedLitres/matchedKm:null;
 const minMax=(values,min)=>values.length?Math[min?'min':'max'](...values):null;
 const matchedCostPerKm=samples.length&&matchedKm&&samples.every(r=>r.cost!==null)?samples.reduce((n,r)=>n+Math.round(r.cost*100),0)/100/matchedKm:null;
 const fuelPeriods=periodKeys([...fills,...paidFuel,...samples]).map(key=>{
  const periodFills=fills.filter(r=>keyFor(r.date)===key),periodSamples=samples.filter(r=>keyFor(r.date)===key),km=periodSamples.reduce((n,r)=>n+r.km,0);
  return {key,label:key,consumption:km?100*periodSamples.reduce((n,r)=>n+r.litres,0)/km:null,price:weightedPrice(periodFills),volume:periodFills.reduce((n,r)=>n+r.liters,0),cost:money(paidFuel.filter(r=>keyFor(r.date)===key)),estimated:periodSamples.some(r=>r.estimated)};
 });
 return {
  range:{from,to},
  spending:{net:money(paid),charges:positiveCharges(paid),refunds:refunds(paid),count:paid.length,groups,periods:spendingPeriods,vendors:vendorRows,records:paid.map(r=>({...r})),missingAmounts:actual.filter(r=>r.cost_type==='expense'&&!finite(r.amount)&&!['Note','Mileage'].includes(r.category)&&(spendGroup==='All'||groupOf(r)===spendGroup)).length},
  fuel:{odometerConflict,rows:rows.map(r=>({...r})),fills,volume,paidCost:money(paidFuel),fillCount:fills.length,averageFill:fills.length?volume/fills.length:null,price:weightedPrice(fills),minPrice:minMax(usablePrice.map(r=>r.pricePerLitre),true),maxPrice:minMax(usablePrice.map(r=>r.pricePerLitre),false),tripSamples,fullSamples,samples,consumption,matchedKm,matchedLitres,minConsumption:minMax(samples.map(r=>r.consumption),true),maxConsumption:minMax(samples.map(r=>r.consumption),false),estimated:samples.some(r=>r.estimated),matchedCostPerKm,periods:fuelPeriods,missing:{volume:rows.filter(r=>!positive(r.liters)&&!(finite(r.amount)&&r.amount<0)).length,price:fills.filter(r=>r.pricePerLitre===null).length,tripDistance:fills.filter(r=>!positive(r.distance)).length,date:rows.filter(r=>!validDate(r.date)).length}},
  coverage:{undated:selected.filter(r=>!validDate(r.date)).length,planned:selected.filter(r=>r.status==='planned').length,estimatedTripsExcluded:options.includeEstimates===false?tripEligible.filter(r=>r.distance_estimated===true).length:0,periodsLimited}
 };
}
