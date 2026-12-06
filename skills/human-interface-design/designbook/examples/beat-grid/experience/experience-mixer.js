(() => {
  'use strict';

  const id = name => document.getElementById(name);
  const html = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[c]);
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const keys = object => Object.keys(object);
  const getModel = () => window.BeatMixModel;
  const trackFor = (project, key) => project.tracks.find(track => track.id === key);
  const virtual = key => ({id:key, volume:key === 'stereo' ? 1 : .72, pan:0});
  const isBus = key => Object.hasOwn(getModel().returns, key);
  const patchTitles = {warehouse:'Warehouse Kit', 'cr-78':'CR-78', sub:'Sub Bass', keys:'Soft Keys', glass:'Glass Air', pulse:'Pulse Lead'};
  const synthDefaults = {sub:[370,2.4,6,'sawtooth'], keys:[3200,.7,5,'triangle'], glass:[1900,.7,110,'triangle'], pulse:[1800,.7,12,'square']};
  const fxParams = {
    eq:[['low','Low Shelf',-18,18,.5,'dB'],['mid','Mid Gain',-18,18,.5,'dB'],['frequency','Mid Frequency',80,8200,10,'Hz'],['q','Q',.2,8,.1,''],['high','High Shelf',-18,18,.5,'dB']],
    compressor:[['threshold','Threshold',-60,0,1,'dB'],['ratio','Ratio',1,20,.5,':1'],['attack','Attack',1,150,1,'ms'],['release','Release',15,800,1,'ms'],['makeup','Makeup Gain',0,18,.5,'dB']],
    delay:[['time','Delay Time',25,1500,1,'ms'],['feedback','Feedback',0,85,1,'%'],['mix','Mix',0,100,1,'%']],
    reverb:[['mix','Mix',0,100,1,'%']], gain:[['gain','Gain',-24,18,.5,'dB']]
  };
  const instrumentFields = [ ['cutoff','Cutoff',80,12000,10,'Hz'], ['resonance','Resonance',.2,12,.1,'Q'], ['attack','Attack',1,250,1,'ms'], ['detune','Detune',-50,50,1,'ct'] ];
  const tuneField = ['tune','Tune',-12,12,1,'st'];
  const EQ_HZ = Float32Array.from({length:129}, (_, index) => 20 * 1000 ** (index / 128));
  const db = value => value > 0 ? (20 * Math.log10(value)).toFixed(1) : '−∞';
  const dbFraction = value => value > 0 ? clamp((20 * Math.log10(value) + 60) / 60, 0, 1) : 0;
  const panText = value => Math.round(value * 63) || 0;
  const stripNames = {master:'Master',stereo:'Stereo Out',bus1:'Room',bus2:'Delay'};
  const toggle = (on) => `aria-pressed="${Boolean(on)}"`;
  const state = {view:'tracks', types:new Set(['drums','instrument','audio','aux','output']), send:'', compact:false,
    regionOpen:false, trackOpen:false, smartTab:'controls', smartInspect:false, plugin:null, float:false};
  const peak = new Map();
  const meters = new Map();
  let app;
  let layer;
  let mounted = false;
  let keysInUse;
  let knobDrag;
  let graphDrag;
  let windowDrag;
  let activeProject;
  const positions = new Map();

  function channel(key, project = app.project) {
    if (key === 'master') return {...virtual(key), volume:project.master, name:'Master', kind:'master'};
    if (key === 'stereo') return {...virtual(key), ...project.output, name:'Stereo Out', kind:'output'};
    if (isBus(key)) return {...virtual(key), ...project.auxes?.[key], name:stripNames[key], kind:'aux'};
    return trackFor(project,key);
  }

  function target(project, key, edit) {
    if (key === 'master') { const value = {volume:project.master}; edit(value); project.master = value.volume; return; }
    if (key === 'stereo') { edit(project.output ??= {}); return; }
    if (isBus(key)) { edit((project.auxes ??= {})[key] ??= {}); return; }
    const track = trackFor(project,key);
    if (track) edit(track);
  }

  function modify(key, label, edit) {
    app.audio.draftMix(key, null);
    app.edit(label, project => target(project,key,edit));
    renderDialogs();
  }

  function modelValue(track, field, index) {
    if (field.startsWith('sends.')) return track.sends?.[field.slice(6)] ?? 0;
    if (field.startsWith('fx.')) {
      const entry = track.inserts?.[index];
      return entry?.params?.[field.slice(3)] ?? getModel().effects[entry?.type ?? 'eq'].params[field.slice(3)];
    }
    if (field.startsWith('instrument.')) {
      const control = field.slice(11);
      const [cutoff,resonance,attack,wave] = synthDefaults[track.patch] ?? synthDefaults.keys;
      return track.instrument?.[control] ?? {cutoff,resonance,attack,wave,detune:0,tune:0}[control];
    }
    return track[field] ?? (field === 'output' ? 'stereo' : 0);
  }

  function controlPatch(track, field, index, value) {
    if (field.startsWith('sends.')) return {sends:{...track.sends,[field.slice(6)]:value}};
    if (field.startsWith('instrument.')) return {instrument:{...track.instrument,[field.slice(11)]:value}};
    if (field.startsWith('fx.')) {
      const effects = [...(track.inserts ?? [])];
      const previous = effects[index] ?? {type:'eq'};
      effects[index] = {...previous, params:{...previous.params,[field.slice(3)]:value}};
      return {inserts:effects};
    }
    return {[field]:value};
  }

  function options(values, selected) {
    return values.map(([value,label]) => `<option value="${html(value)}" ${String(value) === String(selected) ? 'selected' : ''}>${html(label)}</option>`).join('');
  }

  function controlData(key, field, index = '') {
    return `data-mix-field="${html(field)}" data-mix-key="${html(key)}" data-mix-index="${index}" data-mix-focus="${html(`${key}/${field}/${index}`)}"`;
  }

  function select(key, field, values, selected, label, css = '', index = '') {
    return `<select ${controlData(key,field,index)} class="${css}" aria-label="${html(label)}" title="${html(label)}">${options(values,selected)}</select>`;
  }

  function range(track, spec, presentation, index = '') {
    const [field,label,min,max,step,unit] = spec;
    const value = modelValue(track,field,+index);
    const title = `${track.name} ${label}`;
    const shown = displayValue(field, value, unit);
    const style = `--mx-turn:${-135 + 270 * (value-min)/(max-min)}deg`;
    return `<label class="mx-control mx-${presentation}" style="${style}"><span class="mx-caption">${html(label)}</span>` +
      `<span class="mx-control-body"><i aria-hidden="true"></i><input type="range" ${controlData(track.id,field,index)} aria-label="${html(title)}" aria-valuetext="${html(shown)}" min="${min}" max="${max}" step="${step}" value="${value}" data-mix-unit="${html(unit)}"></span>` +
      `<output>${html(shown)}</output></label>`;
  }

  function displayValue(field,value,unit) {
    if (field === 'pan') return String(panText(value));
    if (field === 'volume' || field.startsWith('sends.')) return `${db(value)} dB`;
    return `${value}${unit ? ` ${unit}` : ''}`;
  }

  function trigger(action, key, text, label, extra = '') {
    return `<button type="button" data-mix-act="${action}" data-mix-key="${html(key)}" data-mix-focus="${html(`${action}/${key}/${label}`)}" aria-label="${html(label)}" title="${html(label)}" ${extra}>${html(text)}</button>`;
  }

  function glyph(track) {
    const shape = track.kind === 'drums' ? '<ellipse cx="11" cy="10" rx="7" ry="5"/><path d="M4 10v5m14-5v5M4 13l-2 5m16-5 2 5M2 4h6m8 0h6M5 4v4m14-4v4"/>' :
      track.kind === 'instrument' ? '<rect x="3" y="5" width="16" height="12" rx="2"/><path d="M7 5v12m4-12v12m4-12v12M7 6v5m8-5v5"/>' :
      track.kind === 'aux' ? '<path d="M3 5h14v12H3zM8 7h3l4 4-4 4H8m-3-4h9"/>' : '<path d="M2 11h3l2-5 3 10 3-11 3 9 2-3h3"/>';
    return `<svg viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">${shape}</svg>`;
  }

  function eqPath(spec, left, top, width, height) {
    const gain = spec && !spec.bypass ? app.audio.eqResponse(spec.params, EQ_HZ) : null;
    if (!gain) return `M${left},${top+height/2}h${width}`;
    return Array.from(EQ_HZ, (_, index) => `${index ? 'L' : 'M'}${(left + index * width / (EQ_HZ.length-1)).toFixed(2)},${(top + height/2 - clamp(Number.isFinite(gain[index])?gain[index]:0,-24,24)*height/48).toFixed(2)}`).join('');
  }

  function eqThumbnail(track) {
    const slot = track.inserts?.find(entry => entry.type === 'eq');
    return `<button class="mx-eq-preview" data-mix-act="eq-open" data-mix-key="${html(track.id)}" aria-label="Open Channel EQ for ${html(track.name)}"><svg viewBox="0 0 76 26" aria-hidden="true"><path d="${eqPath(slot,1,0,74,26)}"/></svg></button>`;
  }

  function meter(track) {
    return `<div class="mx-meter" data-mix-meter="${html(track.id)}" aria-label="${html(track.name)} stereo meter"><span class="mx-scale" aria-hidden="true">0<br>6<br>12<br>24<br>60</span><div class="mx-bars"><i><em></em></i><i><em></em></i></div></div>`;
  }

  function insertSlots(track) {
    const {effects} = getModel();
    const entries = track.inserts ?? [];
    return entries.map((effect,index) => `<div class="mx-slot is-effect ${effect.bypass ? 'is-bypassed' : ''}">` +
      trigger('effect-bypass',track.id,'⏻',`${effect.bypass ? 'Enable' : 'Bypass'} ${effects[effect.type].name} on ${track.name}`,`data-mix-index="${index}" ${toggle(!effect.bypass)}`) +
      trigger('effect-open',track.id,effects[effect.type].name,`Open ${effects[effect.type].name} on ${track.name}`,`data-mix-index="${index}"`) +
      select(track.id,'replace', [['keep','▾'],...keys(effects).map(type=>[type,effects[type].name]),['up','Move Up'],['down','Move Down'],['remove','No Plug-in']], 'keep', `Plug-in slot ${index+1} on ${track.name}`, 'mx-slot-menu', index) + '</div>').join('') +
      (entries.length < 4 ? `<div class="mx-slot">${select(track.id,'add', [['','Audio FX'],...keys(effects).map(type=>[type,effects[type].name])], '', `Add Audio FX to ${track.name}`, 'mx-slot-add')}</div>` : '');
  }

  function strip(track, selected = false, inspector = false) {
    const {returns} = getModel();
    const master = track.kind === 'master';
    const aux = track.kind === 'aux';
    const source = !master && !aux && track.kind !== 'output';
    const wideFX = !master;
    const color = track.color ?? (aux ? '#9b890c' : master ? '#7743a5' : '#a73278');
    const faderField = state.send && source && !inspector ? `sends.${state.send}` : 'volume';
    const faderLabel = faderField === 'volume' ? 'Volume' : `${returns[state.send].name} Send`;
    const name = source ? trigger('focus',track.id,track.name,`Select ${track.name}`,toggle(selected)) : `<span>${html(track.name)}</span>`;
    return `<section class="mx-strip ${selected ? 'is-selected' : ''} ${master ? 'is-master' : ''}" style="--mx-track:${html(color)}" aria-label="${html(track.name)} channel strip">` +
      `<div class="mx-route">` + (wideFX ? `<div class="mx-setting">${source && track.kind !== 'audio' ? trigger('instrument',track.id,patchTitles[track.patch] ?? 'Instrument',`Open instrument on ${track.name}`) : `<span>${aux ? 'Aux' : 'Setting'}</span>`}</div>${eqThumbnail(track)}` : '') +
      (source ? `<div class="mx-input ${track.kind !== 'audio' ? 'is-instrument' : ''}">${track.kind === 'audio' ? '<span>Audio Regions</span>' : trigger('instrument',track.id,track.kind === 'drums' ? 'Drum Kit' : 'Synth',`Open ${track.name} instrument`)}</div>` : aux ? `<div class="mx-input">Bus ${track.id === 'bus1' ? '1' : '2'}</div>` : '') +
      (wideFX ? `<div class="mx-inserts">${insertSlots(track)}</div>` : '') +
      (source ? `<div class="mx-sends">${keys(returns).map(bus => `<div class="mx-send">${trigger('send',`${track.id}|${bus}`,returns[bus].name,`Edit ${returns[bus].name} send for ${track.name}`,`class="${track.sends?.[bus] ? 'is-sending' : ''}"`)}${range(track,[`sends.${bus}`,`${returns[bus].name} Send`,0,1,.01,'dB'],'send-level')}</div>`).join('')}</div>` : '') +
      (source ? select(track.id,'output',[['stereo','Stereo Out'],['bus1','Bus 1 · Room'],['bus2','Bus 2 · Delay'],['none','No Output']],track.output ?? 'stereo',`Output destination for ${track.name}`,'mx-output') : !master ? '<div class="mx-output">'+(aux ? 'Stereo Out' : 'Master')+'</div>' : '') +
      `</div><div class="mx-performance">` +
      `<div class="mx-channel-icon">${glyph(track)}</div>` +
      (!master ? range(track,['pan','Pan',-1,1,.015625,''],'pan') : '<div class="mx-pan-spacer"></div>') +
      `<div class="mx-values"><span data-mix-level="${html(faderField)}">${html(db(modelValue(track,faderField)))}</span>${trigger('reset-peak',track.id,'−∞',`Reset ${track.name} peak`, `class="mx-peak" data-mix-peak="${html(track.id)}"`)}</div>` +
      `<div class="mx-fader-bank">${range(track,[faderField,faderLabel,0,1,.005,'dB'],'fader')}${meter(track)}</div>` +
      `<div class="mx-buttons">` + (!master ? trigger('mute',track.id,'M',`Mute ${track.name}`,toggle(track.mute)) : '') +
      (source ? trigger('solo',track.id,'S',`Solo ${track.name}`,toggle(track.solo)) : track.id === 'stereo' ? trigger('bounce',track.id,'Bnc','Bounce Stereo Out') : '') + `</div></div><div class="mx-strip-name">${name}</div></section>`;
  }

  function bankTracks() {
    const chosen = app.track();
    let list = state.view === 'single' ? (chosen ? [chosen] : []) : app.project.tracks;
    if (state.view === 'all') list = [...list, channel('bus1'),channel('bus2')];
    else if (state.view === 'single' && chosen) list = [...list,...keys(getModel().returns).filter(bus=>(chosen.sends?.[bus] ?? 0) || chosen.output === bus).map(bus=>channel(bus))];
    return [...list,channel('stereo'),channel('master')].filter(track=>state.types.has(track.kind === 'master' ? 'output' : track.kind));
  }

  function bank() {
    const tabs = ['single','tracks','all'];
    const types = [['audio','Audio'],['instrument','Inst'],['drums','Drums'],['aux','Aux'],['output','Output']];
    const selected = app.track();
    return `<div class="mx-mixer ${state.compact ? 'is-compact' : ''}"><header class="mx-toolbar"><div class="mx-views">${tabs.map(tab=>trigger('view',tab,tab[0].toUpperCase()+tab.slice(1),`${tab} Mixer view`,toggle(state.view===tab))).join('')}</div>` +
      `<label class="mx-sends-on">Sends on Faders <select data-mix-action="fader-send" aria-label="Sends on Faders">${options([['','Off'],['bus1','Bus 1 · Room'],['bus2','Bus 2 · Delay']],state.send)}</select></label>` +
      `<div class="mx-filters">${types.map(([kind,label])=>trigger('filter',kind,label,`Show ${label} channels`,toggle(state.types.has(kind)))).join('')}</div>${trigger('compact','bank',state.compact?'▥':'▤','Show routing rows',toggle(!state.compact))}</header>` +
      `<div class="mx-bank"><aside class="mx-bank-labels" aria-hidden="true"><span>Setting</span><span>EQ</span><span>Input</span><span>Audio FX</span><span>Sends</span><span>Output</span></aside>${bankTracks().map(track=>strip(track,track.id===selected?.id)).join('')}</div></div>`;
  }

  function inspectorField(scope, key, field, label, value, spec = {}) {
    const data = `data-mix-inspect="${scope}" data-mix-key="${html(key)}" data-mix-field="${field}" data-mix-focus="${html(`${scope}/${key}/${field}`)}" aria-label="${html(label)}"`;
    const {type = 'number', min, max, step = 1, values, unit = ''} = spec;
    const input = values ? `<select ${data}>${options(values,value)}</select>` : `<input type="${type}" value="${html(value)}" ${type === 'number' ? `min="${min}" max="${max}" step="${step}"` : ''} ${data}>`;
    return `<label class="mx-property"><span>${html(label)}</span>${input}${unit ? `<small>${html(unit)}</small>` : ''}</label>`;
  }

  function inspector() {
    const region = app.region();
    const track = app.track();
    const regionControl = region ? (field,label,value,spec) => inspectorField('region',region.id,field,label,value,spec) : null;
    const trackControl = track ? (field,label,value,spec) => inspectorField('track',track.id,field,label,value,spec) : null;
    const heading = (kind,name,expanded) => trigger('disclosure',kind,`${kind}: ${name}`,`${kind} inspector`, `class="mx-disclosure" aria-expanded="${expanded}"`);
    let regionPanel = '';
    let trackPanel = '';
    if (state.regionOpen) regionPanel = `<div class="mx-properties">${region ?
      regionControl('name','Name',region.name,{type:'text'}) +
      (region.kind === 'audio' ? regionControl('gainDb','Gain',region.gainDb ?? 0,{min:-36,max:18,step:.5,unit:'dB'}) +
        regionControl('fadeIn','Fade In',region.fadeIn ?? 0,{min:0,max:region.length,step:.25}) + regionControl('fadeOut','Fade Out',region.fadeOut ?? 0,{min:0,max:region.length,step:.25}) :
        regionControl('transpose','Transpose',region.transpose ?? 0,{min:-24,max:24,unit:'st'}) + regionControl('velocityOffset','Velocity Offset',region.velocityOffset ?? 0,{min:-63,max:63}) +
        (region.kind === 'midi' ? regionControl('quantize','Quantize',region.quantize ?? 0,{values:[[0,'Off'],[.5,'1/32'],[1,'1/16'],[2,'1/8'],[4,'1/4']]}) : '')) +
      trigger('region-mute',region.id,region.muted?'Muted':'Mute Region','Mute selected region',toggle(region.muted)) : '<div class="mx-empty">No region selected</div>'}</div>`;
    if (state.trackOpen && track) trackPanel = `<div class="mx-properties">${trackControl('name','Name',track.name,{type:'text'})}${trackControl('color','Color',track.color ?? '#6696b8',{type:'color'})}` +
      (track.kind !== 'audio' ? trackControl('transpose','Transpose',track.transpose ?? 0,{min:-24,max:24,unit:'st'}) + trackControl('velocityOffset','Velocity Offset',track.velocityOffset ?? 0,{min:-63,max:63}) : '') +
      `${trackControl('delayMs','Delay',track.delayMs ?? 0,{min:-100,max:100,unit:'ms'})}</div>`;
    return `${heading('Region',region?.name ?? 'No Selection',state.regionOpen)}${regionPanel}${heading('Track',track?.name ?? 'No Track',state.trackOpen)}${trackPanel}` +
      (track ? `<div class="mx-inspector-strips">${strip(track,true,true)}${strip(channel(track.output === 'bus1' || track.output === 'bus2' ? track.output : 'stereo'),false,true)}</div>` : '');
  }

  function eqGraph(track, entry, slot, active = entry) {
    const settings = {...getModel().effects.eq.params,...entry?.params};
    const left = 33, width = 590, top = 20, height = 148;
    const marks = [20,40,80,160,320,640,1000,2000,5000,10000,20000];
    const x = hz => left + width * Math.log(hz/20)/Math.log(1000);
    const y = gain => top + height/2 - gain * height/48;
    return `<div class="mx-eq-zone" data-mix-eq="${html(track.id)}" data-mix-slot="${slot}"><svg class="mx-eq-graph" viewBox="0 0 650 192" aria-label="Channel EQ frequency response">` +
      marks.map(hz=>`<path class="mx-gridline" d="M${x(hz)},20V168"/><text x="${x(hz)}" y="184" text-anchor="middle">${hz < 1000 ? hz : hz/1000+'k'}</text>`).join('') +
      [-24,-12,0,12,24].map(d=>`<path class="mx-gridline ${d===0?'is-zero':''}" d="M32,${y(d)}H623"/><text x="25" y="${y(d)+3}" text-anchor="end">${d>0?'+':''}${d}</text>`).join('') +
      `<path class="mx-eq-curve" d="${eqPath(active ? entry : null,left,top,width,height)}"/>` +
      [['low',140,'#df9c55'],['mid',settings.frequency,'#76d851'],['high',5000,'#79a9c9']].map(([field,hz,color])=>
        `<circle tabindex="0" role="slider" aria-label="${html(field)} band gain" aria-valuenow="${settings[field]}" aria-valuemin="-18" aria-valuemax="18" cx="${x(hz)}" cy="${y(settings[field])}" r="7" fill="${color}" data-mx-band="${field}"/>`).join('') + '</svg></div>';
  }

  function paramControls(track,type,slot,presentation='plugin') {
    return fxParams[type].map(([field,...rest])=>range(track,[`fx.${field}`,...rest],presentation,slot)).join('');
  }

  function setUpEQ(key, openDialog) {
    const track = channel(key);
    let slot = track.inserts?.findIndex(effect=>effect.type==='eq') ?? -1;
    if (slot < 0) {
      slot = track.inserts?.length ?? 0;
      if (slot >= 4) { app.status('Remove an insert to add Channel EQ.'); return; }
      modify(key,'Insert Channel EQ',item=>{ (item.inserts ??= []).push({type:'eq'}); });
    }
    if (openDialog) { state.plugin = {key,kind:'fx',slot}; renderDialogs(true); }
  }

  function smart() {
    const track = app.track();
    if (!track) return '';
    const isDrum = track.kind === 'drums';
    const controls = track.kind === 'audio' ? '' : (isDrum ? [tuneField] : instrumentFields)
      .map(([field,...rest])=>range(track,[`instrument.${field}`,...rest],'smart-knob')).join('');
    const stripControls = [range(track,['volume','Level',0,1,.005,'dB'],'smart-knob'),range(track,['pan','Pan',-1,1,.015625,''],'smart-knob'),
      ...keys(getModel().returns).map(bus=>range(track,[`sends.${bus}`,getModel().returns[bus].name,0,1,.01,'dB'],'smart-knob'))].join('');
    const slot = track.inserts?.findIndex(item=>item.type==='eq') ?? -1;
    const entry = track.inserts?.[slot];
    return `<div class="mx-smart"><header class="mx-toolbar">${trigger('smart-inspector','smart','☷','Smart Controls Inspector',toggle(state.smartInspect))}<strong>${html(track.name)}</strong>` +
      `${trigger('smart-tab','controls','Controls','Smart Controls',toggle(state.smartTab==='controls'))}${trigger('smart-tab','eq','EQ','Smart Controls EQ',toggle(state.smartTab==='eq'))}` +
      (track.kind !== 'audio' ? trigger('instrument',track.id,patchTitles[track.patch] ?? 'Instrument',`Open ${track.name} instrument`) : '') + '</header>' +
      `<div class="mx-smart-body">${state.smartInspect ? `<aside class="mx-mapping"><b>Parameter Mapping</b>${(isDrum?['Tune → Drum Kit']:track.kind==='audio'?[]:['Cutoff → Filter','Resonance → Filter','Attack → Amp','Detune → Oscillators']).map(line=>`<span>${line}</span>`).join('')}<span>Level → Channel fader</span><span>Pan → Stereo balance</span><span>Room → Bus 1</span><span>Delay → Bus 2</span></aside>` : ''}` +
      (state.smartTab==='eq' ? `<div class="mx-smart-eq">${entry ? eqGraph(track,entry,slot)+`<div class="mx-plugin-fields">${paramControls(track,'eq',slot)}</div>` : trigger('smart-eq-add',track.id,'Add Channel EQ','Add Channel EQ to selected track')}</div>` :
      `<div class="mx-smart-face">${controls ? `<div class="mx-smart-module">${controls}</div>` : ''}<div class="mx-smart-module">${stripControls}</div></div>`) + '</div></div>';
  }

  function pluginContent(plugin) {
    const track = channel(plugin.key);
    if (!track) return null;
    const context = `<span>${html(track.name)}</span>`;
    if (plugin.kind === 'instrument') {
      const drum = track.kind === 'drums';
      const controls = (drum ? [tuneField] : instrumentFields).map(([field,...rest])=>range(track,[`instrument.${field}`,...rest],'smart-knob')).join('');
      const choices = (drum ? ['warehouse','cr-78'] : ['sub','keys','glass','pulse']).map(key=>[key,patchTitles[key]]);
      const notes = drum ? [[36,'Kick'],[38,'Snare'],[42,'Closed Hat'],[46,'Open Hat'],[39,'Clap'],[45,'Tom']] : [[48,'C3'],[50,'D3'],[52,'E3'],[53,'F3'],[55,'G3'],[57,'A3'],[59,'B3'],[60,'C4']];
      return {title:drum?'Drum Kit':'Synth', content:`<div class="mx-plugin-header">${context}${select(track.id,'patch',choices,track.patch,`Patch for ${track.name}`)}${!drum ? select(track.id,'instrument.wave',[['sine','Sine'],['triangle','Triangle'],['square','Square'],['sawtooth','Saw']],modelValue(track,'instrument.wave'),`Oscillator for ${track.name}`) : ''}</div><div class="mx-smart-face"><div class="mx-smart-module">${controls}</div></div><div class="mx-keys ${drum ? 'is-drum' : ''}">${notes.map(([note,label])=>trigger('note',`${track.id}|${note}`,label,`Audition ${label} on ${track.name}`)).join('')}</div>`};
    }
    if (plugin.kind === 'send') {
      const name = getModel().returns[plugin.bus].name;
      return {title:`Bus ${plugin.bus === 'bus1'?1:2} · ${name}`,content:`<div class="mx-plugin-header">${context}<span>Post Pan</span></div><div class="mx-plugin-fields">${range(track,[`sends.${plugin.bus}`,`${name} Send`,0,1,.01,'dB'],'plugin')}${range(channel(plugin.bus),['volume','Return Level',0,1,.005,'dB'],'plugin')}</div>`};
    }
    const entry = track.inserts?.[plugin.slot];
    if (!entry) return null;
    return {title:getModel().effects[entry.type].name,
      content:`<div class="mx-plugin-header">${trigger('effect-bypass',track.id,'⏻',`${entry.bypass?'Enable':'Bypass'} ${getModel().effects[entry.type].name}`,`data-mix-index="${plugin.slot}" ${toggle(!entry.bypass)}`)}${context}${trigger('effect-reset',track.id,'Default','Restore default settings',`data-mix-index="${plugin.slot}"`)}</div>` +
      (entry.type==='eq' ? eqGraph(track,entry,plugin.slot) : '') + `<div class="mx-plugin-fields">${paramControls(track,entry.type,plugin.slot)}</div>`};
  }

  function replace(root, markup) {
    const focus = root.contains(document.activeElement) && document.activeElement.dataset.mixFocus;
    const scroll = Array.from(root.querySelectorAll('.mx-bank,.mx-mixer')).map(node=>[node.scrollLeft,node.scrollTop]);
    root.innerHTML = markup;
    root.querySelectorAll('.mx-bank,.mx-mixer').forEach((node,i)=>{ if(scroll[i]) [node.scrollLeft,node.scrollTop]=scroll[i]; });
    if (focus) root.querySelector(`[data-mix-focus="${CSS.escape(focus)}"]`)?.focus({preventScroll:true});
  }

  function renderDialogs(giveFocus = false) {
    if (!layer) return;
    const model = state.plugin && pluginContent(state.plugin);
    if (state.plugin && !model) state.plugin = null;
    replace(layer,(state.float ? `<section class="mx-floating mx-float-mixer" role="dialog" aria-label="Mixer Window"><div class="mx-titlebar">${trigger('close-window','mixer','×','Close Mixer Window')}<strong>Mixer</strong></div>${bank()}</section>` : '') +
      (model ? `<section class="mx-floating mx-plug" role="dialog" aria-label="${html(model.title)}"><div class="mx-titlebar">${trigger('close-window','plugin','×','Close Plug-in Window')}<strong>${html(model.title)}</strong></div>${model.content}</section>` : ''));
    for (const panel of layer.querySelectorAll('.mx-floating')) placeWindow(panel,positions.get(windowKey(panel)));
    collectMeters();
    if (giveFocus) layer.querySelector(state.plugin ? '.mx-plug .mx-titlebar button' : '.mx-float-mixer .mx-titlebar button')?.focus();
  }

  function collectMeters() {
    meters.clear();
    for (const root of [id('mixer'),id('inspector'),layer]) {
      if (!root || root.hidden) continue;
      for (const el of root.querySelectorAll('.mx-strip')) {
        const meterEl = el.querySelector('[data-mix-meter]');
        const key = meterEl.dataset.mixMeter;
        let strips = meters.get(key);
        if (!strips) meters.set(key,strips=[]);
        strips.push({bars:meterEl.querySelectorAll('em'),readout:el.querySelector('[data-mix-peak]')});
      }
    }
  }

  function render(nextApp) {
    mount(nextApp);
    if (activeProject !== app.project) {
      if (activeProject) state.plugin = null;
      activeProject = app.project;
      peak.clear();
    }
    if (!id('mixer').hidden) replace(id('mixer'),bank());
    if (!id('inspector').hidden) replace(id('inspector'),inspector());
    if (!id('smart').hidden) replace(id('smart'),smart());
    renderDialogs();
    frame();
  }

  function frame() {
    for (const [key,strips] of meters) {
      const level = app.audio.stereoMeter(key);
      const high = Math.max(peak.get(key) ?? 0,...level);
      if (high) peak.set(key,high);
      const text = db(high);
      for (const {bars,readout} of strips) {
        for (let i=0;i<bars.length;++i) bars[i].style.setProperty('--mx-meter-fill',`${Math.round(dbFraction(level[i])*100)}%`);
        if (readout.textContent!==text) readout.textContent=text;
        readout.classList.toggle('is-over',high>=1);
      }
    }
  }

  function openWindow(nextApp) {
    mount(nextApp);
    state.float = true;
    renderDialogs(true);
  }

  function windowKey(panel) {
    return panel.classList.contains('mx-float-mixer') ? 'mixer' : 'plugin';
  }

  function placeWindow(panel, point) {
    if (!point) return;
    panel.style.transform = 'none';
    panel.style.left = `${clamp(point.x,4,Math.max(4,window.innerWidth-panel.offsetWidth-4))}px`;
    panel.style.top = `${clamp(point.y,4,window.innerHeight-32)}px`;
  }

  function windowStart(event) {
    const title = event.target.closest('.mx-titlebar');
    if (!title || event.button !== 0 || event.target.closest('button')) return;
    const panel = title.closest('.mx-floating');
    const bounds = panel.getBoundingClientRect();
    windowDrag = {panel, pointer:event.pointerId, dx:event.clientX-bounds.left, dy:event.clientY-bounds.top};
    title.setPointerCapture(event.pointerId);
    event.preventDefault();
  }

  function windowMove(event) {
    if (windowDrag?.pointer !== event.pointerId) return;
    const {panel,dx,dy} = windowDrag;
    const point = {x:event.clientX-dx,y:event.clientY-dy};
    placeWindow(panel,point);
    positions.set(windowKey(panel),point);
  }

  function setField(control, commit) {
    const {mixKey:key,mixField:field,mixIndex:index,mixInspect:inspected} = control.dataset;
    if (!field) return;
    if (inspected) {
      if (!commit || !control.checkValidity()) return;
      const value = ['color','name'].includes(field)?control.value:Number(control.value);
      if (inspected==='region') app.edit(`Set Region ${field}`,project=>{const region=app.regionById(key,project); if(region) region[field]=value;});
      else modify(key,`Set Track ${field}`,item=>{item[field]=value;});
      return;
    }
    if (field==='add' || field==='replace') {
      if (!commit || !control.value || control.value==='keep') return;
      const value=control.value;
      const position=field==='add'?(channel(key).inserts?.length ?? 0):+index;
      modify(key,'Edit Audio FX',item=>{
        const chain=item.inserts??=[];
        if(value==='remove') chain.splice(position,1);
        else if(value==='up'||value==='down') {
          const next=position+(value==='up'?-1:1);
          if(next>=0 && next<chain.length) [chain[position],chain[next]]=[chain[next],chain[position]];
        } else if(field==='add') chain.push({type:value});
        else chain[position]={type:value};
      });
      if (getModel().effects[value]) { state.plugin={key,kind:'fx',slot:position}; renderDialogs(true); }
      return;
    }
    const value=control.type==='range'?+control.value:control.value;
    if (window.BeatAutomation?.writeControl?.(app,key,field,value,commit)) return;
    const track=channel(key);
    if(!track)return;
    const patch=controlPatch(track,field,+index,value);
    if (commit) {
      modify(key,field==='patch'?'Load Instrument Patch':`Set ${control.getAttribute('aria-label')}`,item=>{
        Object.assign(item,patch);
        if(field==='patch')delete item.instrument;
      });
    } else if (control.type==='range') {
      const label=control.closest('.mx-control');
      const text=displayValue(field,value,control.dataset.mixUnit);
      label.style.setProperty('--mx-turn',`${-135+270*(value-+control.min)/(+control.max-+control.min)}deg`);
      label.querySelector('output').textContent=text;
      control.setAttribute('aria-valuetext',text);
      const stripEl=control.closest('.mx-strip');
      const level=stripEl?.querySelector('[data-mix-level]');
      if(level?.dataset.mixLevel===field)level.textContent=db(value);
      app.audio.draftMix(key,patch);
      keysInUse=key;
      if(field.startsWith('fx.') && track.inserts?.[+index]?.type==='eq') refreshCurve(control.closest('.mx-plug,.mx-smart-eq'),patch.inserts[+index]);
    }
  }

  async function click(event) {
    const button=event.target.closest('[data-mix-act]');
    if(!button)return;
    const {mixAct:action,mixKey:key,mixIndex:index}=button.dataset;
    if(action==='focus') {app.selectTrack(key);renderDialogs();}
    else if(action==='view') {state.view=key;render(app);}
    else if(action==='filter') {if(state.types.has(key))state.types.delete(key);else state.types.add(key);render(app);}
    else if(action==='compact') {state.compact=!state.compact;render(app);}
    else if(action==='disclosure') {state[key==='Region'?'regionOpen':'trackOpen']=button.getAttribute('aria-expanded')!=='true';render(app);}
    else if(action==='smart-inspector') {state.smartInspect=!state.smartInspect;render(app);}
    else if(action==='smart-tab') {state.smartTab=key;render(app);}
    else if(action==='smart-eq-add'||action==='eq-open') setUpEQ(key,action==='eq-open');
    else if(action==='mute'||action==='solo') modify(key,action==='mute'?'Mute Channel Strip':'Solo Channel Strip',item=>{item[action]=!item[action];});
    else if(action==='region-mute') app.edit('Mute Region',project=>{const region=app.regionById(key,project);if(region)region.muted=!region.muted;});
    else if(action==='reset-peak') {peak.delete(key);frame();}
    else if(action==='close-window') {if(key==='mixer')state.float=false;else state.plugin=null;renderDialogs();}
    else if(action==='effect-bypass') modify(key,'Toggle Plug-in Bypass',item=>{const effect=item.inserts[+index];effect.bypass=!effect.bypass;});
    else if(action==='effect-reset') modify(key,'Reset Plug-in',item=>{delete item.inserts[+index].params;});
    else if(action==='instrument'||action==='effect-open'||action==='send') {
      if(action==='send') {const [track,bus]=key.split('|');state.plugin={kind:'send',key:track,bus};}
      else state.plugin={kind:action==='instrument'?'instrument':'fx',key,slot:+index};
      renderDialogs(true);
    } else if(action==='note') {const [track,note]=key.split('|');app.audio.cueNote(track,+note);}
    else if(action==='bounce') {
      button.disabled=true;
      try {
        const [from,to]=app.ui.cycle?app.project.cycle:[0,app.project.bars*16];
        const url=URL.createObjectURL(await app.audio.bounce(from,to));
        const link=document.createElement('a');link.href=url;link.download=`${app.project.name}.wav`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
      } catch(error) {app.status(error.message);} finally {button.disabled=false;}
    }
  }

  function knobStart(event) {
    const input = event.target.closest('.mx-control:not(.mx-fader) input[type=range]');
    if (!input || event.button !== 0) return;
    knobDrag = {input, pointer:event.pointerId, x:event.clientX, y:event.clientY, initial:+input.value, moved:false};
    input.setPointerCapture(event.pointerId);
    input.focus();
    event.preventDefault();
  }

  function knobMove(event) {
    const drag = knobDrag;
    if (!drag || drag.pointer !== event.pointerId) return;
    const {input} = drag;
    const steps = (event.clientX-drag.x + drag.y-event.clientY) / (event.shiftKey ? 510 : 150);
    input.value = clamp(drag.initial + steps * (+input.max - +input.min), +input.min, +input.max);
    drag.moved ||= +input.value !== drag.initial;
    if (drag.moved) setField(input,false);
  }

  function knobFinish(commit) {
    const drag = knobDrag;
    if (!drag) return;
    knobDrag = null;
    keysInUse = null;
    if(drag.input.hasPointerCapture(drag.pointer)) drag.input.releasePointerCapture(drag.pointer);
    if (commit && drag.moved) setField(drag.input,true);
    else if (drag.moved) {app.audio.draftMix(drag.input.dataset.mixKey,null);render(app);}
  }

  function refreshCurve(parent,effect) {
    const svg=parent?.querySelector('.mx-eq-graph');
    if(!svg)return;
    svg.querySelector('.mx-eq-curve').setAttribute('d',eqPath(effect,33,20,590,148));
    for(const band of svg.querySelectorAll('[data-mx-band]')) {
      const field=band.dataset.mxBand;
      const params={...getModel().effects.eq.params,...effect.params};
      band.setAttribute('cy',94-params[field]*148/48);
      band.setAttribute('aria-valuenow',params[field]);
      if(field==='mid')band.setAttribute('cx',33+590*Math.log(params.frequency/20)/Math.log(1000));
    }
  }

  function dragStart(event) {
    const band=event.target.closest('[data-mx-band]');
    if (!band || event.button!==0) return;
    const zone=band.closest('[data-mix-eq]');
    const track=channel(zone.dataset.mixEq);
    const slot=+zone.dataset.mixSlot;
    if (!track?.inserts?.[slot]) return;
    graphDrag={band,zone,track,slot,field:band.dataset.mxBand,pointer:event.pointerId,patch:null};
    band.setPointerCapture(event.pointerId);
    band.focus();
    event.preventDefault();
  }

  function dragMove(event) {
    const drag=graphDrag;
    if(!drag||drag.pointer!==event.pointerId)return;
    const svg=drag.band.ownerSVGElement;
    const local=new DOMPoint(event.clientX,event.clientY).matrixTransform(svg.getScreenCTM().inverse());
    let patch=controlPatch(drag.track,`fx.${drag.field}`,drag.slot,Math.round(clamp((94-local.y)*48/148,-18,18)*2)/2);
    if(drag.field==='mid')patch=controlPatch({...drag.track,...patch},'fx.frequency',drag.slot,10*Math.round(clamp(20*1000**((local.x-33)/590),80,8200)/10));
    drag.patch=patch;
    app.audio.draftMix(drag.track.id,patch);
    refreshCurve(drag.zone.parentElement,patch.inserts[drag.slot]);
  }

  function dragFinish(commit) {
    const drag=graphDrag;
    if(!drag)return;
    graphDrag=null;
    if(drag.band.hasPointerCapture(drag.pointer))drag.band.releasePointerCapture(drag.pointer);
    if(commit&&drag.patch)modify(drag.track.id,'Change Channel EQ',item=>Object.assign(item,drag.patch));
    else {app.audio.draftMix(drag.track.id,null);refreshCurve(drag.zone.parentElement,drag.track.inserts[drag.slot]);}
  }

  function keyboard(event) {
    const band=event.target.closest('[data-mx-band]');
    if(band&&['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(event.key)) {
      const zone=band.closest('[data-mix-eq]');
      const key=zone.dataset.mixEq;
      const track=channel(key);
      const slot=+zone.dataset.mixSlot;
      const field=band.dataset.mxBand;
      const direction=['ArrowUp','ArrowRight'].includes(event.key)?1:-1;
      const property=field==='mid'&&['ArrowLeft','ArrowRight'].includes(event.key)?'frequency':field;
      const value=modelValue(track,`fx.${property}`,slot);
      const next=property==='frequency'?clamp(value+direction*100,80,8200):clamp(value+direction*(event.shiftKey?3:.5),-18,18);
      event.preventDefault();event.stopPropagation();
      modify(key,'Change Channel EQ',item=>Object.assign(item,controlPatch(track,`fx.${property}`,slot,next)));
      return;
    }
    if (event.key==='Escape' && (knobDrag||graphDrag||state.plugin||state.float||keysInUse)) {
      event.preventDefault();event.stopPropagation();
      if(knobDrag)knobFinish(false);
      else if(graphDrag)dragFinish(false);
      else if(keysInUse){app.audio.draftMix(keysInUse,null);keysInUse=null;render(app);}
      else if(state.plugin){state.plugin=null;renderDialogs();}
      else {state.float=false;renderDialogs();}
    }
  }

  function mount(nextApp) {
    app=nextApp;
    if(mounted)return;
    mounted=true;
    layer=document.createElement('div');layer.id='beat-mixer-dialogs';id('dialogs').append(layer);
    for(const root of [id('inspector'),id('mixer'),id('smart'),layer]) {
      root.addEventListener('click',click);
      root.addEventListener('input',event=>{if(event.target.matches('input[type=range]'))setField(event.target,false);});
      root.addEventListener('change',event=>{
        if(event.target.dataset.mixAction==='fader-send'){state.send=event.target.value;render(app);return;}
        keysInUse=null;setField(event.target,true);
      });
      root.addEventListener('keydown',keyboard);
      root.addEventListener('pointerdown',event=>{windowStart(event);knobStart(event);dragStart(event);});
      root.addEventListener('pointermove',event=>{windowMove(event);knobMove(event);dragMove(event);});
      root.addEventListener('pointerup',()=>{windowDrag=null;knobFinish(true);dragFinish(true);});
      root.addEventListener('pointercancel',()=>{windowDrag=null;knobFinish(false);if(graphDrag)dragFinish(false);if(keysInUse){app.audio.draftMix(keysInUse,null);keysInUse=null;render(app);} });
      root.addEventListener('lostpointercapture',()=>{windowDrag=null;if(knobDrag)knobFinish(false);if(graphDrag)dragFinish(false);});
    }
    window.addEventListener('blur',()=>{knobFinish(false);if(graphDrag)dragFinish(false);if(keysInUse){app.audio.draftMix(keysInUse,null);keysInUse=null;render(app);} });
  }

  window.BeatMixer = {mount,render,frame,openWindow};
})();
