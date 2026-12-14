/** Shared contours drive both the family SVGs and their inflated 3D bodies. */
type Point = readonly [number, number];
type Segment = { kind: 'L'; end: Point } | { kind: 'C'; a: Point; b: Point; end: Point };
interface Contour { start: Point; segments: readonly Segment[] }
export type ShapeId = 'D' | 'O' | 'b' | 'u' | 'pillow' | 'pebble' | 'cloud' | 'drop' | 'triangle' | 'heart' | 'flower' | 'star' | 'ghost' | 'hexagon';
export const FAMILY: readonly ShapeId[] = ['D', 'O', 'b', 'u', 'pillow', 'pebble', 'cloud', 'drop', 'triangle', 'heart', 'flower', 'star', 'ghost', 'hexagon'];
const K = 4 / 3 * (Math.SQRT2 - 1);
const MIN = 50 - 26 * Math.SQRT2 - 14;
const SCALE = 80 / (90 - MIN);
const line = (x: number, y: number): Segment => ({ kind: 'L', end: [x, y] });
const cubic = (a: Point, b: Point, end: Point): Segment => ({ kind: 'C', a, b, end });
const circle: Contour = { start: [50, 10], segments: [
  cubic([50 + 40 * K, 10], [90, 50 - 40 * K], [90, 50]),
  cubic([90, 50 + 40 * K], [50 + 40 * K, 90], [50, 90]),
  cubic([50 - 40 * K, 90], [10, 50 + 40 * K], [10, 50]),
  cubic([10, 50 - 40 * K], [50 - 40 * K, 10], [50, 10]),
] };
const d: Contour = { start: [24, 10], segments: [
  line(50, 10),
  cubic([50 + 40 * K, 10], [90, 50 - 40 * K], [90, 50]),
  cubic([90, 50 + 40 * K], [50 + 40 * K, 90], [50, 90]),
  line(24, 90),
  cubic([24 - 14 * K, 90], [10, 76 + 14 * K], [10, 76]),
  line(10, 24),
  cubic([10, 24 - 14 * K], [24 - 14 * K, 10], [24, 10]),
] };
const b: Contour = { start: [23.4, MIN], segments: [
  line(37, MIN),
  cubic([41.5, MIN], [45.5, 1.4], [47.5, 4.7]),
  line(50, 4.7),
  cubic([50 + 40 * K, 4.7], [90, 44.7 - 40 * K], [90, 44.7]),
  cubic([90, 44.7 + 40 * K], [50 + 40 * K, 84.7], [50, 84.7]),
  cubic([50 - 40 * K, 84.7], [10, 44.7 + 40 * K], [10, 44.7]),
  line(10, MIN + 13.4),
  cubic([10, MIN + 13.4 - 13.4 * K], [23.4 - 13.4 * K, MIN], [23.4, MIN]),
] };
const u: Contour = { start: [10, 25.5], segments: [
  cubic([10, 25.5 - 15.5 * K], [25.5 - 15.5 * K, 10], [25.5, 10]),
  cubic([34.5, 10], [38, 20], [50, 20]),
  cubic([62, 20], [65.5, 10], [74.5, 10]),
  cubic([74.5 + 15.5 * K, 10], [90, 25.5 - 15.5 * K], [90, 25.5]),
  line(90, 50),
  cubic([90, 50 + 40 * K], [50 + 40 * K, 90], [50, 90]),
  cubic([50 - 40 * K, 90], [10, 50 + 40 * K], [10, 50]),
  line(10, 25.5),
] };
// Cut the same distance along each straight edge, then bridge the corner with a Bézier.
function roundedPolygon(vertices: readonly Point[], corner:number): Contour {
  const cuts=vertices.map((v,i)=>{
    const prev=vertices[(i+vertices.length-1)%vertices.length],next=vertices[(i+1)%vertices.length];
    const before=Math.hypot(prev[0]-v[0],prev[1]-v[1]),after=Math.hypot(next[0]-v[0],next[1]-v[1]);
    const cut=Math.min(corner,before/2,after/2);
    return {v,before:[v[0]+(prev[0]-v[0])*cut/before,v[1]+(prev[1]-v[1])*cut/before] as Point,after:[v[0]+(next[0]-v[0])*cut/after,v[1]+(next[1]-v[1])*cut/after] as Point};
  });
  return {start:cuts[0].before,segments:cuts.flatMap((c,i)=>[
    cubic([c.before[0]+(c.v[0]-c.before[0])*2/3,c.before[1]+(c.v[1]-c.before[1])*2/3],
      [c.after[0]+(c.v[0]-c.after[0])*2/3,c.after[1]+(c.v[1]-c.after[1])*2/3],c.after),
    line(...cuts[(i+1)%cuts.length].before),
  ])};
}
const ghost: Contour = {start:[45,13],segments:[
  cubic([64,13],[79,25],[82,43]),cubic([84,60],[84,69],[91,81]),
  cubic([98,93],[87,95],[80,87]),cubic([77,84],[74,84],[70,88]),
  cubic([65,95],[58,94],[54,88]),cubic([51,84],[48,82],[44,87]),
  cubic([39,94],[31,96],[25,90]),cubic([21,87],[17,90],[13,91]),
  cubic([7,91],[9,81],[11,73]),cubic([14,60],[11,45],[16,32]),
  cubic([21,18],[32,13],[45,13]),
]};
const hexagon=roundedPolygon([[50,10],[85,30],[85,70],[50,90],[15,70],[15,30]],4.5);
function compile(contour: Contour, map: (p: Point) => Point) {
  const coord = (p: Point) => map(p).map(n => Number(n.toFixed(5))).join(' ');
  const path = `M${coord(contour.start)}${contour.segments.map(s => s.kind === 'L' ? `L${coord(s.end)}` : `C${coord(s.a)} ${coord(s.b)} ${coord(s.end)}`).join('')}Z`;
  const points: Point[] = [];
  let previous = contour.start;
  for (const segment of contour.segments) {
    const count = segment.kind === 'C' ? 96 : 24;
    for (let i = 0; i < count; i++) {
      const t = i / count, v = 1 - t;
      const p: Point = segment.kind === 'L'
        ? [previous[0] * v + segment.end[0] * t, previous[1] * v + segment.end[1] * t]
        : [v ** 3 * previous[0] + 3 * v * v * t * segment.a[0] + 3 * v * t * t * segment.b[0] + t ** 3 * segment.end[0], v ** 3 * previous[1] + 3 * v * v * t * segment.a[1] + 3 * v * t * t * segment.b[1] + t ** 3 * segment.end[1]];
      points.push(map(p));
    }
    previous = segment.end;
  }
  return { path, points };
}
const familyMap = ([x, y]: Point): Point => [50 + (x - 50) * SCALE, 10 + (y - MIN) * SCALE];
const dMap = ([x, y]: Point): Point => [
  10 + (50 + (x - y) / Math.SQRT2 - MIN) * SCALE,
  10 + (50 + (x + y - 100) / Math.SQRT2 - MIN) * SCALE,
];
function radialContour(radius: (angle: number) => number, sx = 1, sy = 1) {
  const points: Point[] = Array.from({length: 512}, (_, i) => {
    const angle = -Math.PI / 2 + i / 512 * Math.PI * 2, r = radius(angle);
    return [50 + Math.cos(angle) * r * sx, 50 + Math.sin(angle) * r * sy];
  });
  return { points, path: points.map(([x,y],i) => `${i ? 'L' : 'M'}${x.toFixed(4)} ${y.toFixed(4)}`).join('') + 'Z' };
}
export const SHAPES = { D: compile(d, dMap), O: compile(circle, familyMap), b: compile(b, familyMap), u: compile(u, familyMap),
  pillow: radialContour(a => 35 / (Math.abs(Math.cos(a)) ** 4 + Math.abs(Math.sin(a)) ** 4) ** 0.25),
  pebble: radialContour(a => 37 + 2.4 * Math.cos(a * 3 + 0.6), 1.02, 0.93),
  cloud: radialContour(a => 35.5 + 3.8 * Math.cos(a * 5 + Math.PI / 2)),
  triangle: compile({start:[50,13],segments:[cubic([55,13],[58,18],[63,26]),line(86,68),cubic([94,82],[88,88],[76,88]),line(24,88),cubic([12,88],[6,82],[14,68]),line(37,26),cubic([42,18],[45,13],[50,13])]}, ([x,y])=>[x,50+(y-50)*0.74]),
  // Continuous tangents at the notch and the broad bottom keep the heart cushion-like.
  heart: compile({start:[50,26],segments:[cubic([56,26],[58,13],[72,13]),cubic([91,13],[96,29],[90,45]),cubic([85,60],[75,72],[62,81]),cubic([57,84.4],[54,86],[50,86]),cubic([46,86],[43,84.4],[38,81]),cubic([25,72],[15,60],[10,45]),cubic([4,29],[9,13],[28,13]),cubic([42,13],[44,26],[50,26])]},p=>p),
  flower: radialContour(a=>35+5.5*Math.cos(4*a)),
  star: radialContour(a=>32+7*Math.cos(5*(a+Math.PI/2))),
  drop: radialContour(a => 36 - 4.5 * Math.sin(a) + 3.8 * Math.cos(a * 3 - Math.PI / 2), 0.92, 0.86),
  ghost: compile(ghost,p=>p),
  hexagon: compile(hexagon,p=>p),
};

/** The O master is a circle; its 3D counterpart uses exactly this sphere. */
export const O_SPHERE = { radius: 40 * SCALE * 0.035, centerY: (50 - familyMap([50, 50])[1]) * 0.035 };
