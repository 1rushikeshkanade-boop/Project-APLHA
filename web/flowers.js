/* The garden's pictures. Every flower was modelled and rendered in 3D (tools/art) with one camera and one light, so any of them can stand next to any other.
   A flower picture is 320 x 400 and its stem stands at 50% across and 73.5% down. */
{
const names=['cornflower','marigold','daisy','moonflower','zinnia','poppy','golden','tulip','lavender','hibiscus','sunflower','rose','lily','strelitzia','lotus','paperflower'];
const pic=(k,cls='fl')=>`<img class="${cls}" src="art/${k}.webp" alt="" draggable="false" decoding="async">`;
/* What stands in the soil while a task is under way. part: how much of it is done, from 0 to 1. */
const stage=(k,part)=>part>=1?k:part>=.5?'bud':part>0?'sprout':'seed';
window.Flowers={names,svg:k=>pic(k),icon:k=>pic('i-'+k,'ic'),stage};
/* Load the first pictures early, so nothing pops in late. */
for(const k of ['seed','sprout','bud','cornflower','marigold','daisy','moonflower','golden']){const i=new Image();i.src=`art/${k}.webp`}
}
