(function(root){
"use strict";
const defaults={price:3500000,down:1000000,years:1,startYear:2026,startMonth:1,saleMode:"price",salePrice:4000000,growth:5,mtgLtv:80,mtgRate:4,mtgTerm:20,kurs:98,bidrag:.72,redeem:100,bankRate:6,bankTerm:10,mtgFee:12000,bankFee:7000,buyAgent:8000,lawyer:5000,buyDocs:0,buyOther:3000,deedFixed:1850,deedPct:.6,lienFixed:1825,lienPct:1.25,reuse:0,owner:4000,maintenance:1000,otherMonthly:0,ownerGrowth:0,taxRelief:28,sellAgent:60000,sellAgentPct:0,marketing:12000,sellDocs:8000,closure:5000,sellOther:5000,saleTax:0,taxBasisExtra:0,rent:12200,rentGrowth:0,stockCapital:0,stockGrowth:8,stockFee:0,askHusband:"yes",askWife:"yes",askTopup:"yes",askCapOverride:0,askTax:17,stockLowTax:27,stockHighTax:42,shareBandOverride:0,otherShareIncome:0};
const round100=n=>Math.ceil(Math.max(0,n)/100)*100;
const pow=(v,t)=>Math.pow(1+v/100,t);
const sum=(list,k)=>list.reduce((s,x)=>s+x[k],0);
const pmt=(bal,rate,term)=>{const r=rate/1200,n=Math.max(1,Math.round(term*12));return bal<=0?0:r===0?bal/n:bal*r/(1-Math.pow(1+r,-n));};
const tick=(bal,rate,payment)=>{if(bal<1e-8)return {interest:0,principal:0,balance:0};let interest=bal*rate/1200,principal=Math.max(0,Math.min(bal,payment-interest));return {interest,principal,balance:Math.max(0,bal-principal)};};
// Household equity investment: two independent ASK accounts and ordinary direct shares.
const askCap=(s,y)=>s.askCapOverride>0?s.askCapOverride:(y<=2026?174200:179300);
const shareBand=(s,y)=>s.shareBandOverride>0?s.shareBandOverride:(y<=2026?158800:179200);
function investment(s,initial,rows){
 const invInitial=s.stockCapital>0?s.stockCapital:initial;
 const active=[s.askHusband==="yes",s.askWife==="yes"];
 const names=["h","w"],a=active.map(enabled=>({enabled,value:0,loss:0,gain:0,room:enabled?askCap(s,rows[0].year):0,paid:0,deposit:0}));
 let ordinary=0,basis=0,realized=0,ordinaryLoss=0,ordinaryPaid=0,shortfall=0;
 let totalContributions=invInitial,cumMarketGain=0,cumFees=0;
 const r=Math.pow(1+s.stockGrowth/100,1/12)-1,feeRate=1-Math.pow(1-s.stockFee/100,1/12);
 // Equal initial deposits into available separate accounts, never exceeding each cap.
 function deposit(amount,topup=true){
  if(amount<=0)return;
  const clear=Math.min(shortfall,amount);shortfall-=clear;amount-=clear;
  if(topup){let eligible=a.filter(x=>x.enabled&&x.room>1e-8);
   while(amount>1e-8&&eligible.length){const slice=amount/eligible.length;let used=0;for(const x of eligible){const d=Math.min(slice,x.room);x.value+=d;x.room-=d;x.deposit+=d;used+=d;}amount-=used;eligible=eligible.filter(x=>x.room>1e-8);if(used<1e-8)break;}
  }
  ordinary+=amount;basis+=amount;
 }
 function sellOrd(amount){
  const sold=Math.min(ordinary,Math.max(0,amount));if(sold<=0)return 0;
  const soldBasis=basis*sold/ordinary;ordinary-=sold;basis=Math.max(0,basis-soldBasis);realized+=sold-soldBasis;return sold;
 }
 function withdraw(amount){
  let remaining=Math.max(0,amount)-sellOrd(amount);
  for(const x of a){const d=Math.min(x.value,remaining);x.value-=d;remaining-=d;}
  shortfall+=Math.max(0,remaining);
 }
 const askTax=x=>Math.max(0,x.gain-x.loss)*s.askTax/100;
 const ordinaryTax=(gain,y)=>{
  const net=Math.max(0,gain-ordinaryLoss),band=Math.max(0,shareBand(s,y)-s.otherShareIncome);
  return Math.min(net,band)*s.stockLowTax/100+Math.max(0,net-band)*s.stockHighTax/100;
 };
 deposit(invInitial);
 const opening={initial:invInitial,h:a[0].value,w:a[1].value,ordinary,cap:askCap(s,rows[0].year)};
 function snapshot(row,normalPaidNow=0,askSettled=false){
  const hAcc=askSettled?0:askTax(a[0]),wAcc=askSettled?0:askTax(a[1]);
  // At a December exit, account for the ordinary tax already settled for that same year.
  const exitOrdTax=ordinaryTax(realized+ordinary-basis,row.year)-normalPaidNow;
  const gross=a[0].value+a[1].value+ordinary;
  const net=gross-hAcc-wAcc-exitOrdTax-shortfall;
  return {askH:a[0].value,askW:a[1].value,ordinary,ordinaryBasis:basis,askHNet:a[0].value-hAcc,askWNet:a[1].value-wAcc,ordinaryNet:ordinary-exitOrdTax,stockGross:gross,portfolio:net,wealthDiff:row.netSale-net,
   askHAcc:hAcc,askWAcc:wAcc,stockExitTax:exitOrdTax,stockPaidTax:a[0].paid+a[1].paid+ordinaryPaid,stockTotalTax:a[0].paid+a[1].paid+ordinaryPaid+hAcc+wAcc+exitOrdTax,
   stockContributionTotal:totalContributions,stockMarketGain:cumMarketGain,stockFees:cumFees,stockShortfall:shortfall,stockProfit:net-totalContributions,askHDeposits:a[0].deposit,askWDeposits:a[1].deposit,
   askHTaxTotal:a[0].paid+hAcc,askWTaxTotal:a[1].paid+wAcc,ordinaryTaxTotal:ordinaryPaid+exitOrdTax,askHLoss:a[0].loss,askWLoss:a[1].loss};
 }
 const firstYear=rows[0].year;let lastYear=firstYear,priorValues=null;
 for(const row of rows){
  if(row.year!==lastYear){
   // Net new money only. Prior December closing market value before the modelled tax debit sets headroom.
   for(let j=0;j<a.length;j++)a[j].room=a[j].enabled?Math.max(0,askCap(s,row.year)-(priorValues?.[j]??a[j].value)):0;
   lastYear=row.year;
  }
  const growth=v=>{const gain=v*r,fee=(v+gain)*feeRate;cumMarketGain+=gain;cumFees+=fee;return gain-fee;};
  for(const x of a){const g=growth(x.value);x.value+=g;x.gain+=g;}
  ordinary+=growth(ordinary);
  const contribution=row.difference;
  totalContributions+=contribution;
  if(contribution>=0)deposit(contribution,s.askTopup==="yes");else withdraw(-contribution);
  let askHPaid=0,askWPaid=0,normalPaidNow=0,settled=false;
  if(row.month===12){
   priorValues=a.map(x=>x.value);
   // Annual mark-to-market taxation; unused negative ASK tax remains on its own account.
   for(let j=0;j<a.length;j++){
    const x=a[j],tax=askTax(x);
    x.loss=Math.max(0,x.loss-x.gain);x.gain=0;x.paid+=tax;
    const available=Math.min(x.value,tax);x.value-=available;
    if(tax>available)withdraw(tax-available);
    if(j===0)askHPaid=tax;else askWPaid=tax;
   }
   // Ordinary taxes arise only on a sale. Fund taxes on interim sales from the portfolio,
   // including the additional gains realised when raising cash to pay those taxes.
   const oldV=ordinary,oldBasis=basis,oldRealized=realized,ratio=oldV>0?1-oldBasis/oldV:0;
   let tax=ordinaryTax(realized,row.year);
   for(let i=0;i<80;i++){const next=ordinaryTax(oldRealized+Math.min(oldV,tax)*ratio,row.year);if(Math.abs(next-tax)<1e-7){tax=next;break;}tax=next;}
   normalPaidNow=tax;withdraw(tax);ordinaryPaid+=tax;settled=true;
  }
  Object.assign(row,snapshot(row,normalPaidNow,settled),{stockContribution:contribution,askHTaxPaid:askHPaid,askWTaxPaid:askWPaid,ordinaryTaxPaid:normalPaidNow});
  if(settled){ordinaryLoss=Math.max(0,ordinaryLoss-realized);realized=0;}
 }
 const first={askH:opening.h,askW:opening.w,ordinary:opening.ordinary,askHNet:opening.h,askWNet:opening.w,ordinaryNet:opening.ordinary,stockGross:invInitial,portfolio:invInitial,stockContributionTotal:invInitial,stockMarketGain:0,stockFees:0,stockTotalTax:0,stockProfit:0,stockShortfall:0};
 return {opening,first,firstYear,taxBand:shareBand(s,firstYear),last:rows.at(-1),annual:[...new Set(rows.map(r=>r.year))].map(year=>{const list=rows.filter(r=>r.year===year);const first=list[0],end=list.at(-1),previous=rows[first.i-2];return {year,months:list.length,rent:sum(list,"rent"),contributions:sum(list,"stockContribution"),askHPaid:sum(list,"askHTaxPaid"),askWPaid:sum(list,"askWTaxPaid"),ordinaryPaid:sum(list,"ordinaryTaxPaid"),marketGain:end.stockMarketGain-(previous?.stockMarketGain||0),fees:end.stockFees-(previous?.stockFees||0),end};})};
}

function model(s){
const months=Math.max(1,Math.round(s.years*12));
const price=s.price,down=Math.min(price,s.down),need=price-down;
const mortgage=Math.min(need/(s.kurs/100),price*s.mtgLtv/100);
const netMortgage=mortgage*s.kurs/100,bank=Math.max(0,need-netMortgage);
const bondLoss=mortgage-netMortgage;
const deed=s.deedFixed+round100(price*s.deedPct/100);
const lienCount=(mortgage>1e-6?1:0)+(bank>1e-6?1:0);
const lien=s.lienFixed*lienCount+round100(Math.max(0,mortgage+bank-s.reuse)*s.lienPct/100);
const buyItems=[["Buyer adviser",s.buyAgent],["Lawyer",s.lawyer],["Purchase documents",s.buyDocs],["Deed registration",deed],["Mortgage registration",lien],["Mortgage establishment",mortgage>0?s.mtgFee:0],["Bank loan establishment",bank>0?s.bankFee:0],["Other purchase costs",s.buyOther]];
const buyFees=buyItems.reduce((a,b)=>a+b[1],0),initial=down+buyFees;
const growth=s.saleMode==="price"?(Math.pow(Math.max(.0000001,s.salePrice/price),12/months)-1)*100:s.growth;
const mPayment=pmt(mortgage,s.mtgRate,s.mtgTerm),bPayment=pmt(bank,s.bankRate,s.bankTerm);
const sellItems=value=>[["Realtor fixed fee",s.sellAgent],["Realtor percentage fee",value*s.sellAgentPct/100],["Marketing",s.marketing],["Reports & documents",s.sellDocs],["Mortgage / bank closure",s.closure],["Other selling costs",s.sellOther]];
const sellAt=(value,m,b)=>{
 let items=sellItems(value),fees=items.reduce((a,b)=>a+b[1],0);
 // Simplified taxable gain; actual tax basis requires professional assessment.
 let taxable=Math.max(0,value-price-fees-s.buyAgent-s.lawyer-s.buyDocs-deed-s.taxBasisExtra);
 let saleTax=taxable*s.saleTax/100,redeemMortgage=m*s.redeem/100,debt=redeemMortgage+b;
 return {value,items,fees,taxable,saleTax,redeemMortgage,debt,net:value-fees-saleTax-debt,redemptionAdjustment:m-redeemMortgage};
};
let m=mortgage,b=bank,cumCash=0,cumRent=0,portfolio=initial,cumPrincipal=0,cumRunning=0;
const rows=[],initialExit=sellAt(price,m,b);
const start={month:0,value:price,mortgage:m,bank:b,debt:m+b,equity:price-m-b,portfolio,netSale:initialExit.net,profit:initialExit.net-initial,rentAdv:initialExit.net-initial,wealthDiff:initialExit.net-portfolio};
for(let i=1;i<=months;i++){
 const mt=tick(m,s.mtgRate,mPayment),bt=tick(b,s.bankRate,bPayment),bidrag=m*s.bidrag/1200;
 const principal=mt.principal+bt.principal,interest=mt.interest+bt.interest;
 const owner=s.owner*pow(s.ownerGrowth,(i-1)/12),maintenance=s.maintenance*pow(s.ownerGrowth,(i-1)/12),other=s.otherMonthly*pow(s.ownerGrowth,(i-1)/12);
 const relief=(interest+bidrag)*s.taxRelief/100,running=interest+bidrag+owner+maintenance+other-relief;
 const cash=principal+running,rent=s.rent*pow(s.rentGrowth,(i-1)/12),difference=cash-rent;
 m=mt.balance;b=bt.balance;cumCash+=cash;cumRent+=rent;cumPrincipal+=principal;cumRunning+=running;

 const value=s.saleMode==="price"&&i===months?s.salePrice:price*pow(growth,i/12),sale=sellAt(value,m,b);
 const date=new Date(Date.UTC(s.startYear,s.startMonth-1+i-1,1));
 const year=date.getUTCFullYear(),month=date.getUTCMonth()+1;
 rows.push({i,year,month,date:year+"-"+String(month).padStart(2,"0"),value,mortgage:m,bank:b,debt:m+b,equity:value-m-b,interest,mortgageInterest:mt.interest,bankInterest:bt.interest,principal,mortgagePrincipal:mt.principal,bankPrincipal:bt.principal,bidrag,owner,maintenance,other,relief,running,cash,rent,difference,portfolio,cumCash,cumRent,cumPrincipal,cumRunning,netSale:sale.net,profit:sale.net-initial-cumCash,rentAdv:sale.net-initial-cumCash+cumRent,wealthDiff:sale.net-portfolio,sale});
}
const invest=investment(s,initial,rows);Object.assign(start,invest.first,{wealthDiff:start.netSale-invest.first.portfolio});
const last=rows.at(-1),sale=last.sale;
function priceFor(target){const required=target;let lo=0,hi=Math.max(price*2,sale.value*2,1);const net=v=>sellAt(v,last.mortgage,last.bank).net;while(net(hi)<required&&hi<1e12)hi*=2;if(net(hi)<required)return null;if(net(lo)>=required)return 0;for(let i=0;i<70;i++){let mid=(lo+hi)/2;if(net(mid)<required)lo=mid;else hi=mid;}return hi;}
const breaks={profit:priceFor(initial+last.cumCash),rent:priceFor(initial+last.cumCash-last.cumRent),investment:priceFor(last.portfolio)};
const totals={};for(const k of ["interest","mortgageInterest","bankInterest","principal","mortgagePrincipal","bankPrincipal","bidrag","owner","maintenance","other","relief","running","cash","rent","difference"])totals[k]=sum(rows,k);
return {s,months,price,down,need,mortgage,bank,netMortgage,bondLoss,deed,lien,buyItems,buyFees,initial,growth,mPayment,bPayment,rows,start,last,sale,breaks,totals,sellAt,invest};
}
const api={defaults,model,sum,pmt,pow,investment,askCap,shareBand};if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.PropertyModel=api;
})(typeof globalThis!=="undefined"?globalThis:this);
