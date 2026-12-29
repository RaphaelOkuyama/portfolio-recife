// Places that both the tools that sculpt and the site need to know, each in the space of its own piece, which looks toward +z.

// The shell of the turtle: its outline from above, by angle from the front, and the middle of each scute of one half.
export const OUTLINE = [[0, 1.4], [0.3, 1.47], [0.75, 1.5], [1.2, 1.42], [1.57, 1.34], [2, 1.33], [2.4, 1.42], [2.8, 1.62], [Math.PI, 1.8]]
export const SCUTES = [[0, 1.1], [0, 0.55], [0, -0.04], [0, -0.63], [0, -1.18], [0.66, 0.86], [0.8, 0.24], [0.76, -0.42], [0.52, -1.03]]
// The eye on the side of +x; the other one mirrors it.
export const EYES = { turtle: [0.222, 0.27, 2.36], whale: [2.26, -0.62, 4.75], octopus: [0.41, 1.2, 0.36] }
// The dragon: its left eye and how large it is, and the hinge of its jaw (y and z).
export const STARE = [0.47, 0.67, 1.28, 0.25], HINGE = [-0.12, 0.72]
// The pearl of the octopus, and how high the arm that holds it is above the floor.
export const PEARL = [1.47, 1.62, 1.27], LIFT = 1.3
// The bow of the ship: half its width at a height and a distance from the break, how it lies (turns around x, y and z) and the lantern that
// hangs from it.
export const prow = (y, z) => 4.4 * (1 - (z / 8) ** 2) ** 0.7 * (0.55 + 0.45 * Math.sin(Math.min(1, Math.max(0, (y + 1) / 6)) * 1.6))
export const LIST = [-0.1, -3.05, 0.17], LANTERN = [-0.17, 6.37, 9.2]
// A space of its own for a piece: k times smaller, sitting at a point, turned around x, then around y, then around z.
export function seat(at, k, nod = 0, turn = 0, tip = 0) {
  const { sin, cos } = Math, axes = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(([x, y, z]) => {
    const Y = y * cos(nod) - z * sin(nod), Z = y * sin(nod) + z * cos(nod), X = x * cos(turn) + Z * sin(turn)
    return [X * cos(tip) - Y * sin(tip), X * sin(tip) + Y * cos(tip), Z * cos(turn) - x * sin(turn)]
  })
  const [a, b, c] = axes, into = (e, x, y, z) => (e[0] * x + e[1] * y + e[2] * z) / k
  return { at, k, axes, out: ([x, y, z]) => at.map((v, i) => v + k * (a[i] * x + b[i] * y + c[i] * z)), into: ([x, y, z]) => { x -= at[0]; y -= at[1]; z -= at[2]; return [into(a, x, y, z), into(b, x, y, z), into(c, x, y, z)] } }
}
// The head of the ram on the bow, modelled one unit high from its middle, and how many rings each of its horns has.
export const RAM = seat([0, 8.75, 10.2], 1.06, 0.06), RINGS = 13
