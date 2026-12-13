const shapes = {
 bookmark:'M5 4q0-1 1-1h12q1 0 1 1v17l-7-5-7 5Z',
 game:'M8 6h8q4 0 5 6l1 5q0 4-3 2l-4-4H9l-4 4q-3 2-3-2l1-5q1-6 5-6ZM6 11h4M8 9v4m7-2h.1M18 9h.1',
 book:'M12 6q-4-3-10-2v15q6-1 10 2 4-3 10-2V4q-6-1-10 2v15',
 music:'M9 18V6l12-3v12M9 18a3.5 2.8 0 1 1-7 0 3.5 2.8 0 1 1 7 0ZM21 15a3.5 2.8 0 1 1-7 0 3.5 2.8 0 1 1 7 0Z',
 layers:'M12 3 2 8l10 5 10-5-10-5ZM2 12l10 5 10-5M2 16l10 5 10-5',
 balance:'M3 8h18M12 4v4m0 0-6 12h12L12 8Z',
 heart:'M12 21 3.8 12C-2 5.4 6.6-1 12 6.6 17.4-1 26 5.4 20.2 12L12 21Z',
 compass:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM16.5 7.5l-3 6-6 3 3-6Z',
 duality:'M3 8h17l-4-4m5 12H4l4 4',
 studio:'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM3 9h18M14 9v12',
 history:'M3 4v5h5M3.5 9a9 9 0 1 1 0 6M12 7v5l3.5 2',
 code:'m7 7-5 5 5 5m10-10 5 5-5 5M14.5 4l-5 16',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM9 9a3 3 0 1 1 4.4 2.7q-1.4.6-1.4 2M12 17h.01',
 info:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 11v5M12 7.6h.01',
 play:'M6 4.8Q6 3 7.6 4L20 11Q21.5 12 20 13L7.6 20Q6 21 6 19.2Z',
 pause:'M6 4h4v16H6ZM14 4h4v16h-4Z',
 stop:'M5 5h14v14H5Z',
 film:'M3 8h18v10q0 2-2 2H5q-2 0-2-2ZM3 8l-.6-2q-.2-1.3 1.3-1.6L19 1.8q1.5-.2 1.7 1.3L21 5 3 8Zm3-4 2.5 3m3.5-4 2.5 3',
 image:'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2Zm-2 14 5-5 4 4 5-6 4 4M9 8a1 1 0 1 1-2 0 1 1 0 1 1 2 0Z',
 web:'M4 4h16q2 0 2 2v12q0 2-2 2H4q-2 0-2-2V6q0-2 2-2ZM2 9h20M6 6.5h.1M9 6.5h.1',
 upload:'M12 16V3M7 8l5-5 5 5M4 14v5q0 2 2 2h12q2 0 2-2v-5',
 expand:'M8 4H4v4m12-4h4v4M4 16v4h4m8 0h4v-4',
 sound:'M11 4v16l-6-5H2V9h3ZM15 8q4 4 0 8m3-11q7 7 0 14',
 mute:'M11 4v16l-6-5H2V9h3ZM16 9l6 6m0-6-6 6',
 signal:'M2 12h4l3-9 5 18 3-9h5',
 camera:'M8 3H5Q3 3 3 5v3m13-5h3q2 0 2 2v3M3 16v3q0 2 2 2h3m8 0h3q2 0 2-2v-3M9 9v1m6-1v1m-7 4q4 5 8 0',
 mic:'M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0ZM5.5 11a6.5 6.5 0 0 0 13 0M12 18v4m-3 0h6',
 mouse:'M4 3l17 7-7 3 4.5 5-2.5 2.5-4.5-5-3 6Z',
 keys:'M4 5h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2Zm2 4h.1m4 0h.1m4 0h.1m4 0h.1M6 12h.1m4 0h.1m4 0h.1m4 0h.1M9 15h6',
 shield:'M12 2q4 3 8 3v6q0 7-8 11-8-4-8-11V5q4 0 8-3ZM8.7 11.7l2.3 2.4 4.6-4.6',
 chart:'M4 19V5m0 14h16M8 15v-3m5 3V6m5 9V9',
 bolt:'M13 2 4 14h7l-1 8 10-13h-8Z',
 spark:'M10 3Q9 12 2 12q7 0 8 9 1-9 8-9-7 0-8-9ZM18.5 2q0 4 3.5 4-3.5 0-3.5 4Q18 6 15 6q3 0 3.5-4Z',
 arrow:'m9 6 6 6-6 6',
 down:'m6 9 6 6 6-6',
 close:'M6 6l12 12M18 6 6 18',
 copy:'M10 8h9q2 0 2 2v9q0 2-2 2h-9q-2 0-2-2v-9q0-2 2-2ZM15 5q0-2-2-2H5Q3 3 3 5v8q0 2 2 2',
 save:'M12 3v12m-5-5 5 5 5-5M4 15v4q0 2 2 2h12q2 0 2-2v-4',
 trash:'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15m-8 4v7m4-7v7',
 check:'m5 12 4 4L19 6',
 redo:'M4 11a8 8 0 1 1 2 6M4 4v7h7',
}
export const icon = (name,size=19) => `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="${['play','stop','pause'].includes(name)?'currentColor':'none'}" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="${shapes[name]}"/></svg>`
export const fillIcons = root => root.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon,+el.dataset.size||19))

export function face(i) {
  const color=['#ff8377','#ffb25d','#ffda58','#76dbad','#b59aff','#80dacf','#ffabc4'][i]
  const eyes=['<path d="m10 14 7 3m13-3-7 3"/><circle cx="14" cy="19" r="1"/><circle cx="26" cy="19" r="1"/>',
    '<path d="m10 15 5-3m10 3 5 1"/><path d="M14 19v1m12-1v1"/>',
    '<path d="M14 16v2m12-2v2"/>',
    '<path d="M10 18q3-6 6 0m8 0q3-6 6 0"/>',
    '<path d="M9 17q3-6 6 0m10 0q3-6 6 0"/>',
    '<path d="M9 16q3 5 6 0m10 0q3 5 6 0"/>',
    '<path fill="#c72959" stroke="none" d="M12 22 7 16C4 12 9 9 12 13 15 9 20 12 17 16ZM28 22 23 16C20 12 25 9 28 13 31 9 36 12 33 16Z"/>'][i]
  const mouth=['M14 28q6-8 12 0','M16 27l8-2','M15 26h10','M13 24q7 9 14 0','M12 22h16q-1 9-8 9t-8-9Z','M15 25q5 4 10 0','M14 26q6 7 12 0'][i]
  return `<svg class="face" aria-hidden="true" width="42" height="42" viewBox="0 0 40 40"><circle cx="20" cy="20" r="19" fill="${color}"/><path d="M2 17Q3 35 20 36Q37 35 38 17A18 18 0 1 1 2 17" fill="#34194312"/><g stroke="#292337" stroke-width="2.65" fill="none" stroke-linecap="round">${eyes}<path d="${mouth}" fill="${i===4?'#292337':'none'}"/></g>${i>2?'<g fill="#ed7098" opacity=".65"><ellipse cx="9" cy="22" rx="3.2" ry="1.8"/><ellipse cx="31" cy="22" rx="3.2" ry="1.8"/></g>':''}${i===4?'<path d="M15 28Q20 24 25 28Q20 33 15 28" fill="#f790b1"/>':''}</svg>`
}
