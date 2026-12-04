// Rose garden: red roses and leaves as on the landing page. Garlands hang in from the top corners, bouquets of
// long-stemmed roses rise from the bottom ones.
import { cornerGarland, hangingStem, sideSpray, trailVine } from './kit/compose'
import { Rose, RoseBud } from './kit/flowers'
import { Leaf } from './kit/foliage'
import { Put, Stem } from './kit/paint'
import { defineWallpaper } from './define'

const MOTIFS = { bloom: <Rose />, bud: <RoseBud />, leaf: <Leaf /> }

/** Long-stemmed roses rising from the bottom-left corner, leaning out, with a low trailing stem along the edge. */
const bouquet = (
  <>
    <Stem d="M96 246 C124 232 156 230 192 234 C210 236 226 232 246 228" w={2} />
    <Put x={128} y={234} r={-140} s={0.6}><Leaf /></Put>
    <Put x={168} y={232} r={-40} s={0.52}><Leaf /></Put>
    <Put x={214} y={232} r={-150} s={0.44}><Leaf /></Put>
    <Put x={196} y={226} r={-10} s={0.6}><RoseBud /></Put>

    <Stem d="M14 246 C12 206 22 178 16 132" w={2.4} />
    <Stem d="M40 246 C42 206 50 168 64 108" w={2.4} />
    <Stem d="M66 246 C72 216 88 192 108 162" w={2.2} />
    <Stem d="M28 246 C26 220 32 204 38 186" w={1.8} />
    <Put x={16} y={196} r={-150} s={0.72}><Leaf /></Put>
    <Put x={46} y={186} r={-28} s={0.8}><Leaf /></Put>
    <Put x={56} y={146} r={-150} s={0.62}><Leaf /></Put>
    <Put x={84} y={200} r={-42} s={0.66}><Leaf /></Put>
    <Put x={22} y={226} r={-120} s={0.6}><Leaf /></Put>
    <Put x={38} y={180} r={-8} s={0.7}><RoseBud /></Put>
    <Put x={108} y={152} r={18} s={0.95}><Rose /></Put>
    <Put x={16} y={120} r={-6} s={1.1}><Rose /></Put>
    <Put x={66} y={96} r={8} s={1.25}><Rose /></Put>
  </>
)

export default defineWallpaper('rose-garden', {
  corner: cornerGarland(MOTIFS),
  cornerBottom: bouquet,
  trail: trailVine(MOTIFS),
  spray: sideSpray(MOTIFS),
  hang: hangingStem(MOTIFS),
})
