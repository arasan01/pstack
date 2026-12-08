(() => {
  'use strict';
  const MB = window.MixBooth;
  const {stretchPlan,stretchPCM}=MB.keyLockDSP;
  const library = MB.library ??= new Map();
  const RATE = 24000, TAU = 2 * Math.PI, HOP = 128;
  const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
  const mod = (n, d) => ((n % d) + d) % d;
  const db = n => 10 ** (n / 20);
  const hz = n => 440 * 2 ** ((n - 69) / 12);
  const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const emit = (name, detail) => MB.events.dispatchEvent(new CustomEvent(name, {detail}));
  const changed = (deck = null, reason = null) => emit('transport', {deck, reason});

  // Each entry is a short, original DJ cut: profile, tonality, phrase length and break are part of its score.
  const profiles = {
    house: ['Deep House', [0,4,8,12], [2,6,10,14], [2,7,10,14], [0,3,7,10]],
    tech: ['Tech House', [0,4,8,12], [2,3,6,9,10,14,15], [2,5,10,13,15], [0,3,7,14]],
    dub: ['Dub Techno', [0,4,8,12], [2,6,10,14], [3,7,11,15], [0,3,7,10]],
    minimal: ['Minimal', [0,4,8,12], [3,6,10,15], [1,6,9,14], [0,3,7,9]],
    techno: ['Techno', [0,4,8,12], [2,5,6,9,10,13,14,15], [0,3,6,8,11,14], [0,2,3,7]],
    breaks: ['Breaks', [0,3,10,14], [2,5,6,10,13,15], [0,3,7,10,14], [0,3,7,12]],
    ambient: ['Ambient', [], [6,14], [0,9], [0,4,7,11]],
    electro: ['Electro', [0,6,10,13], [2,6,9,10,14], [0,2,7,10,13,15], [0,3,7,15]]
  };
  const pitchFixtureId='pitch-and-pulse';
  const scores = [
    ['Concrete Hours','Night Relay','Late Set Vol. 02','house',122,33,'8m',160,32,12,'Warm sub and swung hats; bass enters at bar 5.'],
    ['Glass Circuit','Lumen Archive','Prism Studies','tech',125,33,'8m',287,32,8,'Bright percussion; breakdown at bar 9.'],
    ['Concrete Hours (Dub)','Night Relay','Late Set Vol. 02','dub',121,33,'8m',172,40,16,'Longer intro; hollow chord echoes.'],
    ['Glass Circuit (Warehouse Mix)','Lumen Archive','Prism Studies','techno',129,33,'8m',301,48,16,'Harder kick and a short stop before the second drop.'],
    ['Glass Current','Phase Journal','Tidal Forms','minimal',119,35,'10m',273,32,16,'Sparse syncopation; useful after the break.'],
    ['Service Tunnel','Night Relay','Late Set Vol. 02','dub',124,40,'9m',147,40,16,'Washed chords over a firm kick.'],
    ['Long Voltage','Static Fields','Afterimage Sessions','techno',126,43,'6m',221,48,24,'Straight motor groove and a rising middle.'],
    ['Jetty Form','Phase Journal','Tidal Forms','minimal',118,37,'12m',49,32,8,'Dry sticks and a late bass answer.'],
    ['Amber Cut','Low Static','Dwell Patterns','house',120,41,'4m',31,40,16,'Rounded organ-like stabs; soft first phrase.'],
    ['Soft Clipping','Lumen Archive','Prism Studies','minimal',123,42,'11m',193,32,16,'Clipped plucks, little low end in the intro.'],
    ['Underpass Air','Static Fields','Afterimage Sessions','techno',128,39,'2m',356,40,16,'Centered kick; wide metallic top.'],
    ['Dock Return','Phase Journal','Tidal Forms','house',121,38,'7m',16,40,12,'Long bass notes and a steady handclap.'],
    ['Low Orbit','Low Static','Dwell Patterns','dub',116,35,'10m',240,48,24,'Slow coil of filtered chords.'],
    ['Phantom Switch','Night Relay','Late Set Vol. 02','dub',124,40,'9m',122,40,20,'Muted middle; full kick returns on phrase.'],
    ['After the Ramp','Lumen Archive','Afterimage Sessions','tech',122,36,'5m',324,40,20,'Busier hats than Glass Circuit.'],
    ['Red Antenna','Static Fields','Transmitter','electro',132,37,'12m',5,32,8,'Machine bass with four-bar snare variations.'],
    ['Salt Receiver','Ada Meridian','Tidal Forms','breaks',130,38,'7m',185,40,16,'Broken kick; rolling hats lead the fill.'],
    ['Open Water','Ada Meridian','Tidal Forms','ambient',102,41,'7d',204,32,16,'Warm major pads, no kick.'],
    ['Parallel Entry','Ada Meridian','Cut Surfaces','breaks',128,40,'9m',59,32,12,'Low bass on the offbeat; bright air on the drop.'],
    ['Machined Velvet','Low Static','Dwell Patterns','house',117,43,'6m',272,32,12,'Soft transients and a gauzy second phrase.'],
    ['Switchroom','Static Fields','Transmitter','electro',134,36,'5m',82,40,16,'Jagged bass unfolded across the stereo field.'],
    ['Soft Clipping (Live Cut)','Lumen Archive','Cut Surfaces','breaks',126,42,'11m',201,32,8,'Crunchy snares; alternate live arrangement.'],
    ['Halogen Drift','Ada Meridian','Cut Surfaces','ambient',108,36,'8d',64,32,16,'Slow major drift for a long transition.'],
    ['Beneath Platform 6','Phase Journal','Late Set Vol. 02','dub',123,32,'1m',96,48,28,'A long stripped section before the final groove.'],
    ['Backscatter','Low Static','Transmitter','electro',126,35,'10m',250,40,20,'Pitched percussion beneath broken drums.'],
    ['Last Approach','Night Relay','Afterimage Sessions','tech',126,38,'7m',101,48,24,'Tight closing track with a long mix-out.']
  ];
  const scoreById = new Map();
  scores.forEach(([title,artist,release,profile,bpm,root,key,color,bars,drop,comment], seed) => {
    const id = slug(title), beat = 60 / bpm;
    const major = key.endsWith('d'), wheel = Number(key.slice(0,-1))-1;
    const pitchClass = mod((major?0:9)+7*wheel,12);
    const tonic = root + mod(pitchClass-root+6,12)-6;
    scoreById.set(id, {profile,root:tonic,bars,drop,beat,seed});
    library.set(id, {id,title,artist,release,genre:profiles[profile][0],bpm,key,color,duration:Math.round(bars*4*beat*RATE)/RATE,beat,comment});
  });
  library.set(pitchFixtureId,{id:pitchFixtureId,title:'Pitch and Pulse',artist:'Booth Test Pressing',
    release:'Reference Signals',genre:'Test Pressing',bpm:120,key:'',color:52,duration:32,beat:.5,
    comment:'A4 / 440 Hz on the left; 120 BPM percussion on the right.'});
  function pitchFixture() {
    const length=32*RATE, b=new AudioBuffer({length,sampleRate:RATE,numberOfChannels:2});
    const left=b.getChannelData(0), right=b.getChannelData(1);
    for(let i=0;i<length;i++) {
      const t=i/RATE, pulse=t%.5, edge=Math.min(1,i/240,(length-1-i)/240);
      const tone=Math.sin(TAU*440*t), accent=Math.floor(2*t)%4===0?1:.72;
      left[i]=tone*.28*edge;
      right[i]=(.075*tone+.46*accent*Math.sin(TAU*97*pulse)*Math.exp(-pulse*31))*edge;
    }
    return b;
  }

  function noise(seed) {
    return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2147483648) - 1;
  }
  function sound(seconds, fn) {
    const n = Math.floor(seconds * RATE), samples = new Float32Array(n);
    for (let i = 0; i < n; i++) samples[i] = fn(i/RATE) * Math.min(1, i/48, (n-1-i)/96);
    return samples;
  }
  function percussion(seed, hard) {
    const random = noise(seed + 873), kickHz = hard ? 49 : 51 + seed % 6;
    let low = 0, last = 0;
    const kick = sound(.33, t => .66 * Math.sin(TAU * (kickHz*t + 2.4*(1-Math.exp(-t*49)))) * Math.exp(-t*(hard ? 16 : 20)));
    const hat = sound(.18, t => {
      const n = random(), air = (n-last)*.73; last = n;
      return (air*.56 + Math.sin(TAU*(5080+seed*11)*t)*.13) * Math.exp(-t*(hard ? 32 : 51));
    });
    const snare = sound(.19, t => {
      const n = random(); low += .16 * (n-low);
      const taps = 1 + .35*(1 + Math.sin(TAU*55*t))*Math.exp(-35*t);
      return ((n-low)*.55 + Math.sin(TAU*(177+seed)*t)*.24) * taps * Math.exp(-t*27);
    });
    return {kick,hat,snare};
  }
  function renderScore(id, requestedPart = -1) {
    const {profile,root,bars,drop,beat,seed} = scoreById.get(id);
    const [genre,kicks,hats,basses,tones] = profiles[profile];
    const length = Math.round(bars * 4 * beat * RATE);
    const buffer = new AudioBuffer({numberOfChannels:2,length,sampleRate:RATE});
    const left = buffer.getChannelData(0), right = buffer.getChannelData(1);
    const random = noise(5171 + seed * 31), ambient = genre === 'Ambient', dub = profile === 'dub';
    const hard = profile === 'techno' || profile === 'electro';
    const drums = [-1,0,4,5].includes(requestedPart) ? percussion(seed,hard) : null;
    const noteBank = new Map();
    const steps = [0, seed % 3 === 2 ? 7 : 3, seed % 2 ? 5 : 10, seed % 3 ? 7 : 0];
    const blend = (samples, when, gain, pan) => {
      const k = Math.round(when * RATE), n = Math.min(samples.length,length-k);
      const l = gain * (1-Math.max(0,pan)*.6), r = gain * (1+Math.min(0,pan)*.6);
      for (let i=0; i<n; i++) {left[k+i] += samples[i]*l; right[k+i] += samples[i]*r;}
    };
    function note(part, midi) {
      const key = part * 128 + midi;
      if (!noteBank.has(key)) {
        const f = TAU * hz(midi);
        const s = part === 1
          ? sound(beat * (ambient ? 2.8 : hard ? .41 : .62), t => Math.min(1,t*78) * Math.exp(-t*(hard?10:5.5)) * (.9*Math.sin(f*t) + (hard?.43:.19)*Math.sin(f*t*2) + .08*Math.sin(f*t*3)))
          : part === 2
            ? sound(beat * (dub ? 1.35 : ambient ? 2.1 : .53), t => Math.min(1,t*49) * Math.exp(-t*(ambient?3:dub?6:12)) * (Math.sin(f*t+.35*Math.sin(f*t*2)) + .24*Math.sin(f*t*(1.5+seed%4*.006))))
            : sound(beat*5.5, t => Math.min(1,t/(beat*.95)) * Math.exp(-t/(beat*2.9)) * (.68*Math.sin(f*t) + .19*Math.sin(f*t*1.004) + .13*Math.sin(f*t*2.006)));
        noteBank.set(key,s);
      }
      return noteBank.get(key);
    }
    for (let bar=0; bar<bars; bar++) {
      const intro = bar < (seed%4===1 ? 2 : 4), outro = bar >= bars-4;
      const breakNow = bar >= drop && bar < drop+(seed%3===0 ? 4 : 2);
      const downbeat = bar*4*beat, tonic = root + steps[Math.floor(bar/2+seed)%4];
      const swing = (profile==='house'||profile==='minimal') ? .15 : .05;
      if (drums) {
        if (requestedPart!==5) for (const k of kicks) if (!breakNow || (bar===drop && k===0)) blend(drums.kick,downbeat+k*beat/4,intro?.74:.89,0);
        if (requestedPart<4 && !intro && !breakNow && !ambient) for (const k of [4,12]) blend(drums.snare,downbeat+k*beat/4,hard?.39:.43, .12);
        if (requestedPart!==4) for (const k of hats) blend(drums.hat,downbeat+(k+(k%2)*swing)*beat/4,(breakNow?.14:intro?.20:.42)*(1+random()*.32), k%4===2?-.55:.62);
        if (requestedPart<4 && !intro && !ambient && bar%8===7) for (const k of [13,14,15]) blend(drums.snare,downbeat+k*beat/4,.15+(k-13)*.04,k%2?-.25:.26);
      }
      if ((requestedPart===-1||requestedPart===1) && !intro && !breakNow && !outro) {
        for (const k of basses) blend(note(1,tonic+((k+bar)%5===0?7:0)),downbeat+(k+(k%2)*swing)*beat/4,ambient?.09:hard?.19:.24,0);
      }
      if ((requestedPart===-1||requestedPart===2) && (bar>=2||seed===1) && !outro) {
        const hits = dub ? [3,11] : ambient ? [0,9] : bar%2 ? [1,7,12] : [2,6,13];
        hits.forEach((k,i) => {
          const degree = tones[(bar+i+seed)%tones.length], when = downbeat+k*beat/4;
          const s = note(2,tonic+24+degree+(hard?12:0));
          blend(s,when,breakNow?.16:dub?.13:.115,i%2?.51:-.42);
          if (dub || breakNow) {blend(s,when+beat*.75,.052,.63);blend(s,when+beat*1.5,.029,-.58);}
        });
      }
      if ((requestedPart===-1||requestedPart===3) && !outro && (ambient || breakNow || bar%4===2)) {
        for (let i=0;i<3;i++) blend(note(3,tonic+12+tones[i]),downbeat+i*.013,(ambient?.117:.053)/(1+i*.43),i-1);
      }
    }
    for (let i=0; i<length; i++) {
      const tail = Math.min(1,(length-1-i)/480);
      left[i] *= tail; right[i] *= tail;
    }
    return buffer;
  }

  const clips = new Map(), waves = new Map();
  const reversed = new Map();
  function reverseBuffer(source,cache=true) {
    let result=cache?reversed.get(source):null;
    if (!result) {
      result=new AudioBuffer({numberOfChannels:source.numberOfChannels,length:source.length,sampleRate:source.sampleRate});
      for(let ch=0;ch<source.numberOfChannels;ch++) {
        const input=source.getChannelData(ch), output=result.getChannelData(ch);
        for(let i=0,j=input.length-1;j>=0;i++,j--) output[i]=input[j];
      }
    }
    if(cache) {
      reversed.delete(source); reversed.set(source,result);
      if(reversed.size>4) reversed.delete(reversed.keys().next().value);
    }
    return result;
  }
  function bufferFor(id, part = -1) {
    const record=library.get(id);
    if(!record) return null;
    if(part<0 && record.buffer) return record.buffer;
    if(id!==pitchFixtureId && !scoreById.has(id)) return null;
    const key = `${id}:${part}`;
    const buffer=clips.get(key)??(id===pitchFixtureId?pitchFixture():renderScore(id,part));
    clips.delete(key); clips.set(key,buffer);
    if (clips.size > 14) clips.delete(clips.keys().next().value);
    return buffer;
  }
  function waveform(id, part = -1) {
    const key=`${id}:${part}`;
    if(waves.has(key)) return waves.get(key);
    const b=bufferFor(id,part);
    return b ? analyseWave(b,key,0,b.duration) : null;
  }
  function analyseWave(b,key,start,end) {
    if(waves.has(key)) return waves.get(key);
    const l=b.getChannelData(0), r=b.getChannelData(Math.min(1,b.numberOfChannels-1));
    const from=Math.round(start*b.sampleRate), to=Math.min(b.length,Math.round(end*b.sampleRate));
    const hop=Math.max(HOP,Math.ceil((to-from)/85000)), length=Math.ceil((to-from)/hop);
    const shape = new Float32Array(length*4);
    const loAlpha = 1-Math.exp(-TAU*180/b.sampleRate), midAlpha = 1-Math.exp(-TAU*1800/b.sampleRate);
    let low=0, mid=0, lowR=0, midR=0;
    for (let i=from,j=0; i<to; j+=4) {
      const end = Math.min(to,i+hop);
      let peak=0, bass=0, body=0, air=0;
      for (;i<end;i++) {
        const x=l[i], y=r[i];
        low+=loAlpha*(x-low); mid+=midAlpha*(x-mid);
        lowR+=loAlpha*(y-lowR); midR+=midAlpha*(y-midR);
        peak=Math.max(peak,Math.abs(x),Math.abs(y));
        bass=Math.max(bass,Math.abs(low),Math.abs(lowR));
        body=Math.max(body,Math.abs(mid-low),Math.abs(midR-lowR));
        air=Math.max(air,Math.abs(x-mid),Math.abs(y-midR));
      }
      shape[j]=peak; shape[j+1]=bass; shape[j+2]=body; shape[j+3]=air;
    }
    const result={shape,length,hopSeconds:hop/b.sampleRate,duration:(to-from)/b.sampleRate};
    waves.set(key,result);
    return result;
  }

  const parts = ['Drums','Bass','Synth','Atmosphere'];
  const channelDefaults = assign => ({gain:0,hi:0,mid:0,lo:0,filter:0,pan:0,fader:1,pfl:false,assign,fx:0});
  const slotsFor = () => [
    ['Concrete Kick','concrete-hours',4], ['Underpass Bass','underpass-air',1],
    ['Glass Stabs','glass-circuit',2], ['Jetty Hats','jetty-form',5]
  ].map(([name,trackId,part])=>library.has(trackId)
    ? {name,trackId,part,playing:false,level:.78,voice:null}
    : {name:'Empty',trackId:null,part:-1,playing:false,level:.78,voice:null});
  const decks = new Map(Array.from('ABCD',(id,i)=>[id,{
    id, type:'track', trackId:i===0?'concrete-hours':null, anchor:0, since:0, playing:false, rate:1, loop:null, voices:[],
    flux:false, gesture:null,
    channel:channelDefaults(i%2===0?'left':'right'), stems:parts.map(name=>({name,level:1,muted:false})), slots:slotsFor(),
    node:null, heard:0, startedAt:null, logged:false, meterTime:null
  }]));
  const previewState = {trackId:null,anchor:0,since:0,playing:false,rate:1,loop:null,voices:[]};
  const mixer = {crossfader:0,mix:0,volume:.8,master:1,preview:.8,device:'master',curve:'linear',limiter:true,headroom:-5,historySeconds:5};
  const defaultFX = i => ({enabled:false,mode:'single',type:['delay','reverb','filter','gate'][i],wet:.32,amount:i===0?.45:.5,
    slots:['delay','reverb','filter'].map(type=>({enabled:false,type,amount:.5}))});
  const fx = Array.from({length:4},(_,i)=>defaultFX(i));
  let fxUnitCount = 2;
  const fxTypes = ['delay','reverb','filter','gate'];
  const meterKeys = ['master','cue','A','B','C','D','preview'];
  const measured = Object.fromEntries(meterKeys.map(key=>[key,[0,0]]));
  const clockState = {mode:'auto',bpm:122,beat:0,since:0,auto:null};
  // Host focus gates the physical sink, not the mix or the AudioContext.
  let hostOutput=null;
  let graph = null, fade = null, loopMix = 0, reverb = null;
  const time = () => graph?.ctx.currentTime ?? 0;
  const trackOf = d => library.get(d.trackId);
  const trackBpm = track => track?.bpm > 0 ? track.bpm : 122;
  const gridFor = track => track && MB.project?.beatgrid?.(track.id);
  const gridBpm = (track, grid) => grid?.bpm > 0 ? grid.bpm : track?.bpm || 0;
  function position(d, now=time()) {
    const at = d.anchor+(d.playing ? Math.max(0,now-d.since)*d.rate : 0);
    const loop=d.gesture?null:d.loop;
    return loop && at >= loop.end ? loop.start+mod(at-loop.start,loop.end-loop.start) : Math.min(at,trackOf(d)?.duration ?? 0);
  }
  function gesturePosition(d,now=time()) {
    const {anchor,since,reverse,loop}=d.gesture, duration=trackOf(d).duration;
    const at=anchor+Math.max(0,now-since)*d.rate*(reverse?-1:1);
    return loop && at>=loop.end ? loop.start+mod(at-loop.start,loop.end-loop.start) : clamp(at,0,duration);
  }
  function isLive(d) { return d?.type==='remix' ? d.slots.some(slot=>slot.playing) : Boolean(d?.playing); }
  function clock(now=time()) {
    const mode = clockState.mode;
    if (mode==='auto' && !isLive(decks.get(clockState.auto))) {
      clockState.auto=null;
      for(const d of decks.values()) if(d.playing && d.type!=='remix') {clockState.auto=d.id;break;}
    }
    const deck = decks.get(mode==='auto' ? clockState.auto : mode), track = deck && deck.type!=='remix' ? trackOf(deck) : null;
    const grid=gridFor(track), base=gridBpm(track,grid)||clockState.bpm;
    const bpm=track ? base*deck.rate : clockState.bpm;
    const at=track ? position(deck,now) : null;
    const beat=track ? (at-(grid?.offset??0))*base/60 : clockState.beat+(now-clockState.since)*bpm/60;
    return {source:track?deck.id:'internal',mode,bpm,beat,phase:mod(beat,1),position:at??beat*60/bpm};
  }
  function setClock(patch) {
    if (patch.bpm > 0 && Number.isFinite(patch.bpm)) {
      const now=time();
      clockState.beat+=(now-clockState.since)*clockState.bpm/60;
      clockState.since=now; clockState.bpm=clamp(patch.bpm,40,240);
    }
    if (patch.source==='auto'||patch.source==='internal'||decks.has(patch.source)) clockState.mode=patch.source;
    changed(null,'clock');
  }
  function sync(id, grid, masterGrid) {
    const d=decks.get(id), track=d && trackOf(d);
    if (!track || d.type==='remix') return false;
    const master=decks.get(clock().source);
    if (master===d) return false;
    const edited=gridFor(track);
    const bpm=grid?.bpm > 0 ? grid.bpm : gridBpm(track,edited)||trackBpm(track);
    const offset=grid?.offset ?? edited?.offset ?? 0;
    const refBpm=masterGrid?.bpm > 0 && master ? masterGrid.bpm*master.rate : clock().bpm;
    const rate=clamp(refBpm/bpm,.25,4);
    if(d.keyLock && !supportsKeyLock(d,rate)) return false;
    cancelTempo(d);
    const buffers=d.playing ? playbackBuffers(d,false,rate) : undefined;
    const now=time(), target=clock(now);
    const refPhase=masterGrid && master
      ? mod((position(master,now)-(masterGrid.offset ?? gridFor(trackOf(master))?.offset ?? 0))*(refBpm/master.rate)/60,1) : target.phase;
    const beat=(position(d,now)-offset)*bpm/60;
    const aligned=offset+(Math.round(beat-refPhase)+refPhase)*60/bpm;
    const at=d.loop ? d.loop.start+mod(aligned-d.loop.start,d.loop.end-d.loop.start) : aligned;
    d.rate=rate;
    move(d,at,buffers); changed(id,'sync');
    return true;
  }

  function makeMeter(node) {
    const split=graph.ctx.createChannelSplitter(2); node.connect(split);
    return [0,1].map(i=>{
      const a=graph.ctx.createAnalyser(); a.fftSize=1024; split.connect(a,i); return a;
    });
  }
  function peakPair(analysers, pair) {
    for (let i=0; i<2; i++) {
      analysers[i].getFloatTimeDomainData(graph.samples);
      let peak=0;
      for (const sample of graph.samples) peak=Math.max(peak,Math.abs(sample));
      pair[i]=peak;
    }
  }
  function gain(value=1) { const n=graph.ctx.createGain(); n.gain.value=value; return n; }
  function filter(type,frequency) {
    const n=graph.ctx.createBiquadFilter(); n.type=type; n.frequency.value=frequency; return n;
  }
  function param(p,value,now=time()) { p.setTargetAtTime(value,now,.008); }
  function boot() {
    if (graph) return graph;
    const Audio=window.AudioContext||window.webkitAudioContext, ctx=new Audio();
    graph={ctx,samples:new Float32Array(1024),meters:{},stream:null};
    const drySum=gain(), loopIn=gain(), loopDry=gain(1), loopWet=gain(0), masterLevel=gain(), master=gain();
    const clean=gain(), limited=gain(), limiter=ctx.createWaveShaper();
    const limitCurve=new Float32Array(2049);
    for (let i=0;i<limitCurve.length;i++) {
      const x=2*i/(limitCurve.length-1)-1, a=Math.abs(x);
      limitCurve[i]=Math.sign(x)*(a<=.83?a:.83+.17*Math.tanh((a-.83)/.17));
    }
    limiter.curve=limitCurve; limiter.oversample='2x';
    drySum.connect(loopDry).connect(masterLevel); loopIn.connect(loopWet).connect(masterLevel);
    masterLevel.connect(clean).connect(master); masterLevel.connect(limiter).connect(limited).connect(master);
    const pflSum=gain(), cueBlend=gain(), masterBlend=gain(), preview=gain(), headphone=gain();
    pflSum.connect(cueBlend).connect(headphone); master.connect(masterBlend).connect(headphone); preview.connect(headphone);
    const listenMaster=gain(), listenCue=gain();
    master.connect(listenMaster).connect(ctx.destination); headphone.connect(listenCue).connect(ctx.destination);
    Object.assign(graph,{drySum,loopIn,loopDry,loopWet,masterLevel,master,clean,limited,pflSum,cueBlend,masterBlend,preview,headphone,listenMaster,listenCue});
    graph.meters.master=makeMeter(master); graph.meters.cue=makeMeter(headphone); graph.meters.preview=makeMeter(preview);
    for (const d of decks.values()) {
      const trim=gain(), fader=gain(), cross=gain(), pfl=gain(), pan=ctx.createStereoPanner();
      const hi=filter('highshelf',3300), mid=filter('peaking',960), lo=filter('lowshelf',240);
      const lp=filter('lowpass',ctx.sampleRate*.49), hp=filter('highpass',10);
      const filterDry=gain(1), lpWet=gain(0), hpWet=gain(0);
      mid.Q.value=.87; lp.Q.value=.1; hp.Q.value=.1;
      trim.connect(hi).connect(mid).connect(lo);
      lo.connect(filterDry).connect(pan); lo.connect(lp).connect(lpWet).connect(pan); lo.connect(hp).connect(hpWet).connect(pan);
      const stage=fx.map(()=>effectStage());
      let post=pan;
      for (const s of stage) {post.connect(s.inlet);post=s.out;}
      const channelSum=gain();
      post.connect(channelSum);
      channelSum.connect(pfl).connect(pflSum); channelSum.connect(fader).connect(cross).connect(drySum);
      graph.meters[d.id]=makeMeter(channelSum);
      d.node={trim,fader,cross,pfl,pan,hi,mid,lo,lp,hp,filterDry,lpWet,hpWet,stage,channelSum,trackMeter:makeMeter(post),historyPeak:[0,0]};
      applyChannel(d,true);
    }
    applyMixer(true);
    ctx.addEventListener('statechange',()=>changed(null,'audio-state'));
    return graph;
  }
  function resume() {
    try { const {ctx}=boot(); return ctx.state==='running' ? Promise.resolve() : ctx.resume(); }
    catch (error) { return Promise.reject(error); }
  }
  function wake() { resume().catch(error=>emit('audioerror', {error})); }
  function xWeight(assign,p=mixer.crossfader) {
    if (assign==='thru') return 1;
    const x=assign==='right'?p:1-p;
    return mixer.curve==='power' ? Math.sin(x*Math.PI/2) : mixer.curve==='cut' ? Math.min(1,x*5) : x;
  }
  const set = (p,v,initial) => initial ? p.value=v : param(p,v);
  const previewAllowed=()=>!hostOutput || hostOutput.foreground;
  function getLocalOutput() {
    const muted=hostOutput!==null && !hostOutput.armed;
    return {hosted:hostOutput!==null,canResume:muted && hostOutput.foreground && !hostOutput.pending,muted};
  }
  function applyLocalOutput(initial=false) {
    if(!graph) return;
    const audible=!hostOutput || hostOutput.armed;
    const {listenMaster,listenCue}=graph;
    for(const [route,node] of [['master',listenMaster],['cue',listenCue]]) {
      const level=+(audible && mixer.device===route);
      if(hostOutput && !audible) {
        const now=time();
        node.gain.cancelScheduledValues(now);
        node.gain.setValueAtTime(0,now);
      } else {
        set(node.gain,level,initial);
      }
    }
  }
  function enableHostedOutput() {
    if(hostOutput) return false;
    hostOutput={foreground:false,armed:false,pending:null};
    applyLocalOutput();
    setPlaying(previewState,false);
    changed(null,'host-output');
    return true;
  }
  function setHostWindowState({active,visible}) {
    if(!hostOutput) return false;
    const foreground=active===true && visible===true;
    if(hostOutput.foreground===foreground) return false;
    hostOutput.foreground=foreground;
    if(!foreground) {
      hostOutput.armed=false;
      const pending=hostOutput.pending;
      hostOutput.pending=null;
      pending?.cancel();
      applyLocalOutput();
      setPlaying(previewState,false);
    }
    changed(null,'host-output');
    return true;
  }
  async function resumeLocalOutput() {
    if(!hostOutput?.foreground) return false;
    if(hostOutput.armed) return true;
    if(hostOutput.pending) return hostOutput.pending.promise;
    const attempt={promise:null,cancel:null};
    hostOutput.pending=attempt;
    attempt.promise=new Promise((resolve,reject)=>{
      attempt.cancel=()=>resolve(false);
      resume().then(()=>{
        if(hostOutput.pending!==attempt) return;
        hostOutput.pending=null;
        hostOutput.armed=true;
        applyLocalOutput();
        changed(null,'host-output');
        resolve(hostOutput.armed);
      },error=>{
        if(hostOutput.pending!==attempt) return;
        hostOutput.pending=null;
        changed(null,'host-output');
        reject(error);
      });
    });
    changed(null,'host-output');
    return attempt.promise;
  }
  function applyMixer(initial=false, cross=true) {
    if (!graph) return;
    const {masterLevel,clean,limited,cueBlend,masterBlend,preview,headphone,loopDry,loopWet}=graph;
    set(masterLevel.gain,mixer.master*db(mixer.headroom),initial);
    set(clean.gain,+!mixer.limiter,initial); set(limited.gain,+mixer.limiter,initial);
    set(cueBlend.gain,1-mixer.mix,initial); set(masterBlend.gain,mixer.mix,initial);
    set(preview.gain,mixer.preview,initial); set(headphone.gain,mixer.volume,initial);
    applyLocalOutput(initial);
    set(loopDry.gain,1-loopMix,initial); set(loopWet.gain,loopMix,initial);
    if(cross) for (const d of decks.values()) set(d.node.cross.gain,xWeight(d.channel.assign),initial);
  }
  function impulse() {
    if (reverb) return reverb;
    const n=Math.floor(graph.ctx.sampleRate*1.45), random=noise(64102);
    reverb=graph.ctx.createBuffer(2,n,graph.ctx.sampleRate);
    for (let ch=0;ch<2;ch++) {
      const a=reverb.getChannelData(ch);
      for(let i=0;i<n;i++) a[i]=random() * (1-i/n)**3 * Math.min(1,i/300);
    }
    return reverb;
  }
  function effectStage() {
    const inlet=gain(), dry=gain(), wet=gain(0), out=gain();
    inlet.connect(dry).connect(out); wet.connect(out);
    return {inlet,dry,wet,out,effect:null,chain:null};
  }
  function replaceEffect(stage,type) {
    if (stage.effect) {
      const e=stage.effect;
      stage.inlet.disconnect(e.input);
      e.input.disconnect(); e.feedback?.disconnect(); e.osc?.stop(); e.osc?.disconnect();
      if(e.output!==e.input) e.output.disconnect();
    }
    const ctx=graph.ctx;
    const e={type};
    if (type==='delay') {
      const delay=ctx.createDelay(2), feedback=gain(.32);
      delay.connect(feedback).connect(delay);
      e.input=e.output=delay; e.feedback=feedback;
    } else if (type==='reverb') {
      const convolver=ctx.createConvolver(); convolver.buffer=impulse();
      e.input=convolver; e.output=filter('lowpass',4400); convolver.connect(e.output);
    } else if (type==='filter') {
      e.input=e.output=filter('lowpass',1500); e.input.Q.value=2.5;
    } else {
      const osc=ctx.createOscillator(), depth=gain(); osc.type='square';
      e.osc=osc; e.depth=depth; e.input=e.output=gain(1);
      osc.connect(depth).connect(e.output.gain); osc.start();
    }
    stage.inlet.connect(e.input); e.output.connect(stage.wet); stage.effect=e;
    return e;
  }
  function configureEffect(s, f, beat, initial) {
    const active=f?.enabled===true;
    if (active) {
      const e=s.effect?.type===f.type ? s.effect : replaceEffect(s,f.type);
      if (e.type==='delay') {
        set(e.input.delayTime,Math.min(1.99,beat*.75),initial);
        set(e.feedback.gain,.16+.64*f.amount,initial);
      } else if (e.type==='reverb') set(e.output.frequency,1100+f.amount*9500,initial);
      else if (e.type==='filter') set(e.input.frequency,11000*(190/11000)**f.amount,initial);
      else {
        set(e.osc.frequency,2/beat,initial); set(e.depth.gain,f.amount*.48,initial); set(e.output.gain,1-f.amount*.48,initial);
      }
    }
    set(s.wet.gain,+active,initial); set(s.dry.gain,+!active,initial);
  }
  function applyFX(d,unit,initial=false,bpm=clock().bpm) {
    const s=d.node.stage[unit], f=fx[unit];
    const active=unit<fxUnitCount && f.enabled && f.mode!=='pattern' && (d.channel.fx & (1<<unit)) && f.wet>0;
    const group=f.mode==='group';
    const wet=active && (!group || f.slots.some(slot=>slot.enabled)) ? f.wet : 0;
    if (wet>0) {
      if (!s.chain) {
        s.chain=f.slots.map(()=>effectStage());
        let source=s.inlet;
        for(const stage of s.chain) {source.connect(stage.inlet); source=stage.out;}
        source.connect(s.wet);
      }
      s.chain.forEach((stage,i)=>configureEffect(stage,group?f.slots[i]:i===0?f:null,60/bpm,initial));
    }
    set(s.wet.gain,wet,initial); set(s.dry.gain,1-wet,initial);
  }
  function applyChannel(d,initial=false) {
    const n=d.node, c=d.channel, ny=graph.ctx.sampleRate*.49;
    set(n.trim.gain,db(c.gain),initial); set(n.hi.gain,c.hi,initial); set(n.mid.gain,c.mid,initial); set(n.lo.gain,c.lo,initial);
    set(n.lp.frequency,ny*(170/ny)**Math.max(-c.filter,0),initial);
    set(n.hp.frequency,10*(4800/10)**Math.max(c.filter,0),initial);
    const filtered = Math.min(1,Math.abs(c.filter)*20);
    set(n.filterDry.gain,1-filtered,initial); set(n.lpWet.gain,c.filter<0?filtered:0,initial); set(n.hpWet.gain,c.filter>0?filtered:0,initial);
    set(n.pan.pan,c.pan,initial); set(n.fader.gain,c.fader,initial); set(n.pfl.gain,c.pfl?.75:0,initial);
    set(n.cross.gain,xWeight(c.assign),initial);
    const bpm=clock().bpm;
    fx.forEach((_,i)=>applyFX(d,i,initial,bpm));
  }
  function assignNumbers(target,patch,ranges) {
    for (const [key,range] of Object.entries(ranges)) if (Number.isFinite(patch[key])) target[key]=clamp(patch[key],...range);
  }
  function setChannel(id,patch) {
    const d=decks.get(id); if(!d) return false;
    assignNumbers(d.channel,patch,{gain:[-24,12],hi:[-36,12],mid:[-36,12],lo:[-36,12],filter:[-1,1],pan:[-1,1],fader:[0,1]});
    if(typeof patch.pfl==='boolean') d.channel.pfl=patch.pfl;
    if(['left','right','thru'].includes(patch.assign)) d.channel.assign=patch.assign;
    if(Number.isInteger(patch.fx)) d.channel.fx=patch.fx&15;
    if(d.node) applyChannel(d);
    changed(id,'channel'); return true;
  }
  function setMixer(patch) {
    assignNumbers(mixer,patch,{crossfader:[0,1],mix:[0,1],volume:[0,1],master:[0,1],preview:[0,1],headroom:[-24,0],historySeconds:[2,60]});
    if(Number.isFinite(patch.crossfader)) fade=null;
    if(['master','cue'].includes(patch.device)) mixer.device=patch.device;
    if(['linear','power','cut'].includes(patch.curve)) mixer.curve=patch.curve;
    if(typeof patch.limiter==='boolean') mixer.limiter=patch.limiter;
    applyMixer(); changed(null,'mixer');
  }
  function patchEffect(f,patch) {
    assignNumbers(f,patch,{amount:[0,1]});
    if(typeof patch.enabled==='boolean') f.enabled=patch.enabled;
    if(fxTypes.includes(patch.type)) f.type=patch.type;
  }
  function updateFX(unit) {
    if(graph) for(const d of decks.values()) applyFX(d,unit-1);
    changed(null,'fx'); return true;
  }
  function setFX(unit,patch) {
    const f=fx[unit-1]; if(!f) return false;
    assignNumbers(f,patch,{wet:[0,1]}); patchEffect(f,patch);
    if(['single','group','pattern'].includes(patch.mode)) f.mode=patch.mode;
    if(Array.isArray(patch.slots)) f.slots.forEach((slot,i)=>{if(patch.slots[i]) patchEffect(slot,patch.slots[i]);});
    return updateFX(unit);
  }
  function setFXSlot(unit,slot,patch) {
    const f=fx[unit-1]?.slots[slot-1]; if(!f) return false;
    patchEffect(f,patch); return updateFX(unit);
  }
  function resetFX(unit) {
    if(!fx[unit-1]) return false;
    fx[unit-1]=defaultFX(unit-1);return updateFX(unit);
  }
  function setFXUnitCount(count) {
    if((count!==2&&count!==4)||count===fxUnitCount) return false;
    fxUnitCount=count;
    if(graph) for(const d of decks.values()) for(let i=2;i<fx.length;i++) applyFX(d,i);
    changed(null,'fx-count'); return true;
  }
  function fadeTo(value,seconds=.6) {
    if(seconds<=0) {setMixer({crossfader:value}); return;}
    fade={from:mixer.crossfader,to:clamp(value,0,1),since:performance.now(),duration:seconds*1000};
  }

  function disposeVoice(voice, now, ramp=.012) {
    if(!voice) return;
    voice.node.onended=()=>{voice.node.disconnect();voice.level.disconnect();};
    voice.level.gain.cancelScheduledValues(now);
    voice.level.gain.setTargetAtTime(0,now,.002);
    voice.node.stop(voice.since>now?now:now+ramp);
  }
  function stop(d,now=time()) {
    for (const voice of d.voices) disposeVoice(voice,now);
    d.voices=[];
  }
  function voice(buffer,input,when,offset,rate,loop,amplitude) {
    const ctx=graph.ctx, node=ctx.createBufferSource(), level=gain(0);
    node.buffer=buffer; node.playbackRate.value=rate;
    if(loop) {node.loop=true; node.loopStart=loop.start; node.loopEnd=loop.end;}
    node.connect(level).connect(input);
    level.gain.setTargetAtTime(amplitude,when,.002);
    node.start(when,offset);
    return {node,level,since:when};
  }
  function supportsKeyLock(d,rate=d.rate) {
    const track=trackOf(d);
    if(!track || d.type==='remix' || typeof AudioBuffer!=='function') return false;
    const buffer=track.buffer;
    const samples=buffer ? buffer.length*buffer.numberOfChannels : track.duration*RATE*(d.type==='stem'?8:2);
    return rate===1 || samples*Float32Array.BYTES_PER_ELEMENT/rate<=128*1024*1024;
  }
  function playbackBuffers(d,reverse=false,rate=d.rate,lock=d.keyLock) {
    let buffers, scale=1;
    if(lock && rate!==1) {
      if(d.keyRender?.rate!==rate) {
        const guide=bufferFor(d.trackId), plan=stretchPlan(guide,rate);
        const source=d.type==='stem' ? d.stems.map((_,i)=>bufferFor(d.trackId,i)) : [guide];
        d.keyRender={rate,buffers:source.map(buffer=>stretchPCM(buffer,plan)),scale:guide.length/plan.outputLength};
      }
      const render=d.keyRender;
      if(reverse && !render.reverse) render.reverse=render.buffers.map(buffer=>reverseBuffer(buffer,false));
      buffers=reverse?render.reverse:render.buffers;
      scale=render.scale;
    } else {
      const source=d.type==='stem' ? d.stems.map((_,i)=>bufferFor(d.trackId,i)) : [bufferFor(d.trackId)];
      buffers=reverse?source.map(buffer=>reverseBuffer(buffer)):source;
    }
    return {buffers,scale};
  }
  function start(d,{buffers,scale}=playbackBuffers(d,d.gesture?.reverse),when=time()+256/graph.ctx.sampleRate) {
    const cursor=d.gesture??d, input=d.node?.trim??graph.preview;
    cursor.since=when;
    const loop=cursor.loop && {start:cursor.loop.start/scale,end:cursor.loop.end/scale};
    d.voices=cursor.reverse && cursor.anchor<=0 ? [] : buffers.map((buffer,i)=>{
      const last=(buffer.length-1)/buffer.sampleRate, sourceOffset=cursor.anchor/scale;
      const offset=cursor.reverse ? clamp(last-sourceOffset,0,last) : Math.min(sourceOffset,last);
      const stem=d.type==='stem'?d.stems[i]:null, amplitude=stem?(stem.muted?0:stem.level):1;
      return voice(buffer,input,when,offset,d.rate/scale,loop,amplitude);
    });
    const first=d.voices[0];
    if(!first) return;
    first.node.onended=()=>{
      if(d.voices[0]!==first) return;
      for (const v of d.voices) {v.node.onended=null; v.node.disconnect(); v.level.disconnect();}
      d.voices=[];
      if(!d.gesture) finishPlayback(d);
    };
  }
  function finishPlayback(d) {
    stop(d); d.gesture=null; d.loop=null; d.anchor=trackOf(d).duration; d.playing=false;
    d.meterTime=null; changed(d.id??null,'ended');
  }
  function move(d,seconds,buffers) {
    const duration=trackOf(d)?.duration??0;
    d.gesture=null;
    d.anchor=clamp(seconds,0,Math.max(0,duration-(d.playing?.001:0)));
    if(d.playing) {
      stop(d); start(d,buffers);
    }
  }
  function setPlaying(d,play) {
    if(!d || !trackOf(d) || d.playing===play || d.type==='remix' || (play && d===previewState && !previewAllowed())) return false;
    if(play) {
      try {boot();} catch(error) {emit('audioerror',{error});return false;}
      wake();
      if(d.anchor>=trackOf(d).duration) d.anchor=d.loop?.start??0;
      d.playing=true;
      start(d);
    } else {
      const now=time(); d.anchor=position(d,now);
      if(d.gesture) leaveGesture(d,d.anchor);
      stop(d,now); d.playing=false;
      d.meterTime=null;
    }
    changed(d.id??null,play?'play':'pause'); return true;
  }
  function load(id,trackId,seconds=0) {
    const d=decks.get(id);
    if(!d || d.playing || d.type==='remix' || (trackId!==null && !library.has(trackId))) return false;
    if(d.type==='stem' && trackId!==null && !scoreById.has(trackId)) return false;
    if(d.trackId===trackId) return false;
    cancelTempo(d);
    Object.assign(d,{trackId,anchor:clamp(seconds,0,library.get(trackId)?.duration??0),rate:1,loop:null,keyRender:null,logged:false,heard:0,startedAt:null,meterTime:null});
    if(trackId && !supportsKeyLock(d)) d.keyLock=false;
    changed(id,'load'); return true;
  }
  function seek(id,seconds) {
    const d=decks.get(id);
    if(!d || !trackOf(d) || !Number.isFinite(seconds)) return false;
    if(d.loop && (seconds<d.loop.start || seconds>=d.loop.end)) d.loop=null;
    move(d,seconds); changed(id,'seek'); return true;
  }
  function cancelTempo(d) {
    clearTimeout(d.tempoTimer);
    d.tempoTimer=null;
  }
  function anchorRateChange(d,now) {
    d.anchor=position(d,now); d.since=Math.max(now,d.since);
    if(d.gesture) {
      d.gesture.anchor=gesturePosition(d,now); d.gesture.since=Math.max(now,d.gesture.since);
    }
  }
  function applyRate(d,rate) {
    if(d.rate===rate) return;
    const buffers=d.keyLock && d.playing ? playbackBuffers(d,d.gesture?.reverse,rate) : null;
    const now=time(); anchorRateChange(d,now);
    d.rate=rate;
    if(buffers) {stop(d,now);start(d,buffers);}
    else for(const v of d.voices) v.node.playbackRate.setValueAtTime(rate,now);
    changed(d.id,'tempo');
  }
  function setRate(id,rate) {
    const d=decks.get(id);
    if(!d || !trackOf(d) || !Number.isFinite(rate)) return false;
    rate=clamp(rate,.25,4);
    if(d.keyLock && !supportsKeyLock(d,rate)) return false;
    cancelTempo(d);
    if(d.rate===rate) return true;
    if(d.keyLock && d.playing) {
      // Keep the current tempo audible during a drag; render only the settled value.
      d.tempoTimer=setTimeout(()=>{d.tempoTimer=null;applyRate(d,rate);},110);
    } else applyRate(d,rate);
    return true;
  }
  function setKeyLock(id,enabled) {
    const d=decks.get(id);
    if(!d || !supportsKeyLock(d) || typeof enabled!=='boolean' || Boolean(d.keyLock)===enabled) return false;
    const buffers=d.playing && d.rate!==1 ? playbackBuffers(d,d.gesture?.reverse,d.rate,enabled) : null;
    if(buffers) {
      const now=time();anchorRateChange(d,now);stop(d,now);
      start(d,buffers);
    }
    d.keyLock=enabled;
    if(!enabled) d.keyRender=null;
    changed(id,'key-lock'); return true;
  }
  function setLoop(id,startTime,endTime) {
    const d=decks.get(id), t=d&&trackOf(d);
    if(!t || !Number.isFinite(startTime) || !Number.isFinite(endTime)) return false;
    const start=clamp(startTime,0,t.duration), end=clamp(endTime,0,t.duration), at=position(d);
    if(end<start+.004) return false;
    d.loop={start,end}; move(d,at>=start&&at<end?at:start); changed(id,'loop');return true;
  }
  function clearLoop(id) {
    const d=decks.get(id); if(!d?.loop) return false;
    const at=position(d); d.loop=null; move(d,at); changed(id,'loop'); return true;
  }
  function setFlux(id,enabled) {
    const d=decks.get(id);
    if(!d || d.type==='remix' || d.flux===enabled || typeof enabled!=='boolean') return false;
    d.flux=enabled;
    if(!enabled && d.gesture && !d.gesture.reverse) finishGesture(d);
    else changed(id,'flux');
    return true;
  }
  // A gesture swaps only the audible source. The canonical forward cursor still drives sync and the clock.
  function startGesture(d,reverse,buffers,seconds,loop) {
    const now=time(), at=position(d,now);
    d.anchor=at; d.since=Math.max(now,d.since);
    stop(d,now);
    d.gesture={anchor:seconds??at,since:now,loop,reverse};
    start(d,buffers); changed(d.id,reverse?'reverse':'flux-gesture');
    return true;
  }
  function beginFlux(id,{position:seconds,loop=null}={}) {
    const d=decks.get(id);
    if(!d?.playing || !d.flux || d.gesture) return false;
    const duration=trackOf(d).duration;
    if(loop) {
      const start=clamp(loop.start,0,duration), end=clamp(loop.end,0,duration);
      if(!Number.isFinite(start)||!Number.isFinite(end)||end<start+.004) return false;
      loop={start,end};
      if(!(seconds>=start&&seconds<end)) seconds=start;
    }
    if(!Number.isFinite(seconds)) return false;
    return startGesture(d,false,playbackBuffers(d),clamp(seconds,0,Math.max(0,duration-.001)),loop);
  }
  function beginReverse(id) {
    const d=decks.get(id);
    if(!d?.playing || d.gesture) return false;
    return startGesture(d,true,playbackBuffers(d,true),null,null);
  }
  function leaveGesture(d,at) {
    d.gesture=null;
    if(d.loop && at>=d.loop.end) d.loop=null;
  }
  function finishGesture(d) {
    const buffers=playbackBuffers(d), now=time(), when=now+256/graph.ctx.sampleRate;
    const next=position(d,when);
    if(next>=trackOf(d).duration) {finishPlayback(d);return;}
    stop(d,now); leaveGesture(d,next); d.anchor=next;
    start(d,buffers,when); changed(d.id,'flux-release');
  }
  function endGesture(id,reverse) {
    const d=decks.get(id);
    if(d?.gesture?.reverse!==reverse) return false;
    finishGesture(d); return true;
  }
  function setDeckType(id,type) {
    const d=decks.get(id);
    if(!d || isLive(d) || d.type===type || !['track','stem','remix'].includes(type)) return false;
    if(type==='stem' && d.trackId && !scoreById.has(d.trackId)) return false;
    cancelTempo(d);
    d.type=type; d.loop=null; d.rate=1; d.anchor=0; d.keyRender=null;
    if(type==='remix') d.keyLock=false;
    for(const s of d.stems){s.level=1;s.muted=false;}
    if(type==='remix') d.slots=slotsFor();
    changed(id,'deck-type'); return true;
  }
  function setStem(id,slot,patch) {
    const d=decks.get(id), s=d?.stems[slot-1];
    if(d?.type!=='stem' || !s) return false;
    assignNumbers(s,patch,{level:[0,1]});
    if(typeof patch.muted==='boolean') s.muted=patch.muted;
    const v=d.voices[slot-1]; if(v) param(v.level.gain,s.muted?0:s.level);
    changed(id,'stem'); return true;
  }
  function remixRange(s) {
    const track=library.get(s.trackId);
    if(!track) return null;
    const beat=scoreById.get(s.trackId)?.beat??60/trackBpm(track);
    const start=s.part<0?0:16*beat;
    return {beat,start,end:Math.min(start+beat*(s.part>=4?4:8),track.duration)};
  }
  function remixWave(id,slot) {
    const s=decks.get(id)?.slots[slot-1], clip=s&&remixRange(s);
    if(!clip) return null;
    const key=`${s.trackId}:${s.part}:remix:${clip.end}`;
    return waves.get(key)??analyseWave(bufferFor(s.trackId,s.part),key,clip.start,clip.end);
  }
  function setRemixSlot(id,slot,patch) {
    const d=decks.get(id), s=d?.slots[slot-1];
    if(d?.type!=='remix'||!s) return false;
    if(Object.hasOwn(patch,'trackId') && patch.trackId!==s.trackId) {
      if(patch.trackId!==null && !library.has(patch.trackId)) return false;
      disposeVoice(s.voice,time()); s.voice=null; s.playing=false;
      s.trackId=patch.trackId; s.name=library.get(s.trackId)?.title??'Empty'; s.part=-1;
    }
    assignNumbers(s,patch,{level:[0,1]});
    if(patch.playing===true && !s.playing && s.trackId) {
      try {boot();} catch(error) {emit('audioerror',{error});return false;}
      wake();
      const b=bufferFor(s.trackId,s.part), {beat,start,end}=remixRange(s), c=clock();
      const when=time()+(c.phase<.06?0:(1-c.phase)*60/c.bpm);
      const rate=clamp(c.bpm*beat/60,.25,4);
      s.voice=voice(b,d.node.trim,when,start,rate,{start,end},s.level*.75);
      s.timing={beat,duration:end-start,at:when,anchor:0,rate};
      s.playing=true;
    } else if(patch.playing===false && s.playing) {
      disposeVoice(s.voice,time()); s.voice=null; s.playing=false;
    }
    if(s.voice) param(s.voice.level.gain,s.level*.75,Math.max(time(),s.voice.since));
    changed(id,'remix-slot'); return true;
  }
  function remixPosition(s,now) {
    const t=s.timing;
    return mod(t.anchor+Math.max(0,now-t.at)*t.rate,t.duration);
  }
  function getDeck(id) {
    const d=decks.get(id); if(!d) return null;
    const track=trackOf(d), base=gridBpm(track,gridFor(track)), now=time();
    const shadow=position(d,now), loop=d.gesture?d.gesture.loop:d.loop;
    const reverse=d.gesture?.reverse??false;
    return {id,type:d.type,trackId:d.type==='remix'?null:d.trackId,position:d.gesture?gesturePosition(d,now):shadow,playing:isLive(d),rate:d.rate,
      flux:d.flux||reverse,reverse,fluxPosition:d.gesture?shadow:null,
      keyLockAvailable:supportsKeyLock(d),keyLock:Boolean(d.keyLock && track && d.type!=='remix'),
      bpm:base ? base*d.rate : null,loop:loop&&{...loop},channel:{...d.channel},stems:d.stems.map(s=>({...s})),
      slots:d.slots.map(s=>{
        const {trackId,name,playing,level}=s, range=remixRange(s);
        return {trackId,name,playing,level,duration:range?range.end-range.start:0,
          position:playing?remixPosition(s,now):0,scheduled:playing&&now<s.voice.since};
      })};
  }
  function previewLoad(trackId) {
    const d=previewState;
    if(trackId===d.trackId || (trackId!==null && !library.has(trackId))) return false;
    if(d.playing) setPlaying(d,false);
    d.trackId=trackId; d.anchor=0;
    changed(null,'preview-load'); return true;
  }
  function previewPlay(trackId=previewState.trackId,seconds) {
    const d=previewState, t=library.get(trackId); if(!t || !previewAllowed()) return false;
    const at=seconds??(d.trackId===trackId&&position(d)<t.duration?position(d):0);
    if(d.playing) setPlaying(d,false);
    if(!previewAllowed()) return false;
    d.trackId=trackId; d.anchor=clamp(at,0,Math.max(0,t.duration-.001));
    return setPlaying(d,true);
  }
  function previewSeek(seconds) {
    if(!previewState.trackId || !Number.isFinite(seconds)) return false;
    move(previewState,seconds); changed(null,'preview-seek'); return true;
  }
  function routes() {
    const master=[], cue=[];
    for(const d of decks.values()) if(isLive(d) || Math.max(...measured[d.id])>.001) {
      const onMaster=d.channel.fader*xWeight(d.channel.assign)*mixer.master*(1-loopMix)>0;
      if(onMaster) master.push(d.id);
      if(mixer.volume>0 && ((d.channel.pfl && mixer.mix<1)||(onMaster && mixer.mix>0))) cue.push(d.id);
    }
    return {master,cue,preview:previewState.playing&&mixer.preview*mixer.volume>0?previewState.trackId:null};
  }

  // Measure only the track/stem signal, then apply its path to Master; Preview and Pattern Player cannot qualify it.
  function sampleFrame() {
    if(graph?.ctx.state!=='running') {
      for(const pair of Object.values(measured)) pair.fill(0);
      for(const d of decks.values()) d.meterTime=null;
      return;
    }
    const now=time();
    for(const d of decks.values()) if(d.gesture && position(d,now)>=trackOf(d).duration) finishPlayback(d);
    const bpm=clock(now).bpm;
    if(graph.fxBpm!==bpm) {
      graph.fxBpm=bpm;
      for(const d of decks.values()) fx.forEach((_,i)=>applyFX(d,i,false,bpm));
      for(const d of decks.values()) if(d.type==='remix') for(const s of d.slots) if(s.playing) {
        const t=s.timing, rate=clamp(bpm*t.beat/60,.25,4);
        t.anchor=remixPosition(s,now);t.at=Math.max(now,t.at);t.rate=rate;
        s.voice.node.playbackRate.setValueAtTime(rate,now);
      }
    }
    for (const key of meterKeys) peakPair(graph.meters[key],measured[key]);
    const mainWeight=mixer.master*db(mixer.headroom)*(1-loopMix);
    for (const d of decks.values()) {
      if(d.logged || !d.playing || d.type==='remix') continue;
      const old=d.meterTime; d.meterTime=now;
      const weight=d.channel.fader*xWeight(d.channel.assign)*mainWeight;
      if(old===null || now<=old || weight===0) continue;
      peakPair(d.node.trackMeter,d.node.historyPeak);
      if(Math.max(...d.node.historyPeak)*weight<.001) continue;
      d.startedAt??=Date.now(); d.heard+=Math.min(now-old,.075);
      if(d.heard>=mixer.historySeconds) {
        d.logged=true;
        emit('historyeligible',{deck:d.id,trackId:d.trackId,startedAt:d.startedAt,seconds:d.heard});
      }
    }
  }
  function frame(now) {
    if(fade) {
      const f=fade, mix=clamp((now-f.since)/f.duration,0,1);
      mixer.crossfader=f.from+(f.to-f.from)*mix;
      if(graph) for(const d of decks.values()) param(d.node.cross.gain,xWeight(d.channel.assign));
      if(mix===1) {fade=null;changed(null,'fade-end');}
    }
    sampleFrame(); emit('tick',now); requestAnimationFrame(frame);
  }

  function tap(input,callback) {
    const {ctx}=graph, node=ctx.createScriptProcessor(1024,2,2), sink=gain(0);
    node.onaudioprocess=event=>{
      const b=event.inputBuffer;
      callback(b.getChannelData(0),b.getChannelData(1),b.sampleRate,Math.max(0,ctx.currentTime-b.duration));
    };
    input.connect(node).connect(sink).connect(ctx.destination);
    return ()=>{node.onaudioprocess=null;input.disconnect(node);node.disconnect();sink.disconnect();};
  }
  function importedTempo(buffer) {
    const x=buffer.getChannelData(0), width=Math.round(buffer.sampleRate*.01);
    const n=Math.min(Math.floor(x.length/width),4500), onset=new Float32Array(n);
    let sum=0, old=0, peak=0;
    for(let i=0;i<n;i++) {
      let energy=0;
      for(let j=i*width;j<(i+1)*width;j+=4) energy+=x[j]*x[j];
      energy=Math.sqrt(energy/Math.ceil(width/4)); peak=Math.max(peak,energy);
      const change=Math.max(0,energy-old); onset[i]=change; sum+=change; old=energy;
    }
    if(n<400 || peak<.002 || sum<.1) return 0;
    let best=.2, lag=0;
    for(let k=36;k<=73;k++) {
      let corr=0, a=0, b=0;
      for(let i=k;i<n;i++) {const v=onset[i]-sum/n,w=onset[i-k]-sum/n; corr+=v*w; a+=v*v; b+=w*w;}
      const r=corr/Math.sqrt(a*b);
      if(r>best){best=r;lag=k;}
    }
    return lag?Math.round(60*buffer.sampleRate/(width*lag)*10)/10:0;
  }
  async function registerImport(file,metadata,announce) {
    if(metadata.id && library.has(metadata.id)) return library.get(metadata.id);
    const {ctx}=boot();
    const buffer=await ctx.decodeAudioData(await file.arrayBuffer());
    if(metadata.id && library.has(metadata.id)) return library.get(metadata.id);
    const title=metadata.title || file.name?.replace(/\.[^.]+$/,'') || 'Imported audio';
    const key=slug(title)||'audio';
    let id=metadata.id??`import-${key}`, index=2;
    while(library.has(id)) id=`import-${key}-${index++}`;
    const bpm=Number.isFinite(metadata.bpm)?metadata.bpm:importedTempo(buffer);
    const record={id,title,artist:metadata.artist??'',release:metadata.release??'',genre:metadata.genre??'',key:metadata.key??'',
      bpm,comment:metadata.comment??'',color:Number.isFinite(metadata.color)?metadata.color:190,duration:buffer.duration,beat:bpm?60/bpm:null,buffer,imported:true};
    library.set(id,record);
    if(announce) {emit('project',{action:'import',id,file}); changed(null,'import');}
    return record;
  }
  function removeTrack(id) {
    if([...decks.values()].some(d=>d.trackId===id||d.slots.some(s=>s.trackId===id&&s.playing))) return false;
    if(!library.has(id)) return false;
    if(previewState.trackId===id) {
      setPlaying(previewState,false);previewState.trackId=null;previewState.anchor=0;
    }
    for(const d of decks.values()) for(const s of d.slots) if(s.trackId===id) {s.trackId=null;s.name='Empty';}
    reversed.delete(library.get(id).buffer);
    library.delete(id);
    for(const key of waves.keys()) if(key.startsWith(`${id}:`)) waves.delete(key);
    for(let i=-1;i<=5;i++) {
      const key=`${id}:${i}`;
      reversed.delete(clips.get(key)); clips.delete(key);
    }
    emit('project',{action:'remove-track',id}); changed(null,'remove-track');return true;
  }

  MB.audio = {
    get context(){return graph?.ctx??null;}, get master(){return graph?.master??null;},
    enableHostedOutput,setHostWindowState,resumeLocalOutput,getLocalOutput,
    getLocalSinkGains(){
      return graph ? {master:graph.listenMaster.gain.value,cue:graph.listenCue.gain.value} : {master:0,cue:0};
    },
    resume,getDeck,load,play:id=>setPlaying(decks.get(id),true),pause:id=>setPlaying(decks.get(id),false),
    togglePlay:id=>setPlaying(decks.get(id),!decks.get(id)?.playing),seek,setRate,setLoop,clearLoop,setDeckType,setStem,setRemixSlot,remixWave,wave:waveform,
    setFlux,beginFlux,endFlux:id=>endGesture(id,false),beginReverse,endReverse:id=>endGesture(id,true),
    setKeyLock,
    canStem:id=>scoreById.has(id)&&library.has(id),
    getMixer:()=>({...mixer}),setMixer,setChannel,fadeTo,meters:()=>measured,routes,clock,setClock,sync,
    getFX(unit){
      const f=fx[unit-1];
      return f?{...f,slots:f.slots.map(slot=>({...slot}))}:null;
    },
    setFX,setFXSlot,resetFX,getFXUnitCount:()=>fxUnitCount,setFXUnitCount,
    patternInput(unit,id){
      if(!fx[unit-1] || unit>fxUnitCount || !decks.has(id)) return null;
      boot(); return decks.get(id).node.channelSum;
    },
    previewLoad,previewPlay,previewPause:()=>setPlaying(previewState,false),previewSeek,
    getPreview:()=>({trackId:previewState.trackId,playing:previewState.playing,position:position(previewState)}),
    importFile:(file,metadata={})=>registerImport(file,metadata,true),
    restoreImport:(file,metadata)=>registerImport(file,metadata,false),removeTrack,
    masterStream(){
      const g=boot();
      if(!g.stream) {g.stream=g.ctx.createMediaStreamDestination();g.master.connect(g.stream);}
      return g.stream.stream;
    },
    tapMaster(callback){return tap(boot().master,callback);},
    tapLoop(source,callback){const g=boot();return tap(source==='cue'?g.pflSum:g.drySum,callback);},
    loopInput:()=>boot().loopIn,
    setLoopMix(wet){loopMix=clamp(wet,0,1);applyMixer(false,false);changed(null,'loop-mix');}
  };
  requestAnimationFrame(frame);
})();
