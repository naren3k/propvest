"use strict";
const {defaults,model,sum,pow}=PropertyModel;
const $=id=>document.getElementById(id);
const fmt=n=>Number.isFinite(n)?Math.round(n).toLocaleString("en-DK")+" kr.":"N/A";
const num=n=>Math.round(n).toLocaleString("en-DK");
const signed=n=>(n>0?"+":n<0?"−":"")+fmt(Math.abs(n));
const pct=n=>Number.isFinite(n)?n.toFixed(2)+"%":"N/A";
const cls=n=>n>=0?"gain":"loss";
const compact=n=>{let a=Math.abs(n),sign=n<0?"−":"";return a>=1e6?sign+(a/1e6).toFixed(a>=1e7?1:2).replace(/\.?0+$/,"")+"M":a>=1000?sign+(a/1000).toFixed(a>=1e5?0:1).replace(/\.0$/,"")+"k":sign+Math.round(a);};
const e=s=>String(s).replace(/[&<>"']/g,v=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[v]));
const C={teal:"#087c72",navy:"#365c84",amber:"#c3893e",red:"#c45b56",light:"#81ada6",gray:"#81939f",purple:"#887ab6",dark:"#24424b"};
let state={...defaults},activeYear=null,current;
try{const saved=JSON.parse(localStorage.getItem("property-lab-v1")||"{}");for(const [k,v] of Object.entries(defaults))if(typeof saved[k]===typeof v&&(typeof v!=="number"||Number.isFinite(saved[k])))state[k]=saved[k];}catch{}
const groups=[
["Property & holding period",true,[
["price","Purchase price","kr.",1000,100000000,10000],["down","Cash down payment","kr.",0,100000000,10000],["years","Holding period","years",1/12,40,1/12,"Enter fractional years for shorter periods (rounded to months)."],["startYear","Purchase year","",1900,2100,1],["startMonth","Purchase month","select",["January","February","March","April","May","June","July","August","September","October","November","December"].map((x,i)=>[i+1,x])],["saleMode","Exit value based on","select",[["price","Target selling price"],["growth","Annual appreciation"]]],["salePrice","Target selling price","kr.",0,100000000,10000],["growth","Annual property appreciation","%",-90,100,0.1]]],
["Mortgage & bank loan",true,[
["mtgLtv","Maximum mortgage LTV","%",0,100,1,"80% typical for owner-occupied homes."],["mtgRate","Mortgage interest rate","%",0,25,.01],["mtgTerm","Mortgage repayment term","years",1,40,1],["kurs","Mortgage issue price (kurs)","%",1,120,.01,"Net loan proceeds = face amount × kurs."],["bidrag","Annual bidrag","%",0,10,.01],["redeem","Mortgage redemption price","%",0,200,.1,"100 = redeem at face value."],["bankRate","Supplementary bank interest","%",0,30,.1],["bankTerm","Bank repayment term","years",1,40,1],["mtgFee","Mortgage establishment fee","kr.",0,1000000,1000],["bankFee","Bank loan setup fee","kr.",0,1000000,1000]]],
["Purchase costs",false,[
["buyAgent","Buyer’s realtor / adviser","kr.",0,1000000,500],["lawyer","Lawyer & legal adviser","kr.",0,1000000,500],["buyDocs","Additional document fee","kr.",0,1000000,500],["buyOther","Other purchase fees","kr.",0,1000000,500],["deedFixed","Deed fixed registration","kr.",0,100000,25],["deedPct","Deed registration rate","%",0,10,.01],["lienFixed","Mortgage registration fixed fee","kr.",0,100000,25],["lienPct","Mortgage registration rate","%",0,10,.01],["reuse","Reusable registered mortgage security","kr.",0,100000000,10000]]],
["Monthly ownership",false,[
["owner","Owner expenses (ejerudgift)","kr./mo",0,100000,100],["maintenance","Maintenance provision","kr./mo",0,100000,100],["otherMonthly","Other monthly costs","kr./mo",0,100000,100],["ownerGrowth","Annual ownership cost increase","%",-20,50,.1],["taxRelief","Effective financing tax relief","%",0,100,1,"Simplified deduction on interest and bidrag."]]],
["Selling fees & tax",false,[
["sellAgent","Realtor fixed fee","kr.",0,1000000,1000],["sellAgentPct","Realtor percentage fee","%",0,20,.1,"Added to fixed fee; set either to zero if not applicable."],["marketing","Marketing & photography","kr.",0,1000000,500],["sellDocs","Reports & selling documents","kr.",0,1000000,500],["closure","Mortgage / bank closure fee","kr.",0,1000000,500],["sellOther","Other selling costs","kr.",0,1000000,500],["saleTax","Effective capital gain tax rate","%",0,100,.1,"0% assumes qualifying owner-occupied sale."],["taxBasisExtra","Additional deductible tax basis","kr.",0,10000000,1000,"Only relevant if sale tax is nonzero."]]],
["Rent & stock investment",false,[
["rent","Current monthly rent","kr./mo",0,100000,100],["rentGrowth","Annual rent increase","%",-20,50,.1],["stockCapital","Starting stock capital (0 = matched)","kr.",0,100000000,10000,"0 invests the same upfront cash as buying, including purchase fees. A custom amount changes the comparison."],["stockGrowth","Stock price growth before tax","%",-90,100,.1,"Annual nominal growth across all three accounts; no dividends."],["stockFee","Annual investment fees","%",0,10,.1],["askHusband","Husband’s ASK","select",[["yes","Use ASK"],["no","Do not use"]]],["askWife","Wife’s ASK","select",[["yes","Use ASK"],["no","Do not use"]]],["askTopup","Top up ASK with monthly savings","select",[["yes","Use available annual headroom"],["no","All additional savings to ordinary"]]],["askCapOverride","ASK ceiling per person (0 = auto)","kr.",0,10000000,1000,"Auto: 174,200 in 2026; 179,300 from 2027."],["askTax","ASK annual tax rate","%",0,100,.1],["stockLowTax","Ordinary share lower tax rate","%",0,95,.1],["stockHighTax","Ordinary share higher tax rate","%",0,95,.1],["shareBandOverride","Household low-rate band (0 = auto)","kr.",0,10000000,1000,"Auto: 158,800 in 2026; 179,200 from 2027."],["otherShareIncome","Other annual household share income","kr.",0,10000000,1000,"Reduces the ordinary account's available lower-rate band."]]]
];
function renderInputs(){
 $("inputs").innerHTML=groups.map(([name,open,fields])=>`<details class="group" ${open?"open":""}><summary>${name}</summary><div class="fields">${fields.map(f=>{
 let [key,label,unit,min,max,step,hint]=f;
 const control=unit==="select"?`<select id="f-${key}" data-key="${key}">${min.map(([v,t])=>`<option value="${v}" ${String(state[key])===String(v)?"selected":""}>${t}</option>`).join("")}</select>`:`<input id="f-${key}" data-key="${key}" type="number" inputmode="decimal" min="${min}" max="${max}" step="any" value="${state[key]}"><span>${unit}</span>`;
 return `<div class="field" id="wrap-${key}"><label for="f-${key}">${label}</label><div class="inputwrap">${control}</div>${hint?`<small>${hint}</small>`:""}</div>`;
 }).join("")}</div></details>`).join("");
 for(const el of $("inputs").querySelectorAll("[data-key]")){
  el.addEventListener("input",()=>{
   const k=el.dataset.key;let val=typeof defaults[k]==="number"?Number(el.value):el.value;
   if(!el.value||!Number.isFinite(typeof val==="number"?val:0))return;
   if(el.type==="number"){if(val<Number(el.min)||val>Number(el.max)){el.setAttribute("aria-invalid","true");return;}el.removeAttribute("aria-invalid");}
   state[k]=val;update();
  });
  el.addEventListener("blur",()=>{const k=el.dataset.key;if(el.type==="number"){el.value=state[k];el.removeAttribute("aria-invalid");}});
 }
}
function toggleInputs(){$("wrap-salePrice").hidden=state.saleMode!=="price";$("wrap-growth").hidden=state.saleMode!=="growth";}
function detail(n,v,options={}){return `<div class="detailrow ${options.total?"total":""}"><span>${e(n)}</span><strong class="${options.color||""}">${options.signed?signed(v):fmt(v)}</strong></div>`;}
function metric(label,v,sub,primary=false,color=false){return `<div class="metric ${primary?"primary":""}"><div class="label">${label}</div><strong class="${color?cls(v):""}">${color?signed(v):fmt(v)}</strong><small>${sub}</small></div>`;}
function seriesLine(target,rows,series,{height=294,zero=true,area=false}={}){
 const width=850,H=height,L=67,R=18,T=15,B=32,IW=width-L-R,IH=H-T-B;
 const values=rows.flatMap(r=>series.map(s=>r[s.key]));let low=Math.min(...values,zero?0:Infinity),high=Math.max(...values,zero?0:-Infinity);
 if(high===low){high+=1;low-=1;}
 const range=high-low;low=low<0?low-range*.06:0;high+=range*.08;
 const x=i=>L+IW*(i/(rows.length-1||1)),y=v=>T+IH*(high-v)/(high-low);
 const tick=Array.from({length:5},(_,i)=>low+(high-low)*i/4);
 const grid=tick.map(v=>`<line x1="${L}" y1="${y(v)}" x2="${width-R}" y2="${y(v)}" stroke="#e1e9e9"/><text x="${L-10}" y="${y(v)+4}" text-anchor="end">${compact(v)}</text>`).join("");
 let ix=[0,...Array.from({length:5},(_,i)=>Math.round((rows.length-1)*(i+1)/5))];ix=[...new Set(ix)];
 const ticks=ix.map(i=>`<text x="${x(i)}" y="${H-7}" text-anchor="${i===0?"start":i===rows.length-1?"end":"middle"}">${e(rows[i].date||"Purchase")}</text>`).join("");
 const paths=series.map((s,si)=>{const points=rows.map((r,i)=>`${x(i)},${y(r[s.key])}`).join(" ");return (area&&si===0?`<polygon points="${L},${y(0)} ${points} ${x(rows.length-1)},${y(0)}" fill="${s.color}" opacity=".07"/>`:"")+`<polyline points="${points}" fill="none" stroke="${s.color}" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" ${s.dashed?'stroke-dasharray="6 5"':""}/><circle cx="${x(rows.length-1)}" cy="${y(rows.at(-1)[s.key])}" r="4" fill="${s.color}" stroke="white" stroke-width="1.5"/>`;}).join("");
 target.innerHTML=`<svg role="img" aria-label="Time series chart" viewBox="0 0 ${width} ${H}">${grid}${ticks}${paths}<line class="cross" x1="0" x2="0" y1="${T}" y2="${H-B}" stroke="#6b9091" stroke-dasharray="4 4" opacity="0"/></svg><div class="legend">${series.map(s=>`<span><i style="background:${s.color}"></i>${s.name}</span>`).join("")}</div>`;
 const svg=target.querySelector("svg"),line=target.querySelector(".cross");
 const hover=document.createElement("div");hover.className="hoverbox";hover.hidden=true;target.appendChild(hover);
 svg.addEventListener("pointermove",ev=>{const rect=svg.getBoundingClientRect();const vx=(ev.clientX-rect.left)/rect.width*width;const i=Math.max(0,Math.min(rows.length-1,Math.round((vx-L)/IW*(rows.length-1))));line.setAttribute("x1",x(i));line.setAttribute("x2",x(i));line.setAttribute("opacity","1");hover.hidden=false;hover.innerHTML=`<strong>${e(rows[i].date||"Purchase")}</strong><br>`+series.map(s=>`${s.name}: ${fmt(rows[i][s.key])}`).join("<br>");hover.style.left=Math.max(0,Math.min(rect.width-hover.offsetWidth-5,x(i)/width*rect.width+10))+"px";hover.style.top="10px";});
 svg.addEventListener("pointerleave",()=>{hover.hidden=true;line.setAttribute("opacity","0");});
}
function waterfall(m){
 const t=m.totals,l=m.last,s=m.sale;
 const entries=[["Appreciation",s.value-m.price],["Purchase fees",-m.buyFees],["Bond price loss",-m.bondLoss],["Mortgage interest",-t.mortgageInterest],["Bank interest",-t.bankInterest],["Bidrag",-t.bidrag],["Owner expenses",-t.owner],["Maintenance & other",-t.maintenance-t.other],["Financing tax relief",t.relief],["Selling fees",-s.fees],["Sale tax",-s.saleTax],["Redemption adjustment",s.redemptionAdjustment]];
 let running=0;const rs=entries.filter(a=>Math.abs(a[1])>.01).map(([name,value])=>{let from=running;running+=value;return {name,value,from,to:running};});
 const min=Math.min(0,...rs.map(r=>Math.min(r.from,r.to)),l.profit),max=Math.max(0,...rs.map(r=>Math.max(r.from,r.to)),l.profit);const span=max-min||1;
 const bar=(a,b,color)=>`<div class="barzone"><div class="barseg" style="left:${(Math.min(a,b)-min)/span*100}%;width:${Math.abs(b-a)/span*100}%;background:${color}"></div></div>`;
 $("bridge").innerHTML=rs.map(r=>`<div class="bridge-row"><span>${r.name}</span>${bar(r.from,r.to,r.value>=0?C.teal:C.red)}<span class="amount ${cls(r.value)}">${signed(r.value)}</span></div>`).join("")+`<div class="bridge-row totalrow"><span>Net profit</span>${bar(0,l.profit,l.profit>=0?C.teal:C.red)}<span class="amount ${cls(l.profit)}">${signed(l.profit)}</span></div>`;
}
function costBreakdown(m){
 const t=m.totals,s=m.sale;
 const items=[["Purchase fees",m.buyFees,C.gray],["Issue bond loss",Math.max(0,m.bondLoss),C.purple],["Mortgage + bank interest",t.interest,C.navy],["Bidrag",t.bidrag,C.light],["Owner expenses",t.owner,C.amber],["Maintenance & other",t.maintenance+t.other,"#d4ab78"],["Selling fees",s.fees,C.red],["Sale tax",s.saleTax,"#9f4f68"],["Redemption premium",Math.max(0,-s.redemptionAdjustment),"#955144"]].filter(x=>x[1]>.005);
 const total=items.reduce((a,r)=>a+r[1],0);let o=0;
 const arcs=items.map(([name,v,col])=>{let p=total?v/total*100:0;const h=`<circle cx="60" cy="60" r="44" fill="none" stroke="${col}" stroke-width="20" pathLength="100" stroke-dasharray="${p} ${100-p}" stroke-dashoffset="${-o}" transform="rotate(-90 60 60)"><title>${name}: ${fmt(v)}</title></circle>`;o+=p;return h;}).join("");
 $("costs").innerHTML=`<div class="costvisual"><svg viewBox="0 0 120 120" aria-label="Expense share chart"><circle cx="60" cy="60" r="44" stroke="#eaf0f0" stroke-width="20" fill="none"/>${arcs}<text x="60" y="58" text-anchor="middle" fill="#223f42" font-size="16" font-weight="700">${compact(total)}</text><text x="60" y="72" text-anchor="middle" fill="#60737b" font-size="9">GROSS COST</text></svg><div><h3>${fmt(total)}</h3><p>Gross lifetime expenses</p><p>Tax relief: ${fmt(t.relief)}</p></div></div>`+items.map(([n,v,c])=>`<div class="costline"><span class="name"><i class="dot" style="background:${c}"></i>${n}</span><strong>${fmt(v)}</strong></div>`).join("")+detail("Net economic costs",m.sale.value-m.price-m.last.profit,{total:true})+`<p class="note">Net costs include tax relief and any bond-price or redemption benefit.</p>`;
}
function breakEven(m){
 const notes=[["Property profit ≥ 0",m.breaks.profit,"Recover purchase, sale and ownership costs."],["Better than rent only",m.breaks.rent,"Recover additional costs versus paying rent."],["Better than rent + invest",m.breaks.investment,"Match the simulated alternative investment portfolio."]];
 $("breaks").innerHTML=notes.map(([n,v,desc])=>`<div class="breakrow"><span>${n}</span><strong>${v===null?"Not attainable":fmt(v)}</strong><small>${v===null?"":pct((v/m.price-1)*100)+" total appreciation · "+pct((Math.pow(v/m.price,12/m.months)-1)*100)+" annualised"}<br>${desc}</small></div>`).join("");
}
function transactions(m){
 const s=m.sale;
 $("transactions").innerHTML=`<div class="sectionlabel">At purchase</div>`+detail("Purchase price",m.price)+detail("Cash down payment",m.down)+detail("Mortgage proceeds",m.netMortgage)+detail("Mortgage face amount",m.mortgage)+detail("Bank loan",m.bank)+m.buyItems.filter(a=>a[1]>0).map(a=>detail(...a)).join("")+detail("Upfront cash needed",m.initial,{total:true})+`<div class="sectionlabel">At sale</div>`+detail("Selling price",s.value)+s.items.filter(a=>a[1]>0).map(a=>detail(a[0],-a[1],{signed:true})).join("")+detail("Mortgage redemption",-s.redeemMortgage,{signed:true})+detail("Bank loan settlement",-m.last.bank,{signed:true})+detail("Sale capital gains tax",-s.saleTax,{signed:true})+detail("Net cash from sale",s.net,{total:true,color:cls(s.net)})+`<p class="note">Upfront cash excludes bond issue loss because it is already reflected in mortgage face amount.</p>`;
}
function sensitivity(m){
 const rates=[-10,-5,0,2,5,8,10,15,m.growth].filter((v,i,a)=>a.findIndex(x=>Math.abs(x-v)<.00001)===i).sort((a,b)=>a-b);
 $("sensitivity").innerHTML=`<div class="tablewrap sensitivity" style="max-height:none;margin-top:0"><table><thead><tr><th>Annual growth</th><th>Exit value</th><th>Net profit</th><th>vs. renting</th><th>vs. rent + invest</th></tr></thead><tbody>${rates.map(g=>{const l=m.last,value=m.price*pow(g,m.months/12),sale=m.sellAt(value,l.mortgage,l.bank),p=sale.net-m.initial-l.cumCash,ra=p+l.cumRent,diff=sale.net-l.portfolio;return `<tr class="${Math.abs(g-m.growth)<1e-5?"highlight":""}"><td>${pct(g)}${Math.abs(g-m.growth)<1e-5?" · selected":""}</td><td>${fmt(value)}</td><td class="${cls(p)}">${signed(p)}</td><td class="${cls(ra)}">${signed(ra)}</td><td class="${cls(diff)}">${signed(diff)}</td></tr>`;}).join("")}</tbody></table></div>`;
}
function monthly(m){
 const years=[...new Set(m.rows.map(r=>r.year))];if(!years.includes(activeYear))activeYear=years[0];
 $("yearTabs").innerHTML=years.map(v=>`<button role="tab" class="tab" aria-selected="${v===activeYear}" data-year="${v}">${v}</button>`).join("");
 $("yearTabs").querySelectorAll("button").forEach(b=>b.onclick=()=>{activeYear=Number(b.dataset.year);monthly(m);$("yearTabs").querySelector('[aria-selected=true]')?.focus();});
 const rows=m.rows.filter(r=>r.year===activeYear),end=rows.at(-1),start=m.rows[rows[0].i-2]||m.start;
 const box=(label,v,color=false)=>`<div class="yearbox"><span>${label}</span><strong class="${color?cls(v):""}">${color?signed(v):fmt(v)}</strong></div>`;
 $("yearSummary").innerHTML=box("Property growth this year",end.value-start.value,true)+box("Principal repaid",sum(rows,"principal"))+box("Interest + bidrag",sum(rows,"interest")+sum(rows,"bidrag"))+box("Net ownership cost",sum(rows,"running"))+box("Net cash outflow",sum(rows,"cash"))+box("Rent avoided",sum(rows,"rent"))+box("Year-end equity",end.equity)+box("Cumulative net sale profit",end.profit,true)+box("Stock portfolio (after liquidation tax)",end.portfolio)+box("Buy vs rent + invest",end.wealthDiff,true);
 $("period").textContent=rows.length+" MONTH"+(rows.length===1?"":"S");
 const cols=[["Interest","interest"],["Principal","principal"],["Bidrag","bidrag"],["Owner expenses","owner"],["Maintenance","maintenance"],["Other","other"],["Tax relief","relief"],["Net cash out","cash"],["Rent","rent"],["Debt remaining","debt"],["Home value","value"],["Gross equity","equity"],["Net sale equity","netSale"],["Husband ASK net","askHNet"],["Wife ASK net","askWNet"],["Ordinary shares net","ordinaryNet"],["Rent portfolio net","portfolio"],["Cumulative stock tax paid","stockPaidTax"],["Net sale profit","profit"]];
 $("monthTable").innerHTML=`<thead><tr><th>Month</th>${cols.map(([n])=>`<th>${n}</th>`).join("")}</tr></thead><tbody>${rows.map(r=>`<tr><td>${new Date(Date.UTC(r.year,r.month-1,1)).toLocaleDateString("en-DK",{month:"short",year:"numeric",timeZone:"UTC"})}</td>${cols.map(([n,k])=>`<td class="${["profit","wealthDiff"].includes(k)?cls(r[k]):""}">${k==="relief"?"−":""}${num(r[k])}</td>`).join("")}</tr>`).join("")}</tbody><tfoot><tr><td>Year total / end</td>${cols.map(([n,k])=>`<td>${k==="relief"?"−":""}${num(["debt","value","equity","netSale","askHNet","askWNet","ordinaryNet","portfolio","stockPaidTax","profit"].includes(k)?end[k]:sum(rows,k))}</td>`).join("")}</tr></tfoot>`;
 stackedMonthly($("monthlyChart"),rows);
}
function stackedMonthly(target,rows){
 const W=850,H=220,L=62,R=10,T=10,B=35,IW=W-L-R,IH=H-T-B;
 const parts=[["principal","Principal",C.teal],["interest","Interest",C.navy],["bidrag","Bidrag",C.light],["owner","Owner expenses",C.amber],["maintenance","Maintenance","#d4ab78"],["other","Other",C.gray]];
 const max=Math.max(1,...rows.map(r=>parts.reduce((s,p)=>s+r[p[0]],0)),...rows.map(r=>r.rent))*1.12,x=i=>L+IW*(i+.5)/rows.length,y=v=>T+IH*(1-v/max),w=Math.min(45,IW/rows.length*.67);
 let grids=Array.from({length:4},(_,i)=>{const v=max*i/3;return `<line x1="${L}" y1="${y(v)}" x2="${W-R}" y2="${y(v)}" stroke="#e1e9e9"/><text x="${L-8}" y="${y(v)+4}" text-anchor="end">${compact(v)}</text>`;}).join("");
 let bars=rows.map((r,i)=>{let o=0;return parts.map(([k,n,c])=>{let v=r[k];let a=`<rect x="${x(i)-w/2}" y="${y(o+v)}" width="${w}" height="${Math.max(0,y(o)-y(o+v))}" fill="${c}"><title>${r.date} ${n}: ${fmt(v)}</title></rect>`;o+=v;return a;}).join("")+`<text x="${x(i)}" y="${H-9}" text-anchor="middle">${new Date(Date.UTC(r.year,r.month-1,1)).toLocaleDateString("en",{month:"short",timeZone:"UTC"})}</text>`;}).join("");
 const line=(k,col,dash)=>`<polyline points="${rows.map((r,i)=>`${x(i)},${y(r[k])}`).join(" ")}" stroke="${col}" stroke-width="2.8" fill="none" ${dash?'stroke-dasharray="6 4"':""}/>`+rows.map((r,i)=>`<circle cx="${x(i)}" cy="${y(r[k])}" r="3" fill="${col}"><title>${r.date} ${k}: ${fmt(r[k])}</title></circle>`).join("");
 target.innerHTML=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Monthly gross expenses, net payments and rent">${grids}${bars}${line("cash","#183e3c",false)}${line("rent",C.red,true)}</svg><div class="legend">${parts.map(([k,n,c])=>`<span><i style="background:${c}"></i>${n}</span>`).join("")}<span><i style="background:#183e3c"></i>Net cash after tax</span><span><i style="background:${C.red}"></i>Rent</span></div>`;
}
function investmentSection(m){
 const l=m.last,t=m.totals,o=m.invest.opening,s=m.s,lead=l.wealthDiff;
 const leading=lead>=0?"Buying":"Renting + investing";
 const barvals=[["Buy · net proceeds",l.netSale,C.teal],["Rent + invest · after tax",l.portfolio,C.navy]],max=Math.max(1,...barvals.map(x=>Math.abs(x[1])));
 $("investDecision").innerHTML=`<div class="compare-result"><div class="compare-main"><span class="compare-label">${leading} leads by</span><strong class="${lead>=0?"gain":"invest-blue"}">${fmt(Math.abs(lead))}</strong><small>At the end of ${m.months} months · after liquidation taxes and sale costs</small>${Math.abs(o.initial-m.initial)>1?`<small class="loss">Unequal starting cash: stocks ${fmt(o.initial)}, home ${fmt(m.initial)}</small>`:""}</div><div class="compare-bars">${barvals.map(([name,value,color])=>`<div class="compare-bar-row"><div><span>${name}</span><b>${fmt(value)}</b></div><div class="compare-track"><i style="background:${value<0?C.red:color};width:${Math.abs(value)/max*100}%"></i></div></div>`).join("")}</div></div>`;
 $("investInputsSummary").innerHTML=[["Initial stock capital",fmt(o.initial)],["Monthly rent",fmt(s.rent)],["Annual stock growth",pct(s.stockGrowth)],["ASK ceiling / person",fmt(o.cap)],["Household 27% band*",fmt(m.invest.taxBand)]].map(([n,v])=>`<div><span>${n.replace("27%",s.stockLowTax+"%")}</span><strong>${v}</strong></div>`).join("")+`<div class="note">*Before other share income. Tax thresholds follow the selected purchase year.</div>`;
 $("investMetrics").innerHTML=metric("Portfolio after all taxes",l.portfolio,"Cash if all shares are sold",true)+metric("Net investment profit",l.stockProfit,"After tax and investment fees",false,true)+metric("Total rent paid",t.rent,`${fmt(t.rent/m.months)} average per month`)+metric("Net monthly investment",t.difference/m.months,"Owner cash outflow less rent",false,true);
 const initialItems=[["Husband ASK",o.h,C.teal],["Wife ASK",o.w,C.light],["Ordinary shares",o.ordinary,C.navy]];
 const total=Math.max(1,o.initial);
 $("investAllocation").innerHTML=`<div class="allocation-bar">${initialItems.map(([n,v,c])=>`<i style="width:${v/total*100}%;background:${c}" title="${n}: ${fmt(v)}"></i>`).join("")}</div>`+initialItems.map(([n,v,c])=>`<div class="costline"><span class="name"><i class="dot" style="background:${c}"></i>${n}</span><strong>${fmt(v)}</strong></div>`).join("")+detail("Total starting capital",o.initial,{total:true})+`<p class="note">Two separate individual ceilings. New monthly savings go into available ASK room first if enabled.</p>`;
 $("investExit").innerHTML=detail("Husband ASK (net)",l.askHNet)+detail("Wife ASK (net)",l.askWNet)+detail("Ordinary shares (net)",l.ordinaryNet)+(l.stockShortfall>0?detail("Funding shortfall",-l.stockShortfall,{signed:true}):"")+detail("Portfolio after all taxes",l.portfolio,{total:true})+detail("Home after loan and selling fees",l.netSale)+detail("Buying advantage",lead,{signed:true,color:cls(lead),total:true});
 $("investBridge").innerHTML=detail("Initial invested money",o.initial)+detail("Monthly savings / withdrawals",t.difference,{signed:true,color:cls(t.difference)})+detail("Market growth",l.stockMarketGain,{signed:true,color:cls(l.stockMarketGain)})+detail("Investment fees",-l.stockFees,{signed:true})+detail("All investment taxes",-l.stockTotalTax,{signed:true})+detail("Final portfolio",l.portfolio,{total:true})+detail("Net investment gain",l.stockProfit,{signed:true,color:cls(l.stockProfit)});
 $("investTaxes").innerHTML=detail("Husband ASK tax",l.askHTaxTotal)+detail("Wife ASK tax",l.askWTaxTotal)+detail("Ordinary shares tax",l.ordinaryTaxTotal)+detail("Tax already paid in model",l.stockPaidTax)+detail("Tax still due at liquidation",l.stockTotalTax-l.stockPaidTax)+detail("Total tax through exit",l.stockTotalTax,{total:true})+`<p class="note">ASK ${pct(s.askTax)} annually · ordinary shares ${pct(s.stockLowTax)} / ${pct(s.stockHighTax)} on realised gains. Growth assumptions are before tax.</p>`;
 const rows=[{...m.start,date:"Purchase"},...m.rows];seriesLine($("investChart"),rows,[{key:"portfolio",name:"Total stock portfolio net",color:C.dark},{key:"askHNet",name:"Husband ASK net",color:C.teal},{key:"askWNet",name:"Wife ASK net",color:C.light,dashed:true},{key:"ordinaryNet",name:"Ordinary shares net",color:C.navy}],{height:250});
 $("investYears").innerHTML=`<thead><tr><th>Calendar year</th><th>Rent paid</th><th>Net invested</th><th>Market gain</th><th>Husband ASK tax paid</th><th>Wife ASK tax paid</th><th>Ordinary tax paid</th><th>Exit tax due</th><th>Net stock portfolio</th><th>Net home equity</th><th>Buying advantage</th></tr></thead><tbody>${m.invest.annual.map(y=>{const z=y.end;return `<tr><td>${y.year}${y.months<12?" ("+y.months+" mo)":""}</td><td>${num(y.rent)}</td><td>${num(y.contributions)}</td><td class="${cls(y.marketGain)}">${num(y.marketGain)}</td><td>${num(y.askHPaid)}</td><td>${num(y.askWPaid)}</td><td>${num(y.ordinaryPaid)}</td><td>${num(z.stockTotalTax-z.stockPaidTax)}</td><td>${num(z.portfolio)}</td><td>${num(z.netSale)}</td><td class="${cls(z.wealthDiff)}">${num(z.wealthDiff)}</td></tr>`;}).join("")}</tbody><tfoot><tr><td>Total / final</td><td>${num(t.rent)}</td><td>${num(t.difference)}</td><td>${num(l.stockMarketGain)}</td><td>${num(sum(m.rows,"askHTaxPaid"))}</td><td>${num(sum(m.rows,"askWTaxPaid"))}</td><td>${num(sum(m.rows,"ordinaryTaxPaid"))}</td><td>${num(l.stockTotalTax-l.stockPaidTax)}</td><td>${num(l.portfolio)}</td><td>${num(l.netSale)}</td><td class="${cls(lead)}">${num(lead)}</td></tr></tfoot>`;
 const rates=[-10,0,5,8,10,15,20,s.stockGrowth].filter((v,i,a)=>a.findIndex(x=>Math.abs(x-v)<1e-6)===i).sort((a,b)=>a-b);
 $("stockSensitivity").innerHTML=`<thead><tr><th>Annual stock growth</th><th>Investment tax</th><th>Net stock profit</th><th>Final stock portfolio</th><th>Buying advantage</th></tr></thead><tbody>${rates.map(g=>{const z=Math.abs(g-s.stockGrowth)<1e-6?l:model({...s,stockGrowth:g}).last;return `<tr class="${Math.abs(g-s.stockGrowth)<1e-6?"selected-scenario":""}"><td>${pct(g)}${Math.abs(g-s.stockGrowth)<1e-6?" · selected":""}</td><td>${num(z.stockTotalTax)}</td><td class="${cls(z.stockProfit)}">${num(z.stockProfit)}</td><td>${num(z.portfolio)}</td><td class="${cls(z.wealthDiff)}">${num(z.wealthDiff)}</td></tr>`;}).join("")}</tbody>`;

}
$("editInvestment").onclick=()=>{const group=$("f-rent").closest("details");group.open=true;const mobile=$("mobileInputs");if(getComputedStyle(mobile).display!=="none"&&mobile.getAttribute("aria-expanded")!=="true")mobile.click();group.scrollIntoView({behavior:"smooth",block:"start"});$("f-rent").focus({preventScroll:true});};

function update(){
 toggleInputs();try{localStorage.setItem("property-lab-v1",JSON.stringify(state));}catch{}
 const m=current=model(state),l=m.last,t=m.totals;const warnings=[];
 if(state.down>state.price)warnings.push("Down payment exceeds purchase price; loan model uses the property price as the maximum down payment.");
 if(m.bank>1)warnings.push("Supplementary bank financing required: "+fmt(m.bank)+".");
 if(m.rows.some(r=>r.stockShortfall>0.01))warnings.push("Rent portfolio runs into a cash shortfall. No extra borrowing interest is modelled.");
 if(state.stockCapital>0&&Math.abs(state.stockCapital-m.initial)>1)warnings.push("Custom stock starting capital differs from buying cash by "+signed(state.stockCapital-m.initial)+". The final wealth comparison uses unequal initial outlays.");
 if(state.startYear<2026)warnings.push("Stock tax defaults use 2026 values for earlier years; override them for historical analysis.");
 if(state.mtgLtv>80)warnings.push("Mortgage LTV above 80% may be unavailable for an ordinary Danish owner-occupied home.");
 $("validation").innerHTML=warnings.length?`<div class="warning">${warnings.join(" ")}</div>`:"";
 $("subtitle").textContent=`${fmt(m.price)} purchase · ${m.months} months · ${pct(m.growth)} annual appreciation`;
 $("status").textContent=l.wealthDiff>=0?"Buying leads the rent + invest case":"Rent + invest leads";
 $("status").classList.toggle("negative",l.wealthDiff<0);
 $("metrics").innerHTML=metric("Net property profit",l.profit,`After all costs · ${pct(m.initial?l.profit/m.initial*100:0)} on upfront cash`,true,true)+metric("Net sale proceeds",l.netSale,`Exit price: ${fmt(l.value)}`)+metric("Buy vs rent + invest",l.wealthDiff,`Rent portfolio: ${fmt(l.portfolio)}`,false,true)+metric("Average monthly cash out",t.cash/m.months,`Non-equity cost: ${fmt(t.running/m.months)}/mo`)+metric("Gross property growth",l.value-m.price,`${pct((l.value/m.price-1)*100)} total appreciation`,false,true)+metric("Principal paid",t.principal,`Remaining debt: ${fmt(l.debt)}`)+metric("Advantage vs rent only",l.rentAdv,`Rent avoided: ${fmt(t.rent)}`,false,true)+metric("Initial cash required",m.initial,`Fees: ${fmt(m.buyFees)} · down: ${fmt(m.down)}`);
 const start={...m.start,date:"Purchase"},r=[start,...m.rows];
 seriesLine($("wealthChart"),r,[{key:"netSale",name:"Net equity after hypothetical sale",color:C.teal},{key:"portfolio",name:"Rent + investment (after tax)",color:C.navy},{key:"profit",name:"Net property profit",color:C.amber,dashed:true}],{area:true});
 seriesLine($("equityChart"),r,[{key:"value",name:"Home value",color:C.navy},{key:"debt",name:"Remaining loans",color:C.red},{key:"equity",name:"Gross equity",color:C.teal}],{area:true,height:252});
 waterfall(m);costBreakdown(m);breakEven(m);transactions(m);sensitivity(m);investmentSection(m);monthly(m);
}
$("reset").onclick=()=>{if(confirm("Reset all scenario assumptions to the original defaults?")){state={...defaults};activeYear=null;renderInputs();update();}};
$("download").onclick=()=>{
 const m=current,headers=["Date","Property value","Mortgage balance","Bank balance","Mortgage interest","Bank interest","Mortgage principal","Bank principal","Bidrag","Owner expenses","Maintenance","Other","Tax relief","Net cash outflow","Rent","Gross equity","Net sale equity","Rent portfolio after tax","Net profit","Buy vs rent + invest","Stock net contribution","Husband ASK gross","Wife ASK gross","Ordinary shares gross","Husband ASK after tax","Wife ASK after tax","Ordinary shares after tax","ASK husband tax paid this month","ASK wife tax paid this month","Ordinary tax paid this month","Exit tax adjustment","Total taxes including exit","Stock fees cumulative","Stock market gain cumulative"];
 const keys=["date","value","mortgage","bank","mortgageInterest","bankInterest","mortgagePrincipal","bankPrincipal","bidrag","owner","maintenance","other","relief","cash","rent","equity","netSale","portfolio","profit","wealthDiff","stockContribution","askH","askW","ordinary","askHNet","askWNet","ordinaryNet","askHTaxPaid","askWTaxPaid","ordinaryTaxPaid","stockExitTax","stockTotalTax","stockFees","stockMarketGain"];
 const rows=[headers.join(","),...m.rows.map(r=>keys.map(k=>typeof r[k]==="number"?r[k].toFixed(2):r[k]).join(","))];
 const blob=new Blob([rows.join("\r\n")],{type:"text/csv;charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="property-financial-analysis.csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};
renderInputs();update();

$("mobileInputs").onclick=()=>{const el=$("mobileInputs"),open=el.getAttribute("aria-expanded")!=="true";el.setAttribute("aria-expanded",String(open));el.textContent=open?"Hide assumptions":"Edit assumptions";document.querySelector(".sidebar").classList.toggle("mobile-open",open);};
