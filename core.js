/* Pure data rules shared by the UI and tests. No network or dependencies. */
(function(root){
'use strict';
const f=(key,label,unit='number',description='')=>({key,label,unit,description});
const schemas={
 shop:{name:'숍 전체',icon:'◈',desc:'브랜드 전체 매출과 고객의 변화',fields:[f('gmv','숍 GMV','money'),f('orders','주문 수','count'),f('customers','구매 고객 수','count'),f('items','판매 수량','count'),f('visitors','방문자 수','count'),f('refunds','환불 금액','money'),f('creatorGmv','크리에이터 콘텐츠 GMV','money'),f('sellerVideoGmv','셀러 영상 GMV','money'),f('sellerLiveGmv','셀러 LIVE GMV','money'),f('searchGmv','검색 GMV','money'),f('shopTabGmv','숍 탭 GMV','money')],hero:['gmv','orders','customers','aov']},
 ads:{name:'GMV Max',icon:'↗',desc:'집행 규모와 매출 성장을 함께 확인',fields:[f('cost','광고비','money'),f('revenue','귀속 매출','money','유료·자연 주문을 포함할 수 있으며 순증 광고 매출이 아닙니다.'),f('skuOrders','SKU 주문 수','count','숍 Orders와 정의가 달라 합산하지 않습니다.'),f('targetRoi','목표 ROI','ratio'),f('dailyBudget','일 예산','money'),f('impressions','광고 노출 수','count'),f('clicks','광고 클릭 수','count'),f('adConversions','광고 전환 수','count','SKU 주문과 다른 지표입니다. 원본에 있을 때만 입력하세요.')],hero:['cost','revenue','skuOrders','roi']},
 products:{name:'상품',icon:'▦',desc:'상품별 판매 규모와 채널 기여',fields:[f('gmv','상품 GMV','money'),f('orders','상품 주문 수','count'),f('items','판매 수량','count'),f('visitors','상품 방문자','count'),f('creatorGmv','크리에이터 귀속 GMV','money'),f('sellerLiveGmv','셀러 LIVE GMV','money'),f('sellerVideoGmv','셀러 영상 GMV','money'),f('refunds','환불 금액','money')],hero:['gmv','orders','items','aov']},
 creative:{name:'광고 소재',icon:'▤',desc:'상품·Post ID 단위의 판매 기여와 탐색',fields:[f('cost','소재 비용','money','소재 전체 비용이며 Boost 비용과 동일하지 않습니다.'),f('revenue','귀속 매출','money'),f('skuOrders','SKU 주문 수','count'),f('impressions','광고 노출','count'),f('clicks','광고 클릭','count'),f('adConversions','광고 전환 수','count'),f('view2s','2초 시청률','percent'),f('view6s','6초 시청률','percent'),f('completion','완주율','percent')],hero:['cost','revenue','skuOrders','roi']},
 affiliate:{name:'크리에이터',icon:'◎',desc:'콘텐츠 공급과 판매 크리에이터의 성장',fields:[f('gmv','어필리에이트 GMV','money'),f('orders','귀속 주문','count'),f('items','귀속 판매 수량','count'),f('commission','예상 커미션','money'),f('refunds','환불 금액','money'),f('videos','게시 영상 수','count'),f('liveStreams','LIVE 수','count'),f('postedCreators','게시 크리에이터','count'),f('sellingCreators','판매 크리에이터','count'),f('videoGmv','영상 GMV','money'),f('liveGmv','LIVE GMV','money'),f('cardGmv','상품 카드 GMV','money')],hero:['gmv','sellingCreators','videos','commission']},
 samples:{name:'샘플',icon:'□',desc:'샘플 투자와 콘텐츠·판매 연결',fields:[f('shipped','발송 샘플 수','count'),f('contentGmv','샘플 콘텐츠 GMV','money'),f('cogs','예상 샘플 원가','money'),f('shipping','예상 배송비','money'),f('contents','샘플 콘텐츠 수','count'),f('roi45','45일 ROI (원본)','ratio','같은 기간 GMV÷샘플 비용으로 재계산하지 않습니다.'),f('roi90','90일 ROI (원본)','ratio'),f('approvedCohort','코호트 승인 수','count'),f('postedCohort','코호트 게시 수','count'),f('soldCohort','코호트 판매 수','count')],hero:['shipped','contentGmv','contents','roi45']},
 outreach:{name:'아웃리치',icon:'⌁',desc:'접촉 규모와 동일 코호트의 전환',fields:[f('contacted','접촉 크리에이터','count'),f('invited','초대 크리에이터','count'),f('messaged','메시지 크리에이터','count'),f('added','상품 추가 크리에이터','count'),f('requested','샘플 요청 크리에이터','count'),f('received','샘플 수령 크리에이터','count'),f('posted','게시 크리에이터','count'),f('selling','판매 크리에이터','count')],hero:['contacted','added','posted','selling']},
 promotions:{name:'프로모션',icon:'◇',desc:'할인 투자와 주문·객단가의 균형',fields:[f('gmv','프로모션 GMV','money'),f('orders','프로모션 주문','count'),f('discount','할인 금액','money'),f('liveDealGmv','Creator LIVE deal GMV','money'),f('productDiscountGmv','상품 할인 GMV','money'),f('subscriptionGmv','구독 GMV','money'),f('couponGmv','쿠폰 GMV','money')],hero:['gmv','orders','aov','discount']}
};
const derived={roi:f('roi','실적 ROI','ratio','귀속 매출 ÷ 비용'),cpo:f('cpo','SKU 주문당 비용','money','비용 ÷ SKU 주문'),aov:f('aov','객단가','money','GMV ÷ 주문'),ctr:f('ctr','광고 CTR','percent','클릭 ÷ 노출 × 100'),cvr:f('cvr','광고 CVR','percent','광고 전환 수 ÷ 클릭 × 100')};
const uid=()=>globalThis.crypto?.randomUUID?.()||'r-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
const dateValid=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&!isNaN(Date.parse(s))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;
const days=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/86400000)+1;
const key=r=>JSON.stringify([r.brandId,r.module,r.entity,r.start,r.end,r.tz,r.currency,r.basis||'period',r.cohortStart||'',r.cohortEnd||'']);
const latest=records=>{const m=new Map();for(const r of records){const k=key(r),p=m.get(k);if(!p||r.revision>p.revision)m.set(k,r);}return [...m.values()].filter(r=>!r.deleted);};
const divide=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&b>0?a/b:null;
function metric(r,k){if(!r)return null;const m=r.metrics;if(k==='roi')return divide(m.revenue,m.cost);if(k==='cpo')return divide(m.cost,m.skuOrders);if(k==='aov')return divide(m.gmv,m.orders);if(k==='ctr'){let x=divide(m.clicks,m.impressions);return x===null?null:x*100;}if(k==='cvr'){let x=divide(m.adConversions,m.clicks);return x===null?null:x*100;}return Number.isFinite(m[k])?m[k]:null;}
function validateRecord(r,brands){
 if(!r||!schemas[r.module]||!brands.some(b=>b.id===r.brandId))throw Error('기록의 브랜드 또는 메뉴가 올바르지 않습니다.');
 if(typeof r.id!=='string'||!r.id||!Number.isInteger(r.revision)||r.revision<1)throw Error('기록 ID·버전을 확인하세요.');
 if(!dateValid(r.start)||!dateValid(r.end)||r.start>r.end)throw Error('시작일·종료일을 확인하세요.');
 if(typeof r.entity!=='string'||!r.entity.trim()||r.entity.length>160)throw Error('대상 이름은 1~160자입니다.');
 if(typeof r.tz!=='string'||!r.tz.trim()||r.tz.length>80||!/^[A-Z]{3}$/.test(r.currency))throw Error('통화·시간대를 확인하세요.');
 if(typeof r.complete!=='boolean'||typeof r.createdAt!=='string'||isNaN(Date.parse(r.createdAt)))throw Error('기록 상태·생성일이 올바르지 않습니다.');
 if(r.deleted!==undefined&&typeof r.deleted!=='boolean')throw Error('보관 상태 오류');
 if(!['period','cohort','snapshot'].includes(r.basis))throw Error('집계 기준 오류');
 if(r.basis==='cohort'&&(!dateValid(r.cohortStart)||!dateValid(r.cohortEnd)||r.cohortStart>r.cohortEnd))throw Error('코호트 시작·종료일이 필요합니다.');
 if(!r.metrics||typeof r.metrics!=='object'||Array.isArray(r.metrics))throw Error('지표 형식 오류');
 const allowed=schemas[r.module].fields;
 for(const [k,v] of Object.entries(r.metrics)){const field=allowed.find(f=>f.key===k);if(!field)throw Error('알 수 없는 지표: '+k);if(v===null)continue;if(typeof v!=='number'||!Number.isFinite(v)||v<0||v>1e15)throw Error(field.label+': 유효한 0 이상의 수를 입력하세요.');if(field.unit==='count'&&!Number.isInteger(v))throw Error(field.label+': 정수를 입력하세요.');if(field.unit==='percent'&&v>100)throw Error(field.label+': 0~100%를 입력하세요.');}
 if(!Object.values(r.metrics).some(Number.isFinite))throw Error('지표를 하나 이상 입력하세요.');
 for(const k of ['source','note'])if(typeof r[k]!=='string'||r[k].length>5000)throw Error('출처·메모는 5,000자 이하입니다.');
 return r;
}
function validateDB(db){if(!db||db.app!=='brand-growth-hub'||db.schemaVersion!==1||!Array.isArray(db.brands)||!Array.isArray(db.records)||!Array.isArray(db.events))throw Error('Brand Growth 백업 형식이 아닙니다.');if(db.records.length>30000||db.brands.length>100||db.events.length>10000)throw Error('파일의 기록 수가 너무 많습니다.');const ids=new Set();for(const b of db.brands){if(!b||typeof b.id!=='string'||!b.id||ids.has(b.id)||typeof b.name!=='string'||!b.name.trim()||b.name.length>80||!/^[A-Z]{3}$/.test(b.currency)||typeof b.tz!=='string'||!b.tz||typeof b.targetRoi!=='number'||!Number.isFinite(b.targetRoi)||b.targetRoi<0)throw Error('브랜드 형식 오류');ids.add(b.id);}
 const ri=new Set(),revs=new Set();for(const r of db.records){validateRecord(r,db.brands);let k=key(r)+'|'+r.revision;if(ri.has(r.id)||revs.has(k))throw Error('중복 기록 ID 또는 버전');ri.add(r.id);revs.add(k);}
 const ei=new Set();for(const e of db.events){if(!e||typeof e.id!=='string'||ei.has(e.id)||!ids.has(e.brandId)||!dateValid(e.date)||typeof e.entity!=='string'||typeof e.note!=='string'||e.note.length>5000||typeof e.before!=='number'||typeof e.after!=='number'||!Number.isFinite(e.before)||!Number.isFinite(e.after)||e.before<0||e.after<0)throw Error('목표 ROI 변경 기록 형식 오류');ei.add(e.id);}return db;}
function merge(a,b){validateDB(b);const out=JSON.parse(JSON.stringify(a));for(const brand of b.brands){const old=out.brands.find(x=>x.id===brand.id);if(!old)out.brands.push(brand);else if(old.name!==brand.name||old.currency!==brand.currency||old.tz!==brand.tz)throw Error('같은 브랜드 ID의 설정이 다릅니다. 덮어쓰지 않았습니다.');}for(const coll of ['records','events'])for(const row of b[coll]){const old=out[coll].find(x=>x.id===row.id);if(!old)out[coll].push(row);else if(JSON.stringify(old)!==JSON.stringify(row))throw Error('같은 ID의 기록이 충돌합니다. 기존 자료는 유지됩니다.');}if(b.forecastSettings&&typeof b.forecastSettings==='object'&&!Array.isArray(b.forecastSettings))out.forecastSettings={...(out.forecastSettings||{}),...b.forecastSettings};if(Array.isArray(b.unassignedData)){out.unassignedData=out.unassignedData||[];for(const r of b.unassignedData){if(!r||typeof r.id!=='string')throw Error('기간 미확정 자료 ID 오류');const old=out.unassignedData.find(x=>x.id===r.id);if(old&&JSON.stringify(old)!==JSON.stringify(r)){if((r.revision||1)>(old.revision||1))out.unassignedData[out.unassignedData.indexOf(old)]=r;else if((r.revision||1)===(old.revision||1))throw Error('미확정 원본 ID 충돌');}if(!old)out.unassignedData.push(r);}}validateDB(out);return out;}
function previous(r,rs){if(!r?.complete||r.basis!=='period')return null;const n=days(r.start,r.end);return rs.filter(x=>x.id!==r.id&&x.brandId===r.brandId&&x.module===r.module&&x.entity===r.entity&&x.tz===r.tz&&x.currency===r.currency&&x.complete&&x.basis===r.basis&&x.end<r.start&&days(x.start,x.end)===n&&days(x.end,r.start)===2&&r.basis!=='cohort').sort((a,b)=>b.end.localeCompare(a.end))[0]||null;}
function csvParse(text){let rows=[],row=[],cell='',quoted=false;text=text.replace(/^\uFEFF/,'');for(let i=0;i<text.length;i++){let c=text[i];if(c==='"'){if(quoted&&text[i+1]==='"'){cell+='"';i++;}else quoted=!quoted;}else if(c===','&&!quoted){row.push(cell);cell='';}else if((c==='\n'||c==='\r')&&!quoted){if(c==='\r'&&text[i+1]==='\n')i++;row.push(cell);if(row.some(x=>x!==''))rows.push(row);row=[];cell='';}else cell+=c;}if(quoted)throw Error('CSV 따옴표가 닫히지 않았습니다.');row.push(cell);if(row.some(x=>x!==''))rows.push(row);if(!rows.length)return [];let h=rows.shift();if(new Set(h).size!==h.length)throw Error('CSV에 중복 열이 있습니다.');return rows.map(r=>{if(r.length!==h.length)throw Error('CSV 열 수가 일치하지 않습니다.');return Object.fromEntries(h.map((k,i)=>[k.trim(),r[i]]));});}
function csvValue(v){let s=String(v??'');if(/^[=+@\-\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';}
function brandKey(name){return String(name||'').normalize('NFKC').trim().toLowerCase();}
function visibleBrands(brands,db,ops){
 const occupied=new Set([...(db.records||[]),...(db.events||[])].map(row=>row.brandId));
 for(const [id,book] of Object.entries(ops.books||{})){
   if(['rows','tasks','goals','campaigns','withheld','aliases'].some(key=>book[key]?.length))occupied.add(id);
 }
 for(const id of Object.keys(ops.requests||{}))occupied.add(id);
 for(const key of [...Object.keys(ops.states||{}),...Object.keys(ops.flows||{})]){
   try{occupied.add(JSON.parse(key)[0]);}catch{/* Ignore an unrecognized workflow key. */}
 }
 const groups=new Map();
 for(const b of brands){
   const key=JSON.stringify([brandKey(b.name),b.currency||'USD',b.tz||'']);
   if(!groups.has(key))groups.set(key,[]);
   groups.get(key).push(b);
 }
 return [...groups.values()].flatMap(group=>{
   if(group.length===1)return group;
   const used=group.filter(b=>occupied.has(b.id));
   return used.length?used:[group.find(b=>b.name===b.name.toUpperCase())||group[0]];
 });
}
root.BG={brandKey,visibleBrands,schemas,derived,uid,days,key,latest,metric,validateRecord,validateDB,merge,previous,csvParse,csvValue,dateValid};
})(typeof window==='undefined'?globalThis:window);

