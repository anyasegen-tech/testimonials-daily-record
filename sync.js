(()=>{
  const root=document.getElementById('testimonial-analytics'),q=s=>document.querySelector(s),status=q('[data-sync]'),error=q('[data-sync-error]');
  const fieldset=document.createElement('fieldset');fieldset.style.cssText='border:0;padding:0;margin:0;min-width:0';fieldset.disabled=true;const records=root.querySelector('[data-days]');records.before(fieldset);fieldset.append(records);
  let canEdit=false,ready=false,busy=false,pending=new Map(),blocked=new Set(),revisions=new Map(),baseline=new Map();
  const key='testimonials-shared-unsaved-v1';
  const normalize=day=>({date:day.date,civilian:[...day.civilian],army:[...day.army],locations:[...(day.locations||[])]});
  const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  const valid=day=>['civilian','army'].every(c=>day[c][2]<=day[c][1]&&day[c][1]<=day[c][0])&&day.locations.length<=30;
  function message(text,problem=''){status.textContent=text;error.textContent=problem;error.hidden=!problem;q('[data-retry]').hidden=!problem||!canEdit;}
  function backup(){try{if(pending.size)localStorage.setItem(key,JSON.stringify([...pending].map(([date,day])=>({day,revision:revisions.get(date)||0}))));else localStorage.removeItem(key);}catch{}}
  async function call(path,options){const response=await fetch(path,{cache:'no-store',...options});const body=await response.json();if(!response.ok){const problem=new Error(body.error||'Cannot reach shared storage.');problem.status=response.status;throw problem;}return body;}
  async function load(initial=false){
    if(!initial&&(busy||pending.size||document.hidden||root.contains(document.activeElement)))return;
    try{
      const [session,data]=await Promise.all([call('/api/session'),call('/api/records')]);canEdit=session.canEdit;
      q('[data-sign-in]').hidden=canEdit;q('[data-sign-out]').hidden=!canEdit;
      const existing=window.sharedTestimonials.snapshot().days,map=new Map(existing.map(day=>[day.date,{...day,civilian:[0,0,0],army:[0,0,0],locations:[]}]));
      for(const day of data.days)map.set(day.date,normalize(day));
      revisions=new Map(data.days.map(day=>[day.date,day.revision]));baseline=new Map([...map].map(([date,day])=>[date,normalize(day)]));
      let recovered=0;
      if(initial){try{for(const saved of JSON.parse(localStorage.getItem(key)||'[]')){if(!saved.day?.date||!Array.isArray(saved.day.civilian)||!Array.isArray(saved.day.army))continue;const day=normalize(saved.day);if(equal(day,baseline.get(day.date)))continue;pending.set(day.date,day);map.set(day.date,day);if((revisions.get(day.date)||0)!==saved.revision)blocked.add(day.date);recovered++;}}catch{}}
      window.sharedTestimonials.apply({modelContent:{kind:'testimonial-daily-record',version:4,rangeStart:'2026-12-01',days:[...map.values()].sort((a,b)=>a.date.localeCompare(b.date))},privateContent:{scrollTop:root.querySelector('[data-scroll-region]').scrollTop}});
      ready=true;fieldset.disabled=!canEdit;
      if(blocked.size)message('Edits need review','A date changed while you were away. Your unsaved entries are still visible here and backed up on this device. Other dates can still be saved.');
      else{message(canEdit?'All changes saved':'Shared record · View only');if(recovered&&canEdit)flush();}
    }catch(problem){message('Connection unavailable',problem.message);}
  }
  async function flush(){
    if(busy||!canEdit||!ready)return;busy=true;let again=false;
    try{
      for(const [date] of pending){
        if(blocked.has(date))continue;
        const day=pending.get(date);
        if(!valid(day)){message('Check this entry','Posted cannot exceed edited, edited cannot exceed collected, and each day supports up to 30 locations.');continue;}
        message('Saving…');
        try{const result=await call('/api/records',{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify({day,revision:revisions.get(date)||0})});revisions.set(date,result.revision);baseline.set(date,normalize(day));if(equal(pending.get(date),day))pending.delete(date);else again=true;backup();}
        catch(problem){if(problem.status===409){blocked.add(date);message('Edits need review',problem.message);continue;}message('Not saved · Retry available',problem.message);break;}
      }
      if(!pending.size)message('All changes saved');else if(blocked.size)message('Edits need review','Someone else changed a date you edited. Your unsaved entries remain visible and are backed up on this device.');
    }finally{busy=false;if(again)setTimeout(flush,0);}
  }
  window.addEventListener('testimonials-change',event=>{
    if(!ready||!canEdit)return;
    for(const item of event.detail.modelContent.days){const day=normalize(item),previous=baseline.get(day.date)||{date:day.date,civilian:[0,0,0],army:[0,0,0],locations:[]};if(!equal(day,previous))pending.set(day.date,day);else if(!busy)pending.delete(day.date);}
    backup();flush();
  });
  q('[data-retry]').addEventListener('click',()=>ready?flush():load(true));
  window.addEventListener('online',()=>ready?flush():load(true));
  window.addEventListener('beforeunload',event=>{if(pending.size){backup();event.preventDefault();event.returnValue='';}});
  setInterval(()=>ready?load():load(true),8000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)ready?load():load(true);});
  load(true);
})();
