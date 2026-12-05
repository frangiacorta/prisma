// Scene-space flow is independent of the elastic solver and grain travel.
export const FLOW_WARP_DEFAULTS={
 flowWarpAmount:0,flowWarpScale:1,flowWarpDetail:.4,flowWarpCycles:1
};
export const FLOW_WARP_META={
 flowWarpAmount:['Intensità del flusso',-1,1,.01],
 flowWarpScale:['Dimensione delle pieghe',.25,3,.01],
 flowWarpDetail:['Pieghe fini',0,1,.01],
 flowWarpCycles:['Cicli del flusso',0,8,1]
};
// Cycle count selects a whole number of turns. Modulate the continuous
// parameters while it runs to keep the temporal phase continuous.
export const FLOW_WARP_TRACKS={
 flowWarpAmount:['Intensità del flusso',0,1,.01],
 flowWarpScale:['Dimensione delle pieghe',0,2.75,.01],
 flowWarpDetail:['Pieghe fini',0,1,.01]
};
export function flowWarpMoves(s){
 return (s.flowWarpCycles??1)>0&&(Math.abs(s.flowWarpAmount||0)>0||s.motions?.flowWarpAmount?.enabled===true);
}
