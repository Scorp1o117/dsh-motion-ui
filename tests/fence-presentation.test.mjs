import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolveSettledFence} from '../lib/delivery.js';
import {FENCE_FAILURE_TEXT,MARKER_MISSING_TEXT,fenceNoticeText,markerNoticeCandidate,missingMarkerNotice} from '../lib/fence-display.js';

const fenceSource=readFileSync(new URL('../src/fence-view.js',import.meta.url),'utf8');

test('a broken fence shows one clean sentence while the parser diagnostic stays model-facing',()=>{
 const broken=resolveSettledFence({language:'dsh-ui',raw:'placeholde',complete:true});
 assert.equal(broken.valid,false);
 const diagnostic=broken.diagnostics.map(d=>d.message).join('; ');
 // The model still receives the parser wording through motion-repair/fence-feedback.
 assert.match(diagnostic,/Invalid JSON/);assert.match(diagnostic,/Unexpected token/);
 const candidate={key:'3:0:0',raw:'placeholde',document:undefined,error:diagnostic};
 const text=fenceNoticeText(candidate);
 assert.equal(text,FENCE_FAILURE_TEXT);
 for(const leak of ['Invalid JSON','Unexpected token','placeholde','JSON at position','is not valid JSON'])assert.ok(!text.includes(leak),'user text leaked '+leak);
 assert.equal(fenceNoticeText({key:'3:0:1',raw:'{}',document:{version:1,nodes:[]}}),'');
 assert.equal(fenceNoticeText(null),'');
 // The client keeps the render-tool wording and never renders candidate.error (the
 // only remaining use of it is the cache fingerprint, which is never displayed).
 assert.match(fenceSource,/fenceNoticeText\(candidate\)/);
 assert.doesNotMatch(fenceSource,/界面未完成/);
 assert.doesNotMatch(fenceSource,/[,+]\s*candidate\.error\s*[,)]/);
});

test('a marker that matches a saved document stays silent while a miss is announced once per turn',()=>{
 const saved='6f1d3c8a-1b2c-4d5e-8f90-1234567890ab',invented='0a1b2c3d-4e5f-4a6b-8c9d-abcdef012345';
 const known=new Set([saved]);
 assert.equal(missingMarkerNotice([saved],known),'');
 assert.equal(markerNoticeCandidate(4,[saved],known),null);
 // Several misses in the same turn still produce a single notice line.
 const misses=[invented,'  '+invented+'  ',saved,'ffffffff-ffff-4fff-8fff-ffffffffffff'];
 const notices=[markerNoticeCandidate(4,misses,known)].filter(Boolean);
 assert.equal(notices.length,1);
 assert.equal(notices[0].notice,MARKER_MISSING_TEXT);
 assert.equal(missingMarkerNotice(misses,known),MARKER_MISSING_TEXT);
 assert.equal(missingMarkerNotice([],known),'');
 assert.equal(fenceNoticeText(notices[0]),MARKER_MISSING_TEXT);
 // The client asks the registry for same-session documents before deciding a marker missed.
 assert.match(fenceSource,/markerNoticeCandidate\(state\.turn,markers,new Set\(uiRecords\(\)/);
 assert.match(fenceSource,/r\.sessionId===sessionId/);
});
