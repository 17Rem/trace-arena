const paths={
 eye:'M2 12Q12 -3 22 12Q12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 switch:'M3 7h17l-4-4m5 14H4l4 4',
 boost:'m4 4 7 8-7 8m9-16 7 8-7 8',
 smoke:'M6 19a4 4 0 0 1-.6-8A6.5 6.5 0 0 1 18 10a4.5 4.5 0 0 1 0 9ZM3 6h3M1 9h2m8 7h5',
 hook:'M6 19 18 7M9 4l5-2 8 8-2 5M7 14l-4 4 3 3 4-4m-3-3 3 3M13 6l5 5',
 shield:'M3 18a9 9 0 0 1 18 0zm4-1c0-4 2-8 5-8 2 0 5 4 5 8M4 14h16',
 draft:'M12 22V3m-6 6 6-6 6 6m-3 4c8 1 7 5-2 5-10 0-13-3-5-5',
 shuffle:'M3 6h3c5 0 6 12 12 12h3m-3-3 3 3-3 3M3 18h3c2 0 3-2 4-3m4-7c1-2 2-2 4-2h3m-3-3 3 3-3 3',
 chart:'M4 19V10h3v9z M11 19V4h3v15z M18 19v-6h3v6z',
 settings:'M3 6h8m4 0h6M3 12h3m4 0h11M3 18h10m4 0h4 M15 6a2 2 0 1 0-4 0 2 2 0 1 0 4 0 M10 12a2 2 0 1 0-4 0 2 2 0 1 0 4 0 M17 18a2 2 0 1 0-4 0 2 2 0 1 0 4 0',
 edit:'M14 6l4 4M4 20l5-1L21 7l-4-4L5 15Z',
 full:'M9 4H4v5m11-5h5v5m0 6v5h-5m-6 0H4v-5',
 linear:'M2 12h20m-5-5 5 5-5 5M7 7l-5 5 5 5',
 eight:'M12 12c3-4 5-7 8-4 4 4 0 11-4 8l-4-4c-3-4-5-7-8-4-4 4 0 11 4 8z',
 wave:'M1 12c3 0 4-8 7-8s4 16 7 16 4-8 8-8',
 cross:'M12 1v5m0 12v5M1 12h5m12 0h5 M21 12a9 9 0 1 0-18 0 9 9 0 1 0 18 0M13 12a1 1 0 1 0-2 0 1 1 0 1 0 2 0',
 arrow:'M2 12h19m-8-7 8 7-8 7',
 clock:'M12 7v5l3 2m6-2a9 9 0 1 0-18 0 9 9 0 1 0 18 0',
 versus:'M5 17 18 4l3-1-1 4L7 19M3 15l6 6m-6 0 3-3M9 9 4 4l-1-1 1 4 4 4m5 5 4 4m-1-7 3 3m-4 5 6-6m0 6-3-3',
 target:'M18 5a9 9 0 1 0 3 6M14 8a4.5 4.5 0 1 0 2.6 4M12 12 22 2m-1 4-4 1 1-4',
 brush:'M8 14 17 3c2-2 6 1 4 3L11 17z M8 14c-6-1-2 5-6 6 4 3 9 0 9-3',
 user:'M17 8a5 5 0 1 0-10 0 5 5 0 1 0 10 0M3 21c.4-9 17.6-9 18 0Z',
 game:'M7 10V7a5 5 0 0 1 10 0v3M6 10h12v5a6 6 0 1 1-12 0Zm6-7v10',
 keys:'M2 5h20v14H2z M6 9h.1m3.9 0h.1m3.9 0h.1m3.9 0h.1M6 12h.1m3.9 0h.1m3.9 0h.1m3.9 0h.1M8 15h8',
 audio:'M3 9h4l5-5v16l-5-5H3zM15 8q5 4 0 8m3-11q8 7 0 14',
 gfx:'M2 4h20v13H2zM8 21h8m-4-4v4M6 13l4-4 3 3 4-5',
 pad:'M8 6h8c4 0 5 4 6 10 0 4-3 4-5 1l-2-2H9l-2 2c-2 3-5 3-5-1C3 10 4 6 8 6ZM6 11h4m-2-2v4m7-1h.1m2.9-2h.1',
 touch:'M6 4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2zM11 18h2',
 close:'M5 5l14 14M5 19 19 5',
 restart:'M5 7a9 9 0 1 1-1 8M5 2v6h6',
 check:'M4 11l5 5 11-11'
}
export function icon(id){
  return '<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none" aria-hidden="true"><path d="'+paths[id]+'"/></svg>'
}
export function icons(){
  document.querySelectorAll('[data-icon]').forEach(e=>{e.innerHTML=icon(e.dataset.icon)})
}
