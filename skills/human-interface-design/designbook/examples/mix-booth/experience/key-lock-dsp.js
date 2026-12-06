(() => {
  'use strict';

  // WSOLA matches overlapping grains near each expected source position. A
  // shared plan keeps stereo and independently mixed STEM PCM in phase.
  function stretchPlan(guide,rate) {
    const {sampleRate,length}=guide, outputLength=Math.max(1,Math.round(length/rate));
    const hop=Math.round(sampleRate*.024), radius=Math.round(sampleRate*.012);
    const offsets=new Int32Array(Math.ceil(outputLength/hop));
    const stride=Math.max(1,Math.round(sampleRate/3500)), coarse=Math.max(stride,Math.round(sampleRate*.0008));
    const inputs=Array.from({length:Math.min(guide.numberOfChannels,2)},(_,i)=>guide.getChannelData(i));
    const available=Math.max(0,length-2*hop);
    for(let grain=1;grain<offsets.length;grain++) {
      const expected=Math.min(length-1,Math.round(grain*hop*rate)), previous=offsets[grain-1]+hop;
      if(previous+hop>=length || expected>available) {offsets[grain]=expected;continue;}
      const low=Math.max(0,expected-radius), high=Math.min(available,expected+radius);
      let best=expected, score=-Infinity, energy=0;
      for(const input of inputs) for(let j=0;j<hop;j+=stride) energy+=input[previous+j]**2;
      if(energy<1e-7) {offsets[grain]=best;continue;}
      function compare(candidate) {
        let dot=0, other=0;
        for(const input of inputs) for(let j=0;j<hop;j+=stride) {
          const a=input[previous+j], b=input[candidate+j];
          dot+=a*b;other+=b*b;
        }
        const rank=dot/Math.sqrt(energy*other+1e-20)-.045*Math.abs(candidate-expected)/radius;
        if(rank>score) {score=rank;best=candidate;}
      }
      compare(expected);
      for(let j=low;j<=high;j+=coarse) compare(j);
      const coarseBest=best;
      const fine=Math.max(1,Math.floor(stride/2));
      for(let j=Math.max(low,coarseBest-coarse+1);j<=Math.min(high,coarseBest+coarse-1);j+=fine) compare(j);
      const fineBest=best;
      for(let j=Math.max(low,fineBest-fine+1);j<=Math.min(high,fineBest+fine-1);j++) compare(j);
      offsets[grain]=best;
    }
    const fade=new Float32Array(hop);
    for(let i=0;i<hop;i++) fade[i]=.5-.5*Math.cos(Math.PI*i/hop);
    return {offsets,hop,fade,outputLength};
  }
  function stretchPCM(source,{offsets,hop,fade,outputLength}) {
    const {sampleRate,numberOfChannels}=source;
    const result=new AudioBuffer({length:outputLength,sampleRate,numberOfChannels});
    for(let ch=0;ch<numberOfChannels;ch++) {
      const input=source.getChannelData(ch), output=result.getChannelData(ch);
      output.set(input.subarray(0,Math.min(hop,outputLength)));
      for(let grain=1,out=hop;out<outputLength;grain++,out+=hop) {
        const a=offsets[grain-1]+hop, b=offsets[grain], count=Math.min(hop,outputLength-out);
        for(let j=0;j<count;j++) {
          const x=input[a+j]??0, y=input[b+j]??0;
          output[out+j]=x+(y-x)*fade[j];
        }
      }
    }
    return result;
  }

  window.MixBooth.keyLockDSP = {stretchPlan,stretchPCM};
})();
