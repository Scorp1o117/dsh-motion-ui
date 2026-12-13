// User-facing fence presentation. The raw diagnostic belongs to the model: it is
// delivered through motion-repair/fence-feedback, never pasted into the reply.
export const FENCE_FAILURE_TEXT='界面未生成，请检查交付内容。';
export const MARKER_MISSING_TEXT='引用的界面未找到，正在修复。';
// Same clean sentence as the failed render-tool path (src/view.js); the internal
// diagnostic stays on candidate.error for the repair channel only.
export function fenceNoticeText(candidate){
 if(!candidate)return '';
 if(candidate.notice)return candidate.notice;
 return candidate.error?FENCE_FAILURE_TEXT:'';
}
// A marker is a delivery only when the cited document is really saved (the server
// side of this is #10). One turn with several misses still gets one line.
export function missingMarkerNotice(raws,knownIds){
 const known=knownIds instanceof Set?knownIds:new Set(knownIds??[]);
 for(const raw of raws??[]){const id=typeof raw==='string'?raw.trim():'';if(id&&!known.has(id))return MARKER_MISSING_TEXT}
 return '';
}
export function markerNoticeCandidate(turn,raws,knownIds){
 const notice=missingMarkerNotice(raws,knownIds);
 return notice?{key:`${turn}:marker:missing`,raw:'',document:undefined,error:undefined,notice}:null;
}
