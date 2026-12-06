/* Reports read committed records once. Preview, save and offline attachments share the same file bytes. */
(() => {
  'use strict';
  const app=window.TakeLog;
  const {el,button,field,uid}=app;
  const project=()=>app.getProject();
  const formats={combined:'Facing and Lined',facing:'Facing Pages',lined:'Lined Script',editor:'Editor Log CSV',timecode:'Timecode Log CSV',progress:'Progress',timing:'Timing Report',camera:'Camera Rolls',sound:'Sound Rolls',wild:'Wild Tracks',coverage:'Coverage Sheet',clean:'Clean Script',breakdown:'Scene Breakdown',wrap:'Wrap Report',owed:'Scenes Owed',final:'Final Script'};
  const options={circled:'Circle Takes Only',actions:'Action Notes',dialogue:'Dialogue Changes',body:'Camera Body on Lines',heading:'Share Slate Heading',photos:'Include Rep Photos'};
  const papers=['combined','facing','lined'];
  const defaultOptions={circled:false,actions:true,dialogue:true,body:true,heading:true,photos:false};
  const byId=(rows,id)=>rows.find(row=>row.id===id);
  const escape=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const lineLabel=row=>row?.speaker?row.speaker+': '+row.text:row?.text??'';
  const pad=n=>String(n).padStart(2,'0');
  const clock=ms=>Math.floor(ms/60000)+':'+pad(Math.floor(ms/1000)%60);
  const fileStem=text=>text.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'report';
  const photoSource=value=>/^data:image\/(?:png|jpeg|webp|gif|avif);base64,[A-Za-z0-9+/=]+$/.test(value??'')?value:'';
  const fmtOptions=()=>project().preferences.reports??{};
  function input(value='',type='text'){const node=el('input');node.type=type;node.value=value;return node;}
  function select(rows,value){const node=el('select');for(const [id,label] of rows)node.add(new Option(label,id));node.value=value;return node;}
  function check(name,checked,handler){const control=input('','checkbox');control.checked=Boolean(checked);control.onchange=()=>handler(control.checked);const row=el('label',undefined,'report-check');row.append(control,el('span',name));return row;}
  function reportArea(title,...children){const node=el('section',undefined,'report-section');node.append(el('h3',title),...children);return node;}
  function list(){return el('div',undefined,'se-slab report-list');}
  function reportTitle(source){return source==='script'?'Script Reports':'Production Reports';}
  function defaults(scope){
    const prefs=fmtOptions();
    const source=scope.source==='script'?'script':'production';
    return {source,dayId:source==='production'||scope.dayScoped?scope.dayId??'':'',sceneId:scope.sceneId??'',episodeId:scope.episodeId??'',
      formats:new Set(source==='script'?['combined']:prefs.formats??['combined','editor']),wrap:'',groupId:'',order:prefs.order??'shoot',
      flags:{...defaultOptions,...prefs.flags}};
  }
  function scopeLabel(draft,p=project()){
    const day=byId(p.days,draft.dayId),scene=byId(p.scenes,draft.sceneId),episode=byId(p.episodes,draft.episodeId);
    return [draft.source==='script'?'Script':null,day?day.label+' · '+day.date:draft.source==='production'?'All Shoot Days':null,scene?'Scene '+scene.number:null,episode?.number?'Episode '+episode.number:null].filter(Boolean).join(' · ');
  }

  function open(scope=app.getContext(),existing){
    const p=project(),draft=existing??defaults(scope);
    const content=el('div',undefined,'report-composer');
    const warning=el('p','', 'se-alert');warning.setAttribute('role','alert');
    const bar=el('div',undefined,'report-scope');
    const readout=el('strong',scopeLabel(draft));
    const updateScope=()=>readout.textContent=scopeLabel(draft);
    if(draft.source==='production'){
      const days=select([['','All Shoot Days'],...p.days.map(row=>[row.id,row.label+' · '+row.date])],draft.dayId);days.id='report-day';
      days.onchange=()=>{draft.dayId=days.value;updateScope();};bar.append(field('Shoot Day',days));
    }
    const scene=select([['','All scenes in scope'],...p.scenes.map(row=>[row.id,'Scene '+row.number+' · '+(app.revision(row)?.segments[0].text??'')])],draft.sceneId);
    scene.id='report-scene';scene.onchange=()=>{draft.sceneId=scene.value;updateScope();};bar.append(field('Scene Scope',scene));
    const order=select([['shoot','By Order Shot'],['camera','By Camera Roll'],['episode','By Episode / Scene']],draft.order);order.id='report-order';order.onchange=()=>draft.order=order.value;
    bar.append(field('Log Order',order));content.append(bar,readout);
    const columns=el('div',undefined,'report-columns');
    const left=el('div',undefined,'report-stack'),right=el('div',undefined,'report-stack');
    function toggleFormat(id,title=formats[id]){return check(title,draft.formats.has(id),yes=>yes?draft.formats.add(id):draft.formats.delete(id));}
    function toggles(keys){const grid=el('div',undefined,'report-checks');grid.append(...keys.map(id=>toggleFormat(id)));return grid;}
    if(draft.source==='script'){
      left.append(reportArea('Long / Short Breakdown',toggles(['breakdown','clean'])),reportArea('Lining Options',...['actions','dialogue','body'].map(id=>check(options[id],draft.flags[id],checked=>draft.flags[id]=checked))));
      right.append(reportArea('Scene Reports',toggles(['combined','facing','lined','editor','timecode','coverage']),check(options.circled,draft.flags.circled,checked=>draft.flags.circled=checked)));
    }else{
      const daily=reportArea('Daily Reports',toggles(['progress','editor','timecode']),check(options.circled,draft.flags.circled,checked=>draft.flags.circled=checked),toggles(papers));daily.classList.add('report-daily');
      const styling=el('div',undefined,'report-checks');styling.append(...['actions','dialogue','body','heading','photos'].map(id=>check(options[id],draft.flags[id],checked=>draft.flags[id]=checked)));daily.append(styling,toggles(['coverage']));
      left.append(reportArea('Cumulative',toggleFormat('cumulative','Cumulative Progress Report')),daily);
      const wrap=el('div',undefined,'report-checks');
      for(const id of ['','owed','wrap','final']){
        const radio=input(id,'radio');radio.name='wrap-output';radio.checked=draft.wrap===id;radio.onchange=()=>draft.wrap=id;
        const toggle=el('label',undefined,'report-check');toggle.append(radio,el('span',id?formats[id]:'No wrap output'));wrap.append(toggle);
      }
      const wrapBox=reportArea('Wrap Reports',wrap);wrapBox.classList.add('report-wrap');
      right.append(reportArea('Specialty Reports',toggles(['timing','camera','sound','wild']),button('Saved Reports',()=>saved(draft,()=>open(scope,draft)))),wrapBox);
    }
    columns.append(left,right);content.append(columns,warning);
    function prepare(mode){
      if(!draft.formats.size&&!draft.wrap){warning.textContent='Choose at least one report.';return false;}
      const batch=snapshot(draft);
      if(mode==='email')offlinePreview(batch,()=>open(scope,draft));
      else if(mode==='save')saveBatch(batch,()=>open(scope,draft));
      else preview(batch,()=>open(scope,draft));
      return false;
    }
    app.showDialog({title:reportTitle(draft.source),content,actions:[{label:'Cancel'},{label:'Saved Reports',run:()=>{saved(draft,()=>open(scope,draft));return false;}},{label:'Report Groups',run:()=>{chooseGroup(draft,()=>open(scope,draft));return false;}},{label:'Preview',run:()=>prepare('preview'),primary:true},{label:'Save',run:()=>prepare('save')},{label:'Email',run:()=>prepare('email')}],className:'report-dialog'});
  }

  function filterCommitted(p,draft,allDays=false){
    const days=p.days.filter(day=>allDays||!draft.dayId||day.id===draft.dayId);
    const slates=new Map(p.slates.filter(slate=>days.some(day=>day.id===slate.dayId)).map(row=>[row.id,row]));
    const scenes=new Map(p.scenes.filter(scene=>(!draft.sceneId||scene.id===draft.sceneId)&&(!draft.episodeId||scene.episode===draft.episodeId)).map(row=>[row.id,row]));
    const items=[];
    for(const take of p.takes){
      const scene=scenes.get(take.sceneId),slate=slates.get(take.slateId);
      if(!scene||!slate||draft.flags.circled&&!take.circle)continue;
      const revision=byId(scene.revisions,take.revisionId);
      if(!revision)continue;
      const segments=revision.segments;
      const start=segments.findIndex(row=>row.id===take.startId),end=segments.findIndex(row=>row.id===take.endId);
      if(start<0||end<start)continue;
      const camera=byId(slate.cameras,take.cameraId);
      const photos=p.attachments.filter(row=>row.takeId===take.id&&row.representative&&photoSource(row.dataUrl));
      items.push({take,scene,revision,segments,start,end,slate,camera,photos,day:byId(days,slate.dayId)});
    }
    if(draft.order==='camera')items.sort((a,b)=>String(a.camera?.roll||a.camera?.label||'').localeCompare(String(b.camera?.roll||b.camera?.label||''))||a.take.timecode.localeCompare(b.take.timecode));
    else if(draft.order==='episode')items.sort((a,b)=>a.scene.episode.localeCompare(b.scene.episode)||a.scene.number.localeCompare(b.scene.number,undefined,{numeric:true})||a.take.number-b.take.number);
    return {days,slates,scenes,items};
  }

  function csvValue(value){
    // Quote CSV fields and keep user-entered labels/notes from being executed as spreadsheet formulas.
    let text=String(value??'');
    if(/^[\s\ufeff]*[=+@-]/.test(text))text="'"+text;
    return '"'+text.replaceAll('"','""')+'"';
  }
  const CSV_HEADER=['Shoot Day','Date','Episode','Scene','Revision','Slate','Camera','Camera Body','Camera Roll','Sound Roll','Take','Type','Timecode','Duration (ms)','Circled','Start Segment','Start Text','End Segment','End Text','Note'];
  function logRows(p,rows,kind){
    return rows.map(({day,scene,revision,slate,camera,take,segments,start,end})=>{
      const ep=byId(p.episodes,scene.episode)?.number??'';
      return [day?.label,day?.date,ep,scene.number,revision.label,slate.label,camera?.label,camera?.body,camera?.roll,camera?.sound,pad(take.number),take.type,take.timecode,take.durationMs,take.circle?'YES':'NO',segments[start].id,lineLabel(segments[start]),segments[end].id,lineLabel(segments[end]),kind==='editor'?take.note:''];
    });
  }
  function makeGrid(header,rows){
    return '<table><thead><tr>'+header.map(label=>'<th scope="col">'+escape(label)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(value=>'<td>'+escape(value)+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
  }
  function heading(kind,scope){return '<header class="report-title"><div>'+escape(scope)+'</div><h1>'+escape(formats[kind]??'Cumulative Progress Report')+'</h1></header>';}
  const empty='<p class="paper-empty">No recorded takes match this scope.</p>';
  const pagesCSS=`
  .report-document{background:#fff;color:#161616;font:13px/1.32 Arial,sans-serif;padding:16px;margin:0 auto;max-width:1050px;overflow-wrap:anywhere} .report-title{border-bottom:2px solid #272727;margin-bottom:15px;padding-bottom:6px;font-size:11px;text-transform:uppercase;letter-spacing:.06em} .report-title h1{margin:0;font:700 24px/1.15 Arial,sans-serif;text-transform:none;letter-spacing:normal} .report-document h2{font-size:16px;margin:10px 0 8px} .report-document h3{margin:4px 0;font-size:13px} .report-document p{margin:.3em 0} .report-document table{width:100%;border-collapse:collapse;font-size:11px} .report-document :is(th,td){vertical-align:top;text-align:left;border-bottom:1px solid #aaa;padding:4px} .report-document th{background:#f1f1f1} .report-spread{display:grid;grid-template-columns:1fr 1.12fr;gap:14px;border-bottom:1px solid #aaa;margin-bottom:16px;padding-bottom:12px;break-inside:avoid-page} .report-leaf{min-width:0} .report-faced article{padding:6px 0;border-top:1px solid #bbb;break-inside:avoid} .report-lined .report-line{display:grid;grid-template-columns:repeat(var(--count,1),minmax(13px,22px)) minmax(0,1fr);gap:1px;min-height:33px} .report-lined .report-line.zero{grid-template-columns:minmax(0,1fr)} .report-line-glyph{display:block;position:relative;color:#232323;min-height:100%;text-align:center;font:bold 9px/11px Arial,sans-serif} .report-line-glyph svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible} .report-line-glyph.start{box-shadow:inset 0 1px #333} .report-line-glyph.end{box-shadow:inset 0 -1px #333} .report-line-head{font-size:8px;line-height:1.1} .report-source{margin:0;padding:4px 0;font:12px/1.22 'Courier New',monospace} .report-source strong{display:block;text-align:center} .report-source.dialogue{width:85%;margin:auto} .report-proof-notes{margin:7px 0;padding-left:14px;font-size:10px} .report-proof-notes li+li{margin-top:3px} .report-photo{max-width:100%;max-height:190px;object-fit:contain;display:block;margin:6px 0} .report-caption{font-size:10px} .report-document .paper-empty{color:#555;padding-block:8px} .report-tag{font-size:10px;font-weight:bold} @media(max-width:600px){.report-spread{grid-template-columns:1fr}.report-document{padding:8px}.report-document table{display:block;overflow:auto}} @media print{@page{margin:14mm}body{margin:0} .report-document{padding:0;max-width:none} .report-spread{grid-template-columns:1fr 1.12fr;break-after:page} .report-spread:last-child{break-after:auto} .report-document table{display:table;overflow:visible} .report-document th{-webkit-print-color-adjust:exact;print-color-adjust:exact} }`;

  function recordLabels(item,draft){
    const {slate,camera,take}=item;
    return [draft.flags.heading?slate.label:null,'Take '+pad(take.number),camera?.label?'Camera '+camera.label:null,draft.flags.body?camera?.body:null,take.circle?'Circled':null].filter(Boolean).join(' · ');
  }
  function photographs(item){return item.photos.map(row=>'<img class="report-photo" alt="'+escape(row.name)+'" src="'+escape(photoSource(row.dataUrl))+'"><span class="report-caption">'+escape(row.name)+'</span>').join('');}
  function facingPage(items,draft){
    return '<section class="report-leaf report-faced"><h3>Facing notes</h3>'+items.map(item=>{
      const {take,segments,start,end}=item;
      const notes=Object.entries(take.annotations??{}).filter(([,value])=>/dialogue/i.test(value.kind)?draft.flags.dialogue:draft.flags.actions).map(([segmentId,value])=>'<li>'+escape(value.kind+' · '+(lineLabel(segments.find(row=>row.id===segmentId))??'')+(value.text?' → '+value.text:''))+'</li>').join('');
      return '<article><h3>'+escape(recordLabels(item,draft))+'</h3><p>'+escape(take.timecode+' · '+clock(take.durationMs)+' · '+take.type)+'</p><p>Start: '+escape(lineLabel(segments[start]))+'</p><p>End: '+escape(lineLabel(segments[end]))+'</p>'+(take.note?'<p>'+escape(take.note)+'</p>':'')+(notes?'<ul class="report-proof-notes">'+notes+'</ul>':'')+(draft.flags.photos?photographs(item):'')+'</article>';
    }).join('')+'</section>';
  }
  function glyph(item,index,row){
    if(index<item.start||index>item.end)return '<span></span>';
    const start=index===item.start,end=index===item.end;
    const top=start?8:0,bottom=end?52:60;
    const mark=item.take.marks?.[row.id];
    let path='M10 '+top;
    if(mark==='off')for(let y=top+4;y<bottom-2;y+=4)path+='L'+(y%8?6:14)+' '+y;
    path+='L10 '+bottom;
    if(start)path+=' M5 12L10 8L15 12';
    if(end)path+=' M5 46L10 52L15 46';
    if(mark==='dirty')path+=' M5 27l5 -5 5 5-5 5z';
    const marks=[start?'Start':null,end?'End':null,mark==='off'?'Off-camera':mark==='dirty'?'Dirty':null].filter(Boolean).join(' · ');
    return '<span class="report-line-glyph'+(start?' start':'')+(end?' end':'')+'" aria-label="'+escape(recordLabels(item,{flags:{heading:true}})+(marks?' '+marks:''))+'"><svg viewBox="0 0 20 60" preserveAspectRatio="none" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.3" vector-effect="non-scaling-stroke" d="'+path+'"/></svg></span>';
  }
  function linePage(segments,items,draft,scene,revision){
    const legend=items.map((item,i)=>'<li><strong>'+String.fromCharCode(65+i)+': '+escape(recordLabels(item,draft))+'</strong> · '+escape(lineLabel(segments[item.start]))+' → '+escape(lineLabel(segments[item.end]))+'</li>').join('');
    const lines=segments.map((row,index)=>{
      const changes=scene.changes.filter(change=>change.revisionId===revision.id&&change.segmentId===row.id&&(/dialogue|alternate|omit/i.test(change.kind)&&row.kind==='dialogue'?draft.flags.dialogue:draft.flags.actions)).map(change=>'<small class="report-tag">'+escape(change.kind+(change.text?' · '+change.text:''))+'</small>').join('');
      return '<div class="report-line'+(!items.length?' zero':'')+'">'+items.map(item=>glyph(item,index,row)).join('')+'<div class="report-source '+(row.speaker?'dialogue':'')+'">'+(row.speaker?'<strong>'+escape(row.speaker)+'</strong>':'')+escape(row.text)+changes+'</div></div>';
    }).join('');
    const caps=items.length?'<div class="report-line">'+items.map((_,i)=>'<span class="report-line-head">'+String.fromCharCode(65+i)+'</span>').join('')+'<span></span></div>':'';
    return '<section class="report-leaf report-lined" style="--count:'+items.length+'"><h3>'+(items.length?'Lined screenplay':'Screenplay')+'</h3>'+caps+lines+(legend?'<ol class="report-proof-notes">'+legend+'</ol>':'')+'</section>';
  }
  function spread(kind,data,draft){
    const groups=new Map();
    if(kind==='clean'||kind==='final')for(const scene of data.scenes.values()){
      const revision=byId(scene.revisions,scene.currentRevisionId);
      if(revision)groups.set(scene.id+'/'+revision.id,{scene,revision,segments:revision.segments,items:[]});
    }
    else for(const item of data.items){const key=item.scene.id+'/'+item.revision.id;if(!groups.has(key))groups.set(key,{...item,items:[]});groups.get(key).items.push(item);}
    return [...groups.values()].map(({scene,revision,segments,items})=>{
      const line=linePage(segments,items,draft,scene,revision), face=facingPage(items,draft);
      return '<section><h2>Scene '+escape(scene.number)+' · '+escape(revision.label)+' · p. '+escape(scene.metadata.page||'—')+'</h2><div class="'+(kind==='combined'?'report-spread':'report-sheet')+'">'+(kind==='combined'?face+line:kind==='facing'?face:line)+'</div></section>';
    }).join('')||empty;
  }
  function speciality(kind,p,data){
    if(kind==='coverage')return data.items.map(item=>'<section><h2>Scene '+escape(item.scene.number)+' · '+escape(item.slate.label)+' · Take '+pad(item.take.number)+'</h2><p>'+escape(lineLabel(item.segments[item.start]))+' → '+escape(lineLabel(item.segments[item.end]))+'</p>'+photographs(item)+'</section>').join('')||empty;
    if(kind==='timing')return makeGrid(['Day','Call','First Shot','Meal Out','Meal In','Wrap'],data.days.map(day=>[day.label,day.timings.call,day.timings.firstShot,day.timings.mealOut,day.timings.mealIn,day.timings.wrap]));
    if(kind==='wild')return makeGrid(['Day','Track','Scene','Timecode','Description'],data.days.flatMap(day=>(day.wildTracks??[]).map(row=>[day.label,row.label,byId(p.scenes,row.sceneId)?.number,row.timecode,row.text])));
    if(kind==='camera'||kind==='sound')return makeGrid(['Day','Slate','Camera',kind==='camera'?'Camera Roll':'Sound Roll','Take','Timecode'],data.items.map(item=>[item.day.label,item.slate.label,item.camera?.label,kind==='camera'?item.camera?.roll:item.camera?.sound,pad(item.take.number),item.take.timecode]));
    if(kind==='breakdown')return makeGrid(['Scene','Current Revision','Heading','Script Day','Eighths','ERT (sec)','Slug','Breakdown'],[...data.scenes.values()].map(scene=>{const rev=byId(scene.revisions,scene.currentRevisionId);return [scene.number,rev?.label,rev?.segments[0].text,scene.metadata.chronology,scene.metadata.eighths,scene.metadata.estimatedSeconds,scene.metadata.slug,scene.metadata.breakdown];}));
    if(kind==='owed')return makeGrid(['Scene','Heading','Pages scripted','Pages credited','Owed (eighths)'],[...data.scenes.values()].map(scene=>{
      const credit=scene.credits.filter(row=>row.revisionId===scene.currentRevisionId).reduce((sum,row)=>sum+row.eighths,0);
      return [scene.number,byId(scene.revisions,scene.currentRevisionId)?.segments[0].text,scene.metadata.eighths,credit,Math.max(0,scene.metadata.eighths-credit)];
    }).filter(row=>row[4]>0));
    const progress=makeGrid(['Day','Date','Unit','Scenes','Slates','Clips','Circled','Credit (8ths)','Running time'],data.days.map(day=>{
      const records=data.items.filter(item=>item.day.id===day.id), slates=new Set(records.map(item=>item.slate.id)), scenes=new Set(records.map(item=>item.scene.id));
      const credit=[...data.scenes.values()].reduce((sum,scene)=>sum+scene.credits.filter(row=>row.dayId===day.id).reduce((n,row)=>n+row.eighths,0),0);
      return [day.label,day.date,byId(p.units,day.unit)?.name,scenes.size,slates.size,records.length,records.filter(item=>item.take.circle).length,credit,clock(app.production.shotTime(records,item=>item.take))];
    }));
    const commentary=data.days.map(day=>{
      const notes=(day.notes??[]).filter(note=>!draftScopeMissing(data,note));
      if(!day.weather&&!notes.length)return '';
      return '<section><h2>'+escape(day.label)+'</h2>'+(day.weather?'<p>Weather: '+escape(day.weather)+'</p>':'')+notes.map(note=>'<p>'+escape(note.kind+': '+note.text)+'</p>').join('')+'</section>';
    }).join('');
    return progress+commentary;
  }
  const draftScopeMissing=(data,note)=>note.sceneId&&!data.scenes.has(note.sceneId);

  function snapshot(draft){
    const p=project(), selected=[...draft.formats];if(draft.wrap)selected.push(draft.wrap);
    const daily=filterCommitted(p,draft), batchScope=p.name+' · '+scopeLabel(draft,p);
    const focusScene=byId(p.scenes,draft.sceneId), episode=byId(p.episodes,draft.episodeId);
    const allDaysScope=['All Shoot Days',focusScene?'Scene '+focusScene.number:null,episode?.number?'Episode '+episode.number:null].filter(Boolean).join(' · ');
    const files=selected.map(kind=>{
      const allDays=['cumulative','wrap','owed','final'].includes(kind), data=allDays?filterCommitted(p,draft,true):daily;
      const name=formats[kind]??'Cumulative Progress Report';
      const fileScope=allDays?p.name+' · '+allDaysScope:batchScope;
      const stem=fileStem(p.name+'-'+(allDays?'all-days':byId(p.days,draft.dayId)?.label??'script')+'-'+(draft.sceneId?'scene-'+byId(p.scenes,draft.sceneId)?.number+'-':'')+name);
      if(kind==='editor'||kind==='timecode'){
        const rows=logRows(p,data.items,kind);
        const csv='\ufeff'+[CSV_HEADER,...rows].map(row=>row.map(csvValue).join(',')).join('\r\n')+'\r\n';
        return {name,filename:stem+'.csv',mime:'text/csv;charset=utf-8',bytes:csv,preview:heading(kind,fileScope)+(rows.length?makeGrid(CSV_HEADER,rows):empty)};
      }
      const printable=heading(kind,fileScope)+(['combined','facing','lined','clean','final'].includes(kind)?spread(kind,data,draft):speciality(kind,p,data));
      return {name,filename:stem+'.html',mime:'text/html;charset=utf-8',bytes:'<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+escape(name)+'</title><style>'+pagesCSS+'</style><body><main class="report-document">'+printable+'</main></body></html>'};
    });
    return { id:uid('report'),title:batchScope,dayId:draft.dayId||null,sceneId:draft.sceneId||null,createdAt:new Date().toISOString(),files,crewIds:[...(byId(p.reportGroups,draft.groupId)?.crewIds??[])], takeCount:daily.items.length };
  }

  function attachFile(file){app.download(file.filename,new Blob([file.bytes],{type:file.mime}));}
  function storeBatch(batch){
    if(!project().savedReports.some(row=>row.id===batch.id)){project().savedReports.push(batch);app.save();}
    app.notify('Saved report set · '+batch.files.length+' files');
  }
  function documentToPreview(file){
    const template=el('template');
    template.innerHTML=file.preview?'<main class="report-document">'+file.preview+'</main>':file.bytes;
    const body=template.content.querySelector('main.report-document');
    const tags=new Set('main header h1 h2 h3 div p ul ol li small strong section article table thead tbody tr th td img span svg path'.split(' '));
    const attrs=new Set('class scope alt aria-label aria-hidden viewBox preserveAspectRatio fill stroke stroke-width vector-effect d'.split(' '));
    for(const node of body?.querySelectorAll('*')??[]){
      if(!tags.has(node.localName)){node.remove();continue;}
      for(const attribute of [...node.attributes]){
        if(attrs.has(attribute.name) || attribute.name==='style'&&/^--count:\d+$/.test(attribute.value) || node.localName==='img'&&attribute.name==='src'&&photoSource(attribute.value))continue;
        node.removeAttribute(attribute.name);
      }
    }
    const documentView=el('div');
    const paper=el('div',undefined,'report-document');
    if(body)paper.append(...body.childNodes);else paper.append(el('p','Report has no previewable content.'));
    documentView.append(el('style',pagesCSS),paper);
    return documentView;
  }
  function preview(batch,back){
    const content=el('div',undefined,'report-preview');
    const files=select(batch.files.map((file,i)=>[String(i),file.name+' · '+file.filename.split('.').at(-1).toUpperCase()]),'0');files.id='report-preview-file';
    const canvas=el('div',undefined,'report-preview-frame');
    const paint=()=>canvas.replaceChildren(documentToPreview(batch.files[Number(files.value)]));files.onchange=paint;
    content.append(el('p',batch.title),field('Attachment',files),canvas);paint();
    app.showDialog({title:'Preview · '+batch.takeCount+' recorded '+(batch.takeCount===1?'take':'takes'),content,actions:[{label:'Back',run:()=>{back();return false;}},{label:'Email',run:()=>{offlinePreview(batch,()=>preview(batch,back));return false;}},{label:'Save',primary:true,run:()=>{storeBatch(batch);attachFile(batch.files[Number(files.value)]);return false;}}],className:'report-dialog report-preview-dialog'});
  }
  function saveBatch(batch,back){
    storeBatch(batch);
    if(batch.files.length===1)attachFile(batch.files[0]);
    attachmentsDialog('Saved Report Files',batch,back,'Use Download for each saved attachment. These files are the saved report snapshot.');
  }
  function offlinePreview(batch,back){
    const names=batch.crewIds.map(id=>byId(project().participants,id)?.name).filter(Boolean);
    attachmentsDialog('Email · Offline',batch,back,'Nothing was sent. Download these exact attachments for manual handoff.'+(names.length?' Prepared for: '+names.join(', ')+'.':''));
  }
  function attachmentsDialog(title,batch,back,copy){
    const content=el('div',undefined,'se-form');content.append(el('p',copy),el('p',batch.title));
    const rows=list();
    for(const file of batch.files){const item=el('div',undefined,'report-file-row');item.append(el('span',file.filename),button('Download',()=>attachFile(file)));rows.append(item);}
    content.append(rows);
    app.showDialog({title,content,actions:[{label:'Back',run:()=>{back();return false;}},{label:'Preview',run:()=>{preview(batch,()=>attachmentsDialog(title,batch,back,copy));return false;}},{label:'Done'}],className:'report-dialog'});
  }
  function saved(scope={},back){
    const rows=list(), saved=project().savedReports.filter(row=>!scope.dayId||row.dayId===scope.dayId||!row.dayId);
    for(const batch of saved.slice().reverse()){
      const item=el('div',undefined,'report-file-row');const name=el('div');name.append(el('strong',batch.title),el('p',batch.files.length+' file'+(batch.files.length===1?'':'s')+' · '+batch.createdAt.slice(0,10)));
      item.append(name,button('Reopen',()=>preview(batch,()=>app.reports.saved(scope,back))),button('Files',()=>attachmentsDialog('Saved Report Files',batch,()=>app.reports.saved(scope,back),'Download files from the saved snapshot.')));rows.append(item);
    }
    if(!saved.length)rows.append(el('p','No report files saved in this scope.','prod-empty'));
    const actions=back?[{label:'Back',run:()=>{back();return false;}}]:[{label:'Done'}];
    app.showDialog({title:'Saved Reports',content:rows,actions,className:'report-dialog'});
  }
  function chooseGroup(draft,back){
    const rows=list();
    for(const group of project().reportGroups)rows.append(button(group.title,()=>{
      draft.groupId=group.id;draft.formats=new Set(group.formats);back();
    }));
    if(!rows.childElementCount)rows.append(el('p','No report groups. Create one to reuse attachment choices and crew recipients.','prod-empty'));
    app.showDialog({title:'Report Groups',content:rows,actions:[{label:'Back',run:()=>{back();return false;}},{label:'Add Group',primary:true,run:()=>{groupEditor(undefined,()=>chooseGroup(draft,back));return false;}}]});
  }
  function groupEditor(group,back){
    const p=project(), content=el('div',undefined,'se-form');
    const title=input(group?.title??'');title.autofocus=true;
    const description=el('textarea',group?.description??'');
    const selected=new Set(group?.formats??['combined','editor']), crew=new Set(group?.crewIds??[]);
    const columns=el('div',undefined,'report-columns');const flags=list(), people=list();
    for(const id of ['combined','facing','lined','editor','timecode','coverage','progress','timing'])flags.append(check(formats[id],selected.has(id),on=>on?selected.add(id):selected.delete(id)));
    for(const row of p.participants)people.append(check(row.name+' · '+row.title,crew.has(row.id),on=>on?crew.add(row.id):crew.delete(row.id)));
    if(!people.childElementCount)people.append(el('p','No participants in this project.','prod-empty'));
    columns.append(reportArea('Reports',flags),reportArea('Production / Crew',people));content.append(field('Title',title),field('Description',description),columns);
    title.oninput=()=>title.setCustomValidity('');
    app.showDialog({title:'Add / Edit Production Report Group',content,actions:[{label:'Cancel',run:()=>{back();return false;}},{label:'Save Group',primary:true,run:()=>{
      const value=title.value.trim();if(!value||!selected.size||p.reportGroups.some(row=>row!==group&&row.title===value)){title.setCustomValidity('Enter a unique group title and select attachments.');title.reportValidity();title.focus();return false;}
      const entry=group??{id:uid('group')};Object.assign(entry,{title:value,description:description.value.trim(),formats:[...selected],crewIds:[...crew]});if(!group)p.reportGroups.push(entry);
      app.save();back();return false;
    }}],className:'report-dialog'});
  }

  function configure(pending){
    const p=project();
    const draft=pending??structuredClone(fmtOptions());draft.formats??=['combined','editor'];draft.flags??={...defaultOptions};
    const pane=el('div',undefined,'report-preferences');
    const groups=list();
    for(const row of p.reportGroups)groups.append(button(row.title,()=>groupEditor(row,()=>configure(draft))));
    if(!groups.childElementCount)groups.append(el('p','No report groups.','prod-empty'));
    const attachments=list();
    attachments.append(button('Facing and/or Lined Pages Report Settings',()=>{
      const choices=list(), selected=new Set(draft.formats);
      for(const id of papers)choices.append(check(formats[id],selected.has(id),on=>on?selected.add(id):selected.delete(id)));
      app.showDialog({title:'Facing and/or Lined Pages Report Settings',content:choices,actions:[{label:'Cancel',run:()=>{configure(draft);return false;}},{label:'Done',primary:true,run:()=>{draft.formats=[...selected];configure(draft);return false;}}]});
    }));
    for(const id of ['editor','timecode'])attachments.append(check(formats[id],draft.formats.includes(id),yes=>draft.formats= yes?[...new Set([...draft.formats,id])]:draft.formats.filter(key=>key!==id)));
    const section=el('div',undefined,'report-stack');section.append(reportArea('Report Groups',groups,button('Add',()=>groupEditor(undefined,()=>configure(draft)))),reportArea('Report Customization',attachments));
    const flags=reportArea('Production Report Preferences',...Object.keys(options).map(id=>check(options[id],draft.flags[id],on=>draft.flags[id]=on)));
    const order=select([['shoot','By Order Shot'],['camera','By Camera Roll'],['episode','By Episode / Scene']],draft.order??'shoot');order.onchange=()=>draft.order=order.value;flags.append(field('Default Log Order',order));
    const choices=list();choices.append(el('p','Paper: '+p.preferences.paper,'prod-empty'),el('p','Script layout: '+p.preferences.layout,'prod-empty'),el('p','Frame rate: '+p.preferences.fps+' fps','prod-empty'),el('p','Photo attachments: local file import','prod-empty'));
    pane.append(section,flags,reportArea('Project Pick Lists',choices,el('p','Report settings affect only this production. Native account, remote pick-list sync, and delivery are not connected.','report-small')));
    app.showDialog({title:'Production Preferences',content:pane,actions:[{label:'Cancel'},{label:'Done',primary:true,run:()=>{p.preferences.reports=draft;app.save();}}],className:'report-dialog'});
  }

  app.reports={open,configure,saved};
})();
