export const WARP_CHANNELS=['Differenza cromatica','Rosso','Verde','Blu','Alfa','Luminanza','Nessuno'];

export const WARP_TRACK_KEYS=[
 'finishWarpMix','finishWarpAmount','finishWarpScale','finishWarpDecay','finishWarpImage',
 'finishWarpMotion','finishWarpNeutral','finishWarpGainX','finishWarpGainY'
];

export function proceduralWarpMoves(s){
 return s.finishWarp&&s.finishWarpMix>0&&s.finishWarpMotion>0&&(s.finishWarpImage??.4)<1&&
  (s.finishWarpAmount??38)>0&&(s.finishWarpCycles??1)!==0&&
  ((s.finishWarpGainX??1)!==0||(s.finishWarpGainY??1)!==0);
}
