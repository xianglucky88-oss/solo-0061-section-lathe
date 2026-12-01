function cutMatches(selection,plane) {
  return selection.cut.axis===plane.axis
    && selection.cut.invert===plane.invert
    && selection.cut.value===plane.value;
}

export function validateSelection(selection,{modelToken,faceCount,plane,groups}) {
  if(!selection) return {selection:null,notice:''};
  if(selection.modelToken!==modelToken) {
    return {selection:null,notice:'工件已更换，已清除上一条定位。'};
  }
  if(!cutMatches(selection,plane)) {
    return {selection:null,notice:'切面已移动或改向，已清除上一条定位。'};
  }
  if(selection.kind==='segment') {
    const group=groups.find(candidate=>candidate.key===selection.groupKey);
    if(!group) return {selection:null,notice:'原交线不再存在，已清除定位。'};
    const locatedFace=selection.locatedFace!==null&&group.sources.some(source=>source.faceIndex===selection.locatedFace)
      ?selection.locatedFace:null;
    return {selection:{...selection,locatedFace},notice:''};
  }
  if(!Number.isInteger(selection.faceIndex)||selection.faceIndex<0||selection.faceIndex>=faceCount) {
    return {selection:null,notice:'原面不再存在，已清除定位。'};
  }
  return {selection,notice:''};
}

export function faceSelection({modelToken,plane,faceIndex,line,groupKey,samplePoint}) {
  return {
    kind:'face',modelToken,faceIndex,line,groupKey,samplePoint,
    cut:{axis:plane.axis,invert:plane.invert,value:plane.value}
  };
}

export function segmentSelection({modelToken,plane,groupKey}) {
  return {
    kind:'segment',modelToken,groupKey,locatedFace:null,
    cut:{axis:plane.axis,invert:plane.invert,value:plane.value}
  };
}
