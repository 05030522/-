/* Compare equivalent report windows. Missing observations never become zero. */
(() => {
  'use strict';
  const M=ShopOps;
  const metrics=[['gmv','매출'],['videos','영상'],['shipped','샘플'],['invites','초대'],['impressions','노출'],['clicks','클릭']];
  function pair(rows,product,choice,length){
    const metric=choice==='invites'?(product==='@shop'?'invited':'sentInvites'):choice;
    const candidates=rows.filter(r=>r.product===product&&M.days(r.start,r.end)===length&&M.val(r,metric)!==null).sort(M.recent);
    const current=candidates.find(r=>M.previous(rows,r,metric));if(!current)return {metric};
    const prior=M.previous(rows,current,metric),now=M.val(current,metric),before=M.val(prior,metric);
    return {metric,current,prior,now,before,delta:before===null?null:now-before,percent:before>0?100*(now-before)/before:null};
  }
  function html({rows,products,product,choice,length,esc,name}){
    const options=metrics.filter(([k])=>pair(rows,product,k,length).prior);if(!options.some(([k])=>k===choice))choice=options[0]?.[0];
    const result=choice?pair(rows,product,choice,length):{metric:'gmv'};
    const {metric,current,prior,now,before,delta,percent}=result;
    const unit=metric==='gmv'&&current?M.gmvScope(current)+(product==='@shop'?' GMV':''):M.fields[metric][0],cash=current?.cc||'USD';
    const fmt=n=>M.fmt(metric,n,cash),sign=n=>n>0?'+':n<0?'−':'';
    const label=r=>r?M.when(r.start,r.end)+(r.provisional?' · 잠정':''):'';
    const max=Math.max(now||0,before||0,0);
    function bar(r,value,previous){
      const start=current?M.shift(current.start,-length):'',end=current?M.shift(current.end,-length):'';
      return '<div class="bar-line"><div><b>'+(previous?'직전 기간':'선택 기간')+'</b><small>'+esc(r?label(r):previous&&current?M.when(start,end):'기간 자료 필요')+'</small></div><div class="bar-track">'+(r?'<i class="'+(previous?'old':'new')+'" style="width:'+(max?100*value/max:0)+'%"></i>':'')+'</div><strong>'+esc(r?fmt(value):'자료 필요')+'</strong></div>';
    }
    const sub=delta===null?(current?'직전 동일 기간 자료 필요':'선택 기간 자료 필요'):sign(delta)+fmt(Math.abs(delta))+' · '+(percent===null?(now>0?'이전 0에서 발생':'두 기간 모두 0'):sign(percent)+Math.abs(percent).toFixed(1)+'%');
    return '<div class="sectionhead"><div><h2>이전 기간 대비 증감</h2><small>전후 원본이 모두 확인된 최근 '+length+'일과 바로 앞 '+length+'일을 비교합니다.</small></div></div><div class="trendfilters"><label>분석 대상<select id="trend-product"><option value="@shop">숍 전체</option>'+products.map(id=>'<option value="'+esc(id)+'" '+(id===product?'selected':'')+'>'+esc(name(id))+'</option>').join('')+'</select></label><label>비교 단위<select id="trend-length"><option value="7" '+(length===7?'selected':'')+'>주간 · 7일</option><option value="30" '+(length===30?'selected':'')+'>월간 · 30일</option></select></label></div><div class="seg trendchoices">'+options.map(([id,text])=>'<button data-cmd="trend" data-id="'+id+'" aria-pressed="'+(id===choice)+'" class="'+(id===choice?'picked':'')+'">'+text+'</button>').join('')+'</div>'+(options.length?'<div class="trendhead"><b>'+esc(unit)+'</b><span class="'+(delta>0?'gain':delta<0?'loss':'')+'">'+esc(sub)+'</span></div><div class="plot" aria-label="'+esc(unit)+' 기간 비교">'+bar(prior,before,true)+bar(current,now,false)+'</div>'+(current?'<details><summary>비교 기간과 출처</summary><p>'+esc(label(current)+' · '+current.source)+'</p>'+(prior?'<p>'+esc(label(prior)+' · '+prior.source)+'</p>':'')+'</details>':''):'<p class="muted">이 대상의 비교 가능한 기간을 선택해 주세요.</p>');
  }
  globalThis.OpsTrends={pair,html};
})();