import { faceState } from './face-state.js';
import { retainedPolygon } from './clip.js';
import { faceReference } from './reference.js';

export function groupForFace(groups,faceIndex) {
  return groups.find(group=>group.sources.some(source=>source.faceIndex===faceIndex))??null;
}

// Produces the locating overlays for the current selection. `highlightFace` is
// only ever a face that is actually visible: occluded or cut-away sources are
// still listed and sketched, but never painted as if the reviewer could see it.
export function sourceItems(model,plane,groups,selection,view) {
  if(!selection) return {items:[],highlightFace:-1,group:null};
  const items=[];
  let highlightFace=-1;

  if(selection.kind==='face') {
    const group=groupForFace(groups,selection.faceIndex);
    const source=group?.sources.find(candidate=>candidate.faceIndex===selection.faceIndex)??null;
    const state=faceState(model,plane,selection.faceIndex,{
      point:selection.samplePoint??null,
      segment:selection.samplePoint?null:(source?.world??null)
    },view).state;
    items.push({
      faceIndex:selection.faceIndex,
      line:selection.line,
      reference:faceReference(model,selection.faceIndex),
      segment:source?.segment??null,
      world:source?.world??null,
      state,
      emphasis:true,
      retained:retainedPolygon(model.triangles[selection.faceIndex],plane)
    });
    if(state==='visible') highlightFace=selection.faceIndex;
    return {items,highlightFace,group};
  }

  const group=groups.find(candidate=>candidate.key===selection.groupKey)??null;
  if(!group) return {items,highlightFace,group:null};
  for(const source of group.sources) {
    const emphasis=source.faceIndex===selection.locatedFace;
    const state=faceState(model,plane,source.faceIndex,{segment:source.world},view).state;
    items.push({
      faceIndex:source.faceIndex,
      line:source.line,
      reference:faceReference(model,source.faceIndex),
      segment:source.segment,
      world:source.world,
      state,
      emphasis,
      retained:retainedPolygon(model.triangles[source.faceIndex],plane)
    });
    if(emphasis&&state==='visible') highlightFace=source.faceIndex;
  }
  return {items,highlightFace,group};
}
