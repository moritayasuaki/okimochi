// The medium sets review context. The capture method determines which inputs exist.
export const targetTypes = Object.freeze({
  other:'Experience',game:'Game',web:'Website or app',story:'Story',movie:'Film or video',
  music:'Music',art:'Artwork'
})
export const isPlayback=kind=>kind==='movie'||kind==='music'
export const targetIcons={other:'layers',game:'game',web:'web',story:'book',movie:'film',music:'music',art:'image'}
export const captureTypes={companion:'Companion',local:'Local file',sample:'Sample',embed:'Embedded'}
