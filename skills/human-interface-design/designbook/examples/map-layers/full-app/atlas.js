(() => {
  const svg = (points) => points.map(point => point.join(',')).join(' ');
  const places = {
    sentinel: {name:'Sentinel Bridge', aliases:['Sentinel','bridge','Old Quay crossing'], point:[715,411], bounds:[550,270,948,560], scale:2.2, category:'spreading', polygon:[[573,280],[678,242],[785,315],[774,410],[706,450],[620,399]], attributes:{District:'Old Quay', '1836 survey':'Ferry between Old Quay and East Bank, landing upstream of the modern bridge', 'Modern access':'Road bridge, Old Quay to East Bank', 'Rise scenarios':'1 ft reaches the east approach; 3 ft also reaches the west ramp.'}},
    ferry: {name:'Ferry Reach', aliases:['Ferry','ferry landing','footbridge','south reach'], point:[529,711], bounds:[222,490,735,891], scale:1.85, category:'controlled', polygon:[[529,628],[604,609],[643,692],[602,778],[504,823],[445,781],[482,720]], attributes:{District:'Southfields', '1836 survey':'Ferry boats landed west of Ferry Island', 'Modern access':'Landward path from Greywater Trail on the east bank, via the lower footbridge', 'Rise scenarios':'3 ft covers the low dock; 6 ft reaches the lower footbridge ramp.'}},
    canal: {name:'Canal Lock', aliases:['Canal','lock','sluice','Lock District'], point:[1127,305], bounds:[887,142,1369,482], scale:2.05, category:'epidemic', polygon:[[1070,276],[1166,201],[1265,229],[1290,323],[1209,402],[1104,388]], attributes:{District:'Lock District', '1836 survey':'Tidal inlet with a quay, below the old Canal Crossing', 'Modern access':'Lock gate connects the inlet to Greywater River, northeast and upstream of Ferry Reach', 'Rise scenarios':'The 6 ft shoreline extends past the west gate apron.'}},
    'ferry-island': {name:'Ferry Island', aliases:['Ferry','island'], point:[400,680], bounds:[318,605,493,756], scale:2.6, category:'spreading', polygon:[[372,654],[393,648],[425,653],[446,671],[440,693],[409,717],[384,717],[359,699],[354,679]], attributes:{District:'Southfields', 'Modern access':'Small island beneath the footbridge; not the landward trail access.'}},
    millbank: {name:'Millbank Common', aliases:['Millbank','common','park'], point:[352,313], bounds:[222,187,491,440], scale:2.1, category:'controlled', polygon:[[248,241],[351,222],[442,278],[415,377],[323,415],[257,357]], attributes:{District:'Millbank', 'Modern access':'Common above the west bank; enter from Foundry Avenue.'}},
    'north-wharf': {name:'North Wharf', aliases:['wharf','quay','north'], point:[834,165], bounds:[685,53,995,303], scale:2.1, category:'epidemic', polygon:[[708,126],[795,91],[938,104],[965,157],[895,218],[770,256],[720,229]], attributes:{District:'North Wharf', 'Modern access':'Public quay on the northwest shore, downstream of the lock.'}},
    'east-bank': {name:'East Bank', aliases:['green','Sentinel Green','east'], point:[923,568], bounds:[764,435,1087,715], scale:2.1, category:'spreading', polygon:[[830,531],[896,497],[987,485],[1066,539],[1014,637],[917,669],[819,632]], attributes:{District:'East Bank', 'Modern access':'East approach to Sentinel Bridge connects to Greywater Trail.'}},
    'ridge-park': {name:'Ridge Park', aliases:['Ridge','park','Ridge Avenue'], point:[1111,702], bounds:[930,557,1271,846], scale:2.05, category:'controlled', polygon:[[1049,651],[1155,605],[1258,644],[1265,738],[1145,790],[1036,749]], attributes:{District:'Ridge Park', 'Modern access':'Inland park on higher ground, reached from Ridge Avenue.'}},
    'survey-title': {name:'Survey title sheet', aliases:['title','survey','title sheet','Greywater Valley'], point:[1028,796], bounds:[852,655,1274,941], scale:1.65, attributes:{Edition:'Greywater River Survey, 1836'}}
  };
  const categories = {
    controlled:{name:'Controlled', color:'#86aa69', line:'#476334'},
    spreading:{name:'Spreading', color:'#f3bb61', line:'#936029'},
    epidemic:{name:'Epidemic', color:'#cf796a', line:'#873e3b'}
  };
  const layers = {
    '1ft':{name:'1 ft sea level rise', color:'#4ebce9', description:'Low dock and east bridge approach'},
    '3ft':{name:'3 ft sea level rise', color:'#1285cd', description:'Quays and low trails'},
    '6ft':{name:'6 ft sea level rise', color:'#2854af', description:'Extended floodplain and lower ramps'}
  };
  const home = {x:750,y:468,scale:1};
  const boundary = {minX:30,minY:40,maxX:1480,maxY:920,minScale:1,maxScale:5};
  for (const [id, place] of Object.entries(places)) {
    place.id = id;
    place.geometry = place.polygon ? {type:'Polygon', points:place.polygon} : {type:'Point', point:place.point};
  }

  const west = 'M-800 -800H2300V-140L1648 -109 1507 -29 1376 34 1250 55 1181 82 1094 104 1067 123 996 140 957 173 912 188 876 218 833 229 771 261 750 284 703 298 683 321 641 339 615 361 594 378 565 403 547 432 519 460 473 482 456 508 407 533 391 560 350 568 315 594 270 604 238 626 172 637 119 671 34 683 -92 725 -800 900Z';
  const east = 'M2300 -55 1580 83 1430 86 1370 102 1328 129 1296 157 1245 171 1228 202 1182 212 1171 236 1139 254 1133 279 1103 290 1094 317 1072 324 1054 357 1013 373 997 380 987 413 955 423 933 452 880 482 842 491 790 518 756 541 721 548 704 574 676 580 660 609 628 622 616 645 586 655 558 681 528 696 504 730 472 740 443 783 403 794 384 825 341 844 329 875 261 899 229 929 -800 1190V1600H2300Z';
  const inlet = 'M1104 295 1144 301 1153 323 1190 353 1205 374 1191 390 1171 372 1157 349 1123 328 1098 308Z';
  const roads = [
    ['M-114 355C37 299 123 267 215 262S406 269 478 215 658 131 744 124 888 91 991 33 1218 -61 1578 -98','Broad Street',159,271,-10],
    ['M-25 591 105 537 258 468 408 400 509 354 591 315 676 275 813 214 951 155 1003 115 1168 16 1350 -109','Wharf Road',467,374,-25],
    ['M188 729C193 653 247 613 277 526S367 344 402 257 476 111 479 -48','Foundry Avenue',340,396,-63],
    ['M477 501 506 425 564 349 586 282 602 219 681 113 706 21 752 -54','Mill Road',569,333,-59],
    ['M649 336 670 231 699 187 723 165 815 122 853 104 874 77 879 12 898 -67','Kingsway',672,222,-60],
    ['M791 524 825 571 861 591 907 612 1022 611 1142 574 1259 545 1380 510 1591 438 1834 390','Ridge Avenue',1056,599,-18],
    ['M477 929 548 883 635 833 693 818 830 798 965 753 1045 704 1153 647 1355 611 1565 634','Valley Turnpike',967,751,-28],
    ['M652 925 704 871 744 794 786 730 805 673 819 621 856 570 908 518 986 464 1047 403 1115 356 1204 321 1372 227 1487 174 1616 112','East Shore Road',831,606,-49],
    ['M1040 966 1093 882 1146 797 1177 709 1227 644 1278 560 1284 520 1263 433 1254 377 1247 269 1262 223 1298 171 1331 109','Lock Street',1267,469,74],
    ['M1470 959 1472 818 1426 701 1402 621 1416 569 1441 521 1434 461 1418 363 1414 285 1384 214 1370 146 1405 91','Old Post Road',1412,369,80]
  ];
  const trails = [
    ['M326 594 348 584 393 575 408 550 464 519 481 490 523 472 553 437 571 406 610 382 627 367 650 355 675 342 694 321 721 310 752 302 783 277 831 254 877 242 898 221 951 192 979 160','Quayside Walk',503,480,-27],
    ['M438 811 468 793 487 758 518 750 539 722 573 707 600 675 638 664 653 636 681 628 698 599 719 598 742 569 781 559 811 537 846 516 891 504 938 477 960 452 990 443 1019 400 1071 383 1092 342','Greywater Trail',678,625,-23]
  ];
  const districts = [
    ['Millbank',473,258,-27,'M-300 44 269 61 385 176 343 341 259 490 190 620 -300 911Z'],
    ['Old Quay',492,333,-47,'M190 620 259 490 343 341 385 176 568 178 669 250 644 358 510 601 221 739Z'],
    ['North Wharf',825,160,-24,'M269 61 555 -170 1000 -250 1437 -210 1438 -23 976 205 669 250 568 178 385 176Z'],
    ['East Bank',933,587,18,'M467 1030 645 805 704 574 842 459 1000 383 1002 467 1037 582 1023 712 989 909 1010 1180Z'],
    ['Lock District',1283,316,64,'M1000 383 1200 170 1425 69 1772 35 1721 339 1518 490 1312 562 1037 582 1002 467Z'],
    ['Southfields',683,784,-31,'M-19 1220 577 718 704 574 645 805 467 1030 589 1181Z'],
    ['Ridge Park',1180,701,-14,'M1010 1180 989 909 1023 712 1037 582 1312 562 1518 490 1721 339 1975 250 2060 1340Z']
  ];
  const docks = [[615,364,-35,8],[700,314,-34,7],[866,224,-26,5],[993,149,-26,7],[481,477,-26,6],[381,565,-22,5],[195,638,-19,5],[1009,384,145,9],[1118,293,151,5],[923,458,151,6],[852,494,151,4],[743,556,148,6],[639,624,148,6],[488,740,140,5]];
  const themes = {
    historic:{water:'#dac9a0',ground:'#e5d6b4',shore:'#786548',parcel:'#92805a',road:'#eee1bf',main:'#ddcb9d',label:'#50432b',park:'#cec9a4',dock:'#9b8763',channel:'#9b8864'},
    night:{water:'#1a3859',ground:'#242a31',shore:'#63859b',parcel:'#3e464f',road:'#6a7379',main:'#ce995d',label:'#f3eee2',park:'#263e38',dock:'#89989b',channel:'#537995'},
    noon:{water:'#547b83',ground:'#82936c',shore:'#c5b598',parcel:'#4d6244',road:'#aaa99c',main:'#c2baa6',label:'#f4f1df',park:'#596e4d',dock:'#bcb097',channel:'#74999d'},
    thematic:{water:'#b9dbe8',ground:'#eeece3',shore:'#8db3bf',parcel:'#cbc8bd',road:'#f3f0e9',main:'#faf6ee',label:'#514b42',park:'#dddfcb',dock:'#bdc6bc',channel:'#89bbc9'}
  };
  const boundsRect = 'x="-1200" y="-1100" width="4400" height="3500"';
  const stroke = (d,color,width,extra='') => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" ${extra}/>`;
  const label = (name,x,y,color,halo,size,angle=0,extra='') => `<text x="${x}" y="${y}" fill="${color}" stroke="${halo}" stroke-width="3.5" paint-order="stroke" font-size="${size}" transform="rotate(${angle} ${x} ${y})" ${extra}>${name}</text>`;
  const island = svg(places['ferry-island'].polygon);
  const inset = 'M1410 -40C1350 63 1263 93 1150 145S899 253 804 312 673 399 615 455 503 540 429 573 202 659 151 747 -10 806 -86 828';
  const crossing = {
    sentinel:'M624 353 648 358 682 381 713 405 738 424 781 452 806 475 840 494 856 515',
    ferry:'M314 604 342 638 383 681 432 710 469 733 490 750',
    canal:'M871 220 911 237 955 258 990 275 1031 291 1079 312'
  };
  const parcels = (prefix, mode, t) => districts.map(([,x,y,a], i) => {
    const historic = mode === 'historic', aerial = mode === 'noon';
    const w=24+i*3, h=22+i%3*4;
    const lots = Array.from({length:16}, (_,k) => {
      const xx=k%4*w, yy=Math.floor(k/4)*h;
      const r=(k*7+i*11)%13;
      const roofs=aerial ? ['#a09979','#826f62','#b6ae99','#586747'] : [t.ground,t.parcel];
      return `<path d="M${xx} ${yy}h${w}v${h}H${xx}z" fill="none" stroke="${t.parcel}" stroke-width="${aerial?2.2:1}"/>
        <path d="M${xx+w*.52} ${yy+2}v${h-4}m-${w*.52-2} -${h*.43}h${w-4}" fill="none" stroke="${t.parcel}" stroke-width=".65" opacity="${historic?.75:.24}"/>
        <rect x="${xx+3+r%3}" y="${yy+4}" width="${6+r%5}" height="${6+r%8}" fill="${roofs[r%roofs.length]}" opacity="${aerial?.86:.32}"/>
        ${aerial ? `<circle cx="${xx+w-5}" cy="${yy+4+r%5}" r="${2+r%3}" fill="#4f653e" opacity=".8"/>` : ''}`;
    });
    return `<pattern id="${prefix}-${mode}-plots-${i}" width="${4*w}" height="${4*h}" patternUnits="userSpaceOnUse" patternTransform="translate(${x} ${y}) rotate(${a})"><rect width="${4*w}" height="${4*h}" fill="${t.ground}"/>${lots.join('')}</pattern>`;
  }).join('');
  const majorParks = ['M309 298 370 273 398 298 370 346 339 376 312 350Z','M879 546 916 532 945 576 926 600 886 580Z','M1034 668 1069 625 1127 613 1162 638 1141 690 1122 722 1059 743 1027 710Z','M1287 363 1317 351 1343 374 1331 418 1295 426Z'];
  const roadArt = (t, historic) => roads.map(([d,n,x,y,a], i) => historic && [4,6,7].includes(i) ? '' : `${stroke(d,t.parcel,historic?4.25:6)}${stroke(d,i%3===0?t.main:t.road,historic?2.6:4)}${label(n,x,y,t.label,t.ground,11,a)}`).join('');
  const routeArt = (t, historic) => historic ? `
    ${stroke('M691 307 Q763 352 794 429', '#746044',2.3,'stroke-dasharray="5 4"')}
    ${stroke('M690 307l20 14 M791 423l10 21', '#725939',3.2)}
    ${label('Old Quay Ferry',738,366,t.label,t.water,13,38)}
    ${stroke('M293 614Q367 585 434 623T551 676','#746044',2,'stroke-dasharray="5 4"')}
    ${label('Ferry to Southfields',397,604,t.label,t.water,10,21)}
    ${stroke(crossing.canal,t.label,2.2)}${label('Canal Crossing',961,255,t.label,t.water,11,24)}` : `
    ${[crossing.sentinel,crossing.ferry,crossing.canal].map(d=>stroke(d,t.ground,11)+stroke(d,t.label,8)+stroke(d,t.main,5)).join('')}
    ${label('Sentinel Bridge',721,391,t.label,t.water,13,34)}
    ${label('Ferry Reach Footbridge',409,690,t.label,t.water,9,41)}
    ${label('Canal Crossing',959,252,t.label,t.water,11,24)}
    ${stroke('M1100 306l26 10m-19-15l17 5 M1126 316l15 4',t.label,4)}
    ${label('Canal Lock',1161,310,t.label,t.ground,10,30)}`;
  function themeArt(prefix, mode) {
    const t = themes[mode], historic = mode === 'historic', noon = mode === 'noon';
    return `<g stroke-linecap="round" stroke-linejoin="round" text-anchor="middle" font-family="${historic?'Georgia,serif':'system-ui,sans-serif'}">
      <rect ${boundsRect} fill="${t.water}"/>${historic?`<rect ${boundsRect} fill="url(#${prefix}-waves)"/>`:''}
      ${historic ? [12,20,28].map(width=>stroke(west,t.shore,width,'opacity=".08"')+stroke(east,t.shore,width,'opacity=".08"')).join('') : ''}
      ${stroke(inset,t.channel,historic?.8:1.4,'stroke-dasharray="7 4"')}
      <path d="${west}" fill="${t.ground}"/><path d="${east}" fill="${t.ground}"/>
      <g clip-path="url(#${prefix}-banks)">
        ${districts.map(([,x,y,a,d],i)=>`<path d="${d}" fill="url(#${prefix}-${mode}-plots-${i})"/>`).join('')}
        ${noon ? `<rect ${boundsRect} fill="url(#${prefix}-terrain)" opacity=".43"/>` : ''}
        ${majorParks.map(d=>`<path d="${d}" fill="${t.park}" stroke="${t.shore}" stroke-width=".85"/>`).join('')}
        ${roadArt(t,historic)}
      </g>
      <path d="${west}" fill="none" stroke="${t.shore}" stroke-width="2"/>
      <path d="${east}" fill="none" stroke="${t.shore}" stroke-width="2"/>
      <path d="${inlet}" fill="${t.water}" stroke="${t.shore}" stroke-width="1.8"/>
      <polygon points="${island}" fill="${t.park}" stroke="${t.shore}" stroke-width="1.7"/>
      ${mode==='thematic'?'':label('Ferry Island',398,713,t.label,t.park,9)}
      ${docks.map(([x,y,a,n],i)=>historic&&i%3===1?'':`<path transform="translate(${x} ${y}) rotate(${a})" stroke="${t.dock}" stroke-width="2" d="${Array.from({length:n},(_,j)=>`M${j*5} 0v${(i+j)%4*2+5}`).join(' ')}"/>`).join('')}
      ${mode==='thematic'?'':districts.map(([n,x,y])=>label(historic?n:n.toUpperCase(),x,y,t.label,t.ground,16,historic?-21:0,'letter-spacing="1.65" font-weight="650"')).join('')}
      ${!historic?trails.map(([d,n,x,y,a])=>`${stroke(d,mode==='thematic'?'#789466':'#a8ba83',2,'stroke-dasharray="4 3"')}${label(n,x,y,t.label,t.ground,9,a)}`).join(''):''}
      ${label('Greywater River',870,323,t.label,t.water,19,-27,'font-style="italic" letter-spacing="2"')}
      ${mode==='thematic'?'':label('Ferry Reach',482,634,t.label,t.water,12,-25,'font-style="italic"')}
      ${mode==='thematic'?Object.values(crossing).map(d=>stroke(d,t.label,4)).join(''):routeArt(t,historic)}
      ${historic?`<g transform="translate(1010 790)" fill="none" stroke="#8e7b55"><rect x="-116" y="-59" width="232" height="118" fill="#e7d8b7" stroke-width="1.2"/><rect x="-109" y="-52" width="218" height="104" stroke-width=".7"/>${label('SURVEY OF THE',0,-21,'#685435','#e7d8b7',9,0,'letter-spacing="2"')}${label('Greywater River',0,5,'#4d3d26','#e7d8b7',20)}${label('DRAWN IN 1836',0,32,'#685435','#e7d8b7',9,0,'letter-spacing="2"')}</g>`:''}
    </g>`;
  }
  const extent = {
    '1ft':'M225 621 315 586 393 547 485 491 582 398 667 340 760 268 858 220 971 154 1014 171 899 245 805 332 729 407 632 500 546 562 497 601 477 664 531 690 602 652 679 607 734 545 826 483 912 446 980 390 1024 353 1094 291 1131 266 1159 309 1091 369 1041 430 970 468 900 532 826 554 775 623 702 655 651 709 564 745 468 802 365 793 312 744 251 728Z',
    '3ft':'M204 593 326 540 431 505 516 452 581 376 624 322 729 274 809 201 944 145 1023 102 1082 161 983 214 921 269 841 325 772 389 689 482 588 543 495 610 489 645 545 672 604 628 687 580 724 510 791 485 873 412 965 381 1036 311 1100 256 1191 216 1237 283 1158 349 1113 415 1007 467 968 532 865 577 807 619 760 677 685 715 624 755 498 845 404 866 295 778 203 710Z',
    '6ft':'M177 548 315 511 421 462 494 420 530 363 604 288 707 227 770 175 863 153 983 91 1080 69 1140 142 1057 225 974 281 873 338 814 405 694 503 574 572 533 620 560 645 614 598 682 553 732 495 790 443 886 401 945 338 1016 287 1101 214 1220 165 1284 213 1313 306 1213 377 1153 457 1069 500 1005 566 913 620 849 684 773 723 704 782 598 846 483 906 380 909 298 836 204 773 154 650Z'
  };
  function definitions(prefix) {
    return `
      <clipPath id="${prefix}-banks"><path d="${west}"/><path d="${east}"/><polygon points="${island}"/></clipPath>
      <pattern id="${prefix}-waves" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(-25)"><path d="M0 .5h5" stroke="#796848" stroke-width=".6" opacity=".22"/></pattern>
      <filter id="${prefix}-slope"><feTurbulence type="fractalNoise" baseFrequency=".018 .028" numOctaves="3" seed="12"/><feColorMatrix type="matrix" values=".55 0 0 0 .05 .4 0 0 0 .14 .27 0 0 0 .065 .55 0 0 0 .15"/></filter>
      <pattern id="${prefix}-terrain" width="220" height="190" patternUnits="userSpaceOnUse"><rect width="220" height="190" filter="url(#${prefix}-slope)"/></pattern>
      ${Object.entries(themes).map(([mode,t])=>`${parcels(prefix,mode,t)}<g id="${prefix}-${mode}">${themeArt(prefix,mode)}</g>`).join('')}
      ${Object.entries(layers).map(([id,layer])=>`<g id="${prefix}-${id}" clip-path="url(#${prefix}-banks)"><path d="${extent[id]}" fill="${layer.color}" stroke="${layer.color}" fill-opacity=".73" stroke-width="2.3"/></g>`).join('')}
      <g id="${prefix}-thematic-features" font-family="system-ui,sans-serif" text-anchor="middle">
        ${Object.values(places).filter(p=>p.polygon).map(p=>{const c=categories[p.category];return `<polygon points="${svg(p.polygon)}" fill="${c.color}" stroke="${c.line}" stroke-width="1.85" fill-opacity=".77"/>${label(p.name,p.point[0],p.point[1]-22,'#241e18','#fffaf0',16,0,'font-weight="620"')}`;}).join('')}
      </g>`;
  }
  function hitThematic(x, y) {
    for (const place of Object.values(places)) {
      if (!place.polygon) continue;
      let inside = false;
      for (let i = 0, j = place.polygon.length-1; i < place.polygon.length; j=i++) {
        const [ax,ay] = place.polygon[i], [bx,by] = place.polygon[j];
        if ((ay > y) !== (by > y) && x < (bx-ax)*(y-ay)/(by-ay)+ax) inside = !inside;
      }
      if (inside) return place.id;
    }
    return null;
  }
  window.GreywaterAtlas = {home,boundary,places,categories,layers,definitions,hitThematic};
})();
