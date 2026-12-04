// Blush peony: full peonies in a garland round the corners, buds and leaves trailing along the edges; at the bottom,
// peonies rising on their stems.
import { cornerGarland, hangingStem, sideSpray, trailVine } from './kit/compose'
import { Peony, RoseBud } from './kit/flowers'
import { Leaf } from './kit/foliage'
import { Put, Stem } from './kit/paint'
import { defineWallpaper } from './define'

const MOTIFS = { bloom: <Peony />, bud: <RoseBud />, leaf: <Leaf /> }

const rising = (
  <>
    <Stem d="M90 246 C130 234 170 236 246 228" w={1.8} />
    <Put x={140} y={234} r={-150} s={0.55}><Leaf /></Put>
    <Put x={190} y={232} r={-30} s={0.5}><Leaf /></Put>
    <Stem d="M18 246 C16 210 22 182 22 150" w={2.4} />
    <Stem d="M46 246 C52 210 64 170 80 132" w={2.4} />
    <Stem d="M30 246 C30 226 36 210 44 196" w={1.8} />
    <Put x={22} y={212} r={-140} s={0.8}><Leaf /></Put>
    <Put x={58} y={196} r={-36} s={0.8}><Leaf /></Put>
    <Put x={70} y={160} r={-150} s={0.6}><Leaf /></Put>
    <Put x={46} y={190} r={20} s={0.75}><RoseBud /></Put>
    <Put x={22} y={136} s={1.25}><Peony /></Put>
    <Put x={82} y={118} r={20} s={1.4}><Peony /></Put>
  </>
)

export default defineWallpaper('blush-peony', {
  corner: cornerGarland(MOTIFS),
  cornerBottom: rising,
  trail: trailVine(MOTIFS),
  spray: sideSpray(MOTIFS),
  hang: hangingStem(MOTIFS),
})
