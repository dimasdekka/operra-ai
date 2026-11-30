/** Shared cushion geometry and character support, in metres. +Z faces forward. */
export function seatSupport(object: string) {
  const soft = /sofa|armchair/i.test(object)
  const bean = /bean/i.test(object)
  const task = /office|redchair/i.test(object)
  return { surface: bean ? .34 : soft ? .45 : .43, pelvisClearance:.13, pelvisDepth: task ? .015 : -.04, ankleDepth: task ? .49 : .42 }
}
