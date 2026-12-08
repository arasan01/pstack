'use strict';

const RoomHomes = (() => {
  const furnishing = ([id,name,kind,w,d,h,color,category]) => ({id,name,kind,w,d,h,color,category,elevation:0});
  const catalog = [
    ['sofa','Sofa','sofa',218,88,84,'#b8a98f','Living room'],
    ['coffee-table','Coffee table','table',110,58,42,'#ad7644','Living room'],
    ['armchair','Armchair','chair',81,79,83,'#86967a','Living room'],
    ['sideboard','Sideboard','cabinet',133,47,91,'#987153','Living room'],
    ['bookcase','Filled bookcase','shelf',85,35,180,'#82604b','Living room'],
    ['console','Oak console','cabinet',90,38,76,'#aa845c','Living room'],
    ['plant','Potted plant','plant',50,50,82,'#6a8953','Living room'],
    ['dining-table','Dining table','dining',124,82,75,'#a27e59','Kitchen'],
    ['chair','Dining chair','seat',46,46,87,'#b5946d','Kitchen'],
    ['work-table','Work table','dining',142,68,74,'#a27e59','Study'],
    ['desk-chair','Desk chair','chair',58,58,86,'#86967a','Study']
  ].map(furnishing);
  const byId = new Map(catalog.map(item=>[item.id,item]));
  const orbit = (yaw,pitch) => ({yaw:yaw*Math.PI/180,pitch:pitch*Math.PI/180,zoom:1});
  const fixture = (id,name,layout,initialCamera,items,walkway,labels) => ({
    id,name,layout:RoomGeometry.layout(layout),initialCamera,walkway,labels,
    furniture:items.map(([model,x,y,pieceId=model,displayName=byId.get(model).name])=>({ ...byId.get(model),id:pieceId,name:displayName,x,y }))
  });
  return {catalog, homes:[
    fixture('linden','Linden apartment',{w:740,d:475,windowX:110,windowW:200,doorX:534,rug:[39,118,315,272],floor:0},orbit(-28,39),[
      ['sofa',195,80],['coffee-table',390,228],['armchair',107,328],['sideboard',477,35],['bookcase',684,35],['dining-table',565,247],['chair',563,177,'chair-north','Chair (north)'],['chair',564,318,'chair-south','Chair (south)'],['plant',679,389]
    ],['coffee-table','dining-table',90],[['LIVING',207,419],['DINING',548,398]]),
    fixture('cedar','Cedar loft',{w:550,d:410,windowX:65,windowW:160,doorX:368,rug:[35,140,282,222],floor:1},orbit(25,47),[
      ['work-table',158,59],['desk-chair',160,132],['bookcase',480,32],['armchair',129,278],['coffee-table',231,278],['plant',504,319]
    ],null,[['STUDIO',288,128],['READING',210,343]])
  ]};
})();
