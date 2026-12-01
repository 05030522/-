/* Measurements use one product, period and source per row. */
(() => {
  'use strict';
  const fields = {
    allProductCard:['전체 상품 카드 귀속 GMV','money'],subGmv:['구독 GMV','money'],subOrders:['구독 주문','건'],subNew:['신규 구독','건'],subActiveAvg:['활성 구독 (일평균)','건/일'],subRetention:['구독 유지율','%'],subAov:['구독 객단가','money'],subSubscribersAvg:['활성 구독자 (일평균)','명/일'],subShare:['구독 매출 비중','%'],subOrdersPerSubscriber:['구독자당 주문','건/명'],
    affItems:['제휴 판매 수량','개'],sellerLive:['판매자 LIVE','money'],sellerVideo:['판매자 영상','money'],creatorLive:['제휴 LIVE','money'],creatorVideo:['제휴 영상','money'],productCard:['판매자 상품 카드','money'],paidVideo:['유료 협업 영상','money'],targetVideo:['타겟 협업 영상','money'],openVideo:['오픈 협업 영상','money'],gmv:['상품·숍 GMV','money'], affGmv:['어필리에이트 귀속 GMV','money'], eligibleGmv:['유효 제휴 주문 GMV','money'],
    orders:['주문','건'], items:['판매 수량','개'], produced:['제작 완료 영상','개'], videos:['게시 영상','개'], soldVideos:['매출 발생 영상','개'], t3:['T3+ 영상','개'],
    shipped:['발송 샘플','개'], delivered:['배송 완료 샘플','개'], fulfilled:['콘텐츠 이행 샘플','개'],
    sentInvites:['초대 발송','건'],sampleRequests:['샘플 신청','건'],contacted:['연락 크리에이터','명'], invited:['초대 크리에이터','명'], requested:['샘플 신청자','명'], received:['샘플 수령인','명'], selling:['판매 크리에이터','명'],
    accepted:['수락한 초대','건'], inviteBase:['같은 발송분의 초대','건'], postedDue:['영상 게시 완료 샘플','개'], due:['게시 기한 도래 샘플','개'],
    impressions:['상품 노출','회'], clicks:['상품 클릭','회'], atc:['장바구니 추가','회'], affImpressions:['제휴 상품 노출','회'], affClicks:['제휴 상품 클릭','회'], affOrders:['제휴 귀속 주문','건'],
    ctr:['상품 CTR','%'], affCtr:['제휴 상품 CTR','%'], ctor:['제휴 클릭 후 주문율','%'], acceptRate:['초대 수락률','%'], uploadRate:['샘플 영상 업로드율','%'], fulfillmentRate:['콘텐츠 이행률','%']
  };
  const rates={ctr:['clicks','impressions'],affCtr:['affClicks','affImpressions'],ctor:['affOrders','affClicks'],acceptRate:['accepted','inviteBase'],uploadRate:['postedDue','due'],fulfillmentRate:['fulfilled','delivered']};
  const day=86400000,days=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/day)+1;
  const shift=(d,n)=>new Date(Date.parse(d)+n*day).toISOString().slice(0,10);
  const num=v=>typeof v==='number' && Number.isFinite(v);
  const stamp=(r)=>r.start+'|'+r.end;
  const when=(a,b)=>a===b?a:a+' ~ '+b;
  const authority=r=>r.family==='TikTok Seller Center · Product Analytics All'?3:r.family==='Affiliate Product List'?2:0;
  function sourceOrder(a,b){
    const official=r=>r.product==='@shop'&&r.m?.gmv!=null&&gmvScope(r)==='숍 전체';
    const scope=Number(official(b))-Number(official(a));
    const time=r=>Number.isFinite(Date.parse(r.verifiedAt))?Date.parse(r.verifiedAt):0;
    return scope||time(b)-time(a)||authority(b)-authority(a);
  }
  const recent=(a,b)=>b.end.localeCompare(a.end)||b.start.localeCompare(a.start)||sourceOrder(a,b);
  const pacificFormatter=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit',day:'2-digit'});
  const pacificDate=()=>pacificFormatter.format(new Date());
  function closed(r,today=pacificDate()){return !r.provisional&&!r.estimated&&r.end<today;}
  function gmvScope(row){
    if(!row)return '자료 없음';
    if(row.product!=='@shop')return '제품 GMV';
    const source=[row.family,row.source].filter(Boolean).join(' ');
    const count=source.match(/제품\s*(\d+)\s*개\s*합계/);
    if(count)return '제품 '+count[1]+'개 합계';
    if(/Product Analytics All|product_list_|제품\s*합계/i.test(source))return '제품별 합계';
    if(/Shop Analytics|Shop Overview|숍 전체 GMV|샵 전체 GMV/i.test(source))return '숍 전체';
    return row.source||'출처 확인 필요';
  }
  function gmvForPeriod(rows,period){
    const candidates=rows.filter(r=>r.product==='@shop'&&period(r)&&val(r,'gmv')!==null);
    return candidates.sort((a,b)=>b.end.localeCompare(a.end)||b.start.localeCompare(a.start)||
      Number(gmvScope(b)==='숍 전체')-Number(gmvScope(a)==='숍 전체')||recent(a,b))[0];
  }
  function fullMonth(r){return isMonth(r)&&shift(r.end,1).endsWith('-01');}
  function val(r,k) {
    if(!r)return null;
    if(!rates[k])return num(r.m[k])?r.m[k]:null;
    const [a,b]=rates[k];
    return num(r.m[a]) && num(r.m[b]) && r.m[b]>0?100*r.m[a]/r.m[b]:null;
  }
  function find(rows,k,filter=()=>true){return rows.filter(r=>val(r,k)!==null&&filter(r)).sort(recent)[0];}
  function usd(n,cc='USD'){return new Intl.NumberFormat('en-US',{style:'currency',currency:cc,minimumFractionDigits:cc==='KRW'?0:2,maximumFractionDigits:cc==='KRW'?0:2}).format(n);}
  const fractional=new Set(['%','건/일','명/일','건/명']);
  function fmt(k,n,cc='USD'){if(!num(n))return '—';const u=fields[k][1];return u==='money'?usd(n,cc):n.toLocaleString('ko-KR',{maximumFractionDigits:fractional.has(u)?2:0})+u;}
  const title=(r)=>r.product==='@shop'?'숍 전체':r.name||r.product;
  const isWeek=r=>days(r.start,r.end)===7, is30=r=>days(r.start,r.end)===30;
  const isMonth=r=>r.start.endsWith('-01') && r.start.slice(0,7)===r.end.slice(0,7);
  function checkText(s,n=220){return typeof s==='string'&&s.trim().length>0&&s.length<=n;}
  function dated(r){return BG.dateValid(r.start)&&BG.dateValid(r.end)&&r.start<=r.end;}
  function validate(pack){
    if(pack?.format!=='shop-ops/1'||!checkText(pack.brand)||!Array.isArray(pack.rows)||pack.rows.length>15000)throw Error('운영 자료 형식과 브랜드를 확인해 주세요.');
    for(const r of pack.rows){
      if(r?.verifiedAt!=null&&(!Number.isFinite(Date.parse(r.verifiedAt))||Date.parse(r.verifiedAt)>Date.now()+300000))throw Error('원본 확인 시각을 확인하세요.');
      if(!r||!dated(r)||!checkText(r.product)||!checkText(r.source,700)||!checkText(r.name)||!(/^[A-Z]{3}$/.test(r.cc||'USD'))||!r.m||Array.isArray(r.m))throw Error('제품명, 출처, 기간 또는 통화가 누락되었습니다.');
      if(!Object.keys(r.m).length)throw Error('측정값이 없습니다.');
      for(const [k,v] of Object.entries(r.m))if(!Object.hasOwn(fields,k)||Object.hasOwn(rates,k)||!num(v)||v<0||(fields[k][1]==='%'&&v>100)||(fields[k][1]!=='money'&&!fractional.has(fields[k][1])&&!Number.isSafeInteger(v)))throw Error('지표와 단위를 확인해 주세요. '+k);
      for(const [a,b] of [rates.uploadRate,rates.acceptRate,rates.fulfillmentRate])if(num(r.m[a])&&num(r.m[b])&&r.m[a]>r.m[b])throw Error('분자가 모집단보다 큽니다. '+fields[a][0]);
    }
    for(const g of pack.goals||[])if(!dated(g)||!Object.hasOwn(fields,g.metric)||!checkText(g.product)||!num(g.target)||g.target<=0||!checkText(g.source,700))throw Error('목표의 기간·단위·근거를 확인해 주세요.');
    for(const t of pack.tasks||[])if(!dated(t)||![t.product,t.key,t.title,t.evidence,t.next,t.verify].every(x=>checkText(x,700)))throw Error('업무 자료 형식을 확인해 주세요.');
    if(pack.refresh&&pack.rows.some(r=>!closed(r)))throw Error('마감된 날짜의 확정 원본만 업데이트할 수 있습니다.');
    if(pack.withheld!==undefined&&(!Array.isArray(pack.withheld)||pack.withheld.some(k=>!checkText(k,1200))))throw Error('마감 전 원본의 제외 목록을 확인하세요.');
    if(pack.campaigns!==undefined)OpsChannels.validateCampaigns(pack.campaigns);
    if(pack.aliases!==undefined&&(!Array.isArray(pack.aliases)||pack.aliases.some(x=>!Array.isArray(x)||x.length!==2||!x.every(s=>checkText(s)))))throw Error('제품 별칭을 확인하세요.');
    return pack;
  }
  const rowKey=r=>JSON.stringify([r.product,r.start,r.end,r.source,r.cc||'USD']);
  const goalKey=g=>JSON.stringify([g.product,g.metric,g.start,g.end,g.cc||'USD']);
  function unique(a,key){return [...new Map(a.map(x=>[key(x),x])).values()];}
  function merge(a,b){const aliases=unique([...(a?.aliases||[]),...(b.aliases||[])],x=>x[0]);const map=new Map(aliases);const fix=list=>list.map(r=>map.has(r.product)?{...r,product:map.get(r.product)}:r);return {format:'shop-ops/1',brand:b.brand,aliases,withheld:[...new Set([...(a?.withheld||[]),...(b.withheld||[])])],campaigns:unique([...(a?.campaigns||[]),...(b.campaigns||[])],x=>x.id),rows:unique(fix([...(a?.rows||[]),...b.rows]),rowKey),goals:unique(fix([...(a?.goals||[]),...(b.goals||[])]),goalKey),tasks:unique(fix([...(a?.tasks||[]),...(b.tasks||[])]),t=>[t.product,t.key,t.start,t.end].join('|'))};}
  function dailyWindows(rows){
    const groups=new Map(),out=[];
    for(const r of rows.filter(r=>r.start===r.end)){
      const key=JSON.stringify([r.product,r.family,r.tz,r.cc]);if(!groups.has(key))groups.set(key,new Map());groups.get(key).set(r.start,r);
    }
    for(const by of groups.values()){
      const end=[...by.keys()].sort().at(-1);
      for(const n of [7,30])for(const last of [end,shift(end,-n)]){
        const start=shift(last,1-n),rs=Array.from({length:n},(_,i)=>by.get(shift(start,i)));if(rs.some(x=>!x))continue;
        const m={};for(const k of ['gmv','affGmv','orders','items','videos','impressions','clicks','atc'])if(rs.every(r=>num(r.m[k])))m[k]=Math.round(rs.reduce((s,r)=>s+r.m[k],0)*100)/100;
        if(Object.keys(m).length)out.push({...rs[0],start,end:last,m,source:rs[0].family+' · 완료 일별 '+n+'일 합계'});
      }
    }
    return out;
  }
  function legacy(db,id){
    const rows=[],goals=[];const add=(r,product,name,m,family,source=r.source)=>{
      m=Object.fromEntries(Object.entries(m).filter(([,v])=>num(v)));if(!Object.keys(m).length)return;
      rows.push({product,name,start:r.start,end:r.end,m,source:source||family,cc:r.currency||'USD',tz:r.tz,family});
    };
    for(const r of BG.latest(db.records||[]).filter(r=>r.brandId===id&&r.complete&&!r.estimated&&r.recordKind!=='estimate'&&r.basis==='period')){
      const m=r.metrics||{},p=r.productId||r.entity.match(/^\d{15,21}(?=\s|$)/)?.[0], name=r.productName||p||r.entity;
      if(r.module==='shop'&&/^전체(?:$| \/ Shop Analytics XLSX)/.test(r.entity))add(r,'@shop','숍 전체',{gmv:m.gmv,orders:m.orders,items:m.items},r.entity.includes('XLSX')?'Shop Analytics XLSX':'Shop Analytics');
      if(r.module==='traffic'&&r.channel==='All'&&(p||r.trafficScope==='shop'))add(r,p||'@shop',p?name:'숍 전체',{impressions:m.impressions,clicks:m.clicks,atc:m.atc,...(p?{gmv:m.gmv}:{})},'Product Traffic');
      if(r.module==='products'&&(p||r.productName))add(r,p||r.productName,name,{gmv:m.gmv,affGmv:m.creatorGmv,orders:m.orders,items:m.items},'Product Analytics');
      if(r.module==='samples'&&(p||r.entity==='전체'))add(r,p||'@shop',name,{shipped:m.shipped},'Sample Analytics');
      if(r.module==='outreach'&&r.entity==='전체')add(r,'@shop','숍 전체',{invited:m.invited,contacted:m.contacted,requested:m.requested,received:m.received,selling:m.selling},'Outreach');
      if(r.module==='affiliate'&&r.entity==='전체')add(r,'@shop','숍 전체',{videos:m.videos,affGmv:m.gmv},'Affiliate Performance');
      if(r.module==='creatorGoals'&&r.goalDashboard){
        const vdate=r.videoAsOf||r.end,sdate=r.sampleAsOf||r.end;
        for(const v of r.goalDashboard.queries?.products?.rows||[]){
          if(!v.pid)continue;
          add({...r,end:sdate},String(v.pid),v.product,{shipped:v.shipped},'Sample Analytics · 목표 제품');
          add({...r,end:r.productVideoAsOf||vdate},String(v.pid),v.product,{videos:v.affiliateVideos},'Affiliate Performance · 목표 제품');
          if(v.target>0 && r.sampleDeadline)goals.push({product:String(v.pid),name:v.product,metric:'shipped',start:r.start,end:r.sampleDeadline,target:v.target,source:r.source});
        }
      }
    }
    return {rows:[...dailyWindows(rows),...rows],goals};
  }
  function actual(rows,g){const candidates=g.metric==='shipped'?[...rows].sort((a,b)=>Number(/sample/i.test(b.family||b.source))-Number(/sample/i.test(a.family||a.source))):rows;return find(candidates,g.metric,r=>r.product===g.product&&r.start===g.start&&r.end<=g.end&&(fields[g.metric][1]!=='money'||(r.cc||'USD')===(g.cc||'USD')));}
  function previous(rows,r,k){
    if(!r)return null;const n=days(r.start,r.end);
    return find(rows,k,x=>x.product===r.product&&x.start===shift(r.start,-n)&&x.end===shift(r.end,-n)&&(x.cc||'USD')===(r.cc||'USD')&&(x.tz||'')===(r.tz||'')&&(x.family||x.source)===(r.family||r.source));
  }
  function change(rows,r,k){
    const prior=previous(rows,r,k);
    if(!prior)return null;
    const before=val(prior,k),now=val(r,k),difference=Math.round((now-before)*1e8)/1e8;
    return {prior,before,difference,relative:before>0?100*difference/before:null};
  }
  globalThis.ShopOps={gmvScope,gmvForPeriod,change,fields,rates,closed,pacificDate,fullMonth,val,find,days,shift,stamp,when,recent,fmt,title,isWeek,is30,isMonth,validate,merge,unique,rowKey,goalKey,legacy,actual,previous};
})();