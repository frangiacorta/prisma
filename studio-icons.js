// One stroke grid for the Studio navigation and the tools around the canvas.
const paths={
 shape:'m12 2.8 8.5 4.7v9L12 21.3l-8.5-4.8v-9Zm0 9.5 8.5-4.8M12 12.3 3.5 7.5M12 12v9',
 material:'M20.5 12a8.5 8.5 0 1 1-17 0 8.5 8.5 0 0 1 17 0ZM6.3 6.7c5.4 1.4 5.2 10.1 11.6 10.5',
 palette:'M12 3.2a8.7 8.7 0 1 0 0 17.4c3 0 3.1-2.2 2-3.6-.9-1.6-.2-3 2-2.8 7.1.9 5.4-11-4-11ZM7.4 10h.3m3.3-3.3h.3m3.8 1.2h.3',
 sun:'M16.4 12a4.4 4.4 0 1 1-8.8 0 4.4 4.4 0 0 1 8.8 0ZM12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.5 1.5m11.2 11.2 1.5 1.5m0-14.2-1.5 1.5M6.4 17.6l-1.5 1.5',
 background:'M3 5.5h18v13H3Zm0 10 5.3-4.7 4 3.7 2.6-2 6.1 4.2',
 photo:'M3 6h9m4 0h5M3 12h3m4 0h11M3 18h11m4 0h3M12 3.8h4v4.4h-4Zm-6 6h4v4.4H6Zm8 6h4v4.4h-4Z',
 motion:'M2.5 15h3c3 0 3.3-8 7.3-8h5.3m-2.3-2.5L19 7l-3.2 2.8M5.5 19h12',
 fields:'M7 8a2.1 2.1 0 1 0 0-4.2A2.1 2.1 0 0 0 7 8Zm10 12a2.1 2.1 0 1 0 0-4.2 2.1 2.1 0 0 0 0 4.2ZM7 10v1.5a3 3 0 0 0 3 3h4m-2-2 2 2-2 2',
 library:'M3.3 4.5h4v15h-4zm6.8 0h3.8v15h-3.8zm5.4 1.2 3.4-.9 3.7 13.8-3.5.9z',
 active:'M3 13h4l3-7 4 13 3-8h4',pin:'m8.5 4 11 0-3.2 4.5v4l2.2 3H5.5l4-3v-4ZM12 15.5v5',recent:'M3 11a9 9 0 1 1 1.8 6.5M3 4v7h7m2-4v5l3 2',
 undo:'M3.5 9.5H14a6.2 6.2 0 0 1 0 12h-2M3.5 9.5 8.3 4.7m-4.8 4.8 4.8 4.8',
 redo:'M20.5 9.5H10a6.2 6.2 0 0 0 0 12h2m8.5-12-4.8-4.8m4.8 4.8-4.8 4.8',
 download:'M12 3v12m-4-4 4 4 4-4M4 16v4.5h16V16',reset:'M3.5 10.5a8.7 8.7 0 1 1 2.4 7.5M3.5 4.5v6h6',
 frame:'M3 5h18v14H3Z',expand:'M8.5 3.5h-5v5m12-5h5v5m-17 7v5h5m12-5v5h-5',
 orbit:'M17 7a7.1 7.1 0 1 0 2.1 6M16.6 3.3l1.1 4.9-5 .6M3 16c3.5 2.7 12.1.4 16-3.3 1.6-1.6 2.1-3.5.8-4.4',
 move:'M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3m12-6 3 3-3 3',
 focus:'M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5M9.5 12h5m-2.5-2.5v5',
 play:'m8.5 4.6 11 7.4-11 7.4Z',pause:'M8 5v14M16 5v14',
 sliders:'M4 5h6m4 0h6M4 12h11m4 0h1M4 19h1m4 0h11M10 2v6m5 1v6M5 16v6',
 shuffle:'M3 6h3c5 0 7 12 12 12h3m-4-4 4 4-4 4M3 18h3c2 0 3-2 5-5m3-5c1-1 2-2 4-2h3m-4-4 4 4-4 4',
 lock:'M6 10h12v10H6ZM8 10V7a4 4 0 0 1 8 0v3',unlock:'M6 10h12v10H6ZM8 10V7a4 4 0 0 1 8 0',
 audio:'M3 10v4m4-8v12m5-15v18m5-14v10m4-7v4',
 attract:'m3.5 4 5 5m-4 .2h4.2V5m11.8 15-5-5m4-.2h-4.2V19M13 12a1 1 0 1 1-2 0 1 1 0 1 1 2 0Z',
 repel:'m9 9-5-5m0 4.2V4h4.2m6.8 11 5 5m0-4.2V20h-4.2M13 12a1 1 0 1 1-2 0 1 1 0 1 1 2 0Z',
 guide:'M3 17c4-13 9 3 14-9M15 5h6m-3-3v6',avoid:'M3 17c4-13 9 3 14-9M15 5h6',
 hands:'M5 13.5v-6a1.4 1.4 0 0 1 2.8 0v4.7-7.6a1.4 1.4 0 1 1 2.8 0v7.6-8.6a1.4 1.4 0 1 1 2.8 0v8.6-6.5a1.4 1.4 0 0 1 2.8 0v9l2.4-2.6a1.5 1.5 0 0 1 2.2 2l-4.4 5.3c-3.1 3.8-11.4 2.2-11.4-5.9Z',
 sections:'M3.5 4.5h17v15h-17Zm6 0v15m3-10h5m-5 5h5',
 search:'M15.5 9.5a6 6 0 1 1-12 0 6 6 0 1 1 12 0ZM14 14l6.5 6.5',
 edit:'m4 15 11-11 5 5L9 20l-6 1Zm9.7-9.7 5 5',
 chevronLeft:'m14.5 5.5-6.5 6.5 6.5 6.5',close:'m6 6 12 12M18 6 6 18',
 panel:'M3.5 4.5h17v15h-17Zm10.5 0v15',perform:'M3 5h18v14H3Zm6 3v8l6-4Z'
};
export function icon(name){
 const d=paths[name];
 return d?'<svg class="studio-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="'+d+'"/></svg>':'';
}
