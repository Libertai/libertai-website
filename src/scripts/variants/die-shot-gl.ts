/**
 * Die Shot renderer: one full-screen fragment shader ray-traces a chip
 * package (organic substrate, a procedurally laid-out die, a nickel lid with
 * laser markings) and shades the die as a stack of thin-film metal layers.
 * Every structure is procedural: standard-cell rows, routing tracks, SRAM
 * bit-cell arrays, SerDes lanes with spiral inductors, bond pads, the seal
 * ring and the sealed region the proof sequence locks. Detail fades to its
 * average below one pixel (and inside the depth-of-field blur), so the same
 * function holds from the hero shot down to a single block.
 */

export interface Pose {
	/** look-at target, world units (die top sits at y = 0.026) */
	t: [number, number, number];
	yaw: number;
	pitch: number;
	dist: number;
	fov: number;
	/** lens shift in screen heights, so the subject can sit off-centre */
	shift: [number, number];
}

export interface DieState {
	pose: Pose;
	lampAz: number;
	lampEl: number;
	film: number;
	aperture: number;
	/** lid hinge angle in radians (0 seated) */
	lidAng: number;
	/** lid translation while it slides into place */
	lidOff: [number, number, number];
	lidVis: number;
	layer: number;
	seal: number;
	lock: number;
	flow: number;
	answer: number;
	door: number;
	link: number;
	active: number;
	purge: number;
	hi: number;
	/** exposure, for the opening reveal */
	expo?: number;
	/** bloom strength */
	bloom?: number;
}

export interface MarkInfo {
	model: string;
	measurement: string;
	vcpu: string;
	gpu: string;
	eth: string;
}

// die coordinates: x across [-0.5, 0.5], y across [-0.39, 0.39]; world = (x, DT, -y)
export const DIE = { hx: 0.5, hy: 0.39, top: 0.026 };
/** the sealed region (x0, y0, x1, y1) in die coordinates */
export const ENCLAVE: [number, number, number, number] = [0.288, -0.07, 0.418, 0.07];
/** the request's route from an I/O pad to the sealed region */
export const PATH: [number, number][] = [
	[-0.487, -0.096],
	[-0.44, -0.096],
	[0.34, -0.096],
	[0.34, -0.077],
	[0.34, -0.0],
	[0.352, 0.012],
];

const pathLen = (() => {
	const acc = [0];
	for (let i = 1; i < PATH.length; i++) {
		const [ax, ay] = PATH[i - 1];
		const [bx, by] = PATH[i];
		acc.push(acc[i - 1] + Math.hypot(bx - ax, by - ay));
	}
	return acc;
})();
/** fraction of the route where the request reaches the inner door */
export const DOOR_AT = pathLen[3] / pathLen[pathLen.length - 1];

/** die-coordinate point at fraction f along the route */
export const pathPoint = (f: number): [number, number] => {
	const total = pathLen[pathLen.length - 1];
	const s = Math.max(0, Math.min(1, f)) * total;
	for (let i = 1; i < PATH.length; i++) {
		if (s <= pathLen[i] || i === PATH.length - 1) {
			const k = (s - pathLen[i - 1]) / Math.max(1e-6, pathLen[i] - pathLen[i - 1]);
			const [ax, ay] = PATH[i - 1];
			const [bx, by] = PATH[i];
			return [ax + (bx - ax) * k, ay + (by - ay) * k];
		}
	}
	return PATH[PATH.length - 1];
};

// ---- floorplan --------------------------------------------------------------
// types: 1 logic, 2 sram, 3 phy, 4 bus, 5 sealed region, 6 analog/pll
const NB = 64;
const floorplan = (): { rects: Float32Array; info: Float32Array; n: number } => {
	const blocks: { r: [number, number, number, number]; type: number; seed: number; film: number; extra: number }[] = [];
	const add = (r: [number, number, number, number], type: number, seed: number, film: number, extra = 0): void => {
		blocks.push({ r, type, seed, film, extra });
	};
	// PHY columns on both long edges
	add([-0.468, -0.3, -0.43, 0.3], 3, 1.1, 0.74, 0);
	add([0.43, -0.3, 0.468, 0.3], 3, 2.3, 0.78, 1);
	// compute clusters, top and bottom rows, mirrored
	const cw = 0.2;
	for (let row = 0; row < 2; row++) {
		const y0 = row === 0 ? 0.106 : -0.356;
		const y1 = row === 0 ? 0.356 : -0.106;
		for (let i = 0; i < 4; i++) {
			const x0 = -0.418 + i * 0.2093;
			const x1 = x0 + cw;
			const sramLeft = i % 2 === 1;
			const lx0 = sramLeft ? x1 - 0.118 : x0;
			const lx1 = sramLeft ? x1 : x0 + 0.118;
			const sx0 = sramLeft ? x0 : x0 + 0.124;
			const sx1 = sramLeft ? x0 + 0.076 : x1;
			const seed = 3.1 + i * 1.7 + row * 9.3;
			add([lx0, y0, lx1, y1], 1, seed, 0.3 + 0.05 * ((i + row) % 2), 0);
			const ym = (y0 + y1) / 2;
			add([sx0, y0, sx1, ym - 0.004], 2, seed + 0.5, 0.56, 2 + 4 * 16);
			add([sx0, ym + 0.004, sx1, y1], 2, seed + 0.9, 0.58, 2 + 4 * 16);
			// L1 arrays and a register file inside each core
			const ly = row === 0 ? y1 - 0.046 : y0 + 0.006;
			add([lx0 + 0.006, ly, lx0 + 0.054, ly + 0.04], 2, seed + 1.3, 0.47, 1 + 2 * 16);
			add([lx0 + 0.062, ly, lx1 - 0.006, ly + 0.04], 2, seed + 1.7, 0.45, 1 + 2 * 16);
			const ry = row === 0 ? y0 + 0.02 : y1 - 0.05;
			add([lx0 + 0.07, ry, lx1 - 0.012, ry + 0.03], 2, seed + 2.1, 0.66, 1 + 1 * 16);
		}
	}
	// routing channels
	add([-0.418, 0.088, 0.418, 0.104], 4, 7.7, 0.2, 0);
	add([-0.418, -0.104, 0.418, -0.088], 4, 8.1, 0.21, 0);
	for (let i = 0; i < 3; i++) {
		const x = -0.418 + (i + 1) * 0.2093 - 0.0093;
		add([x, 0.106, x + 0.0093, 0.356], 4, 9 + i, 0.18, 1);
		add([x, -0.356, x + 0.0093, -0.106], 4, 12 + i, 0.18, 1);
	}
	// shared cache, fabric spine, the sealed region
	add([-0.418, -0.082, -0.03, 0.082], 2, 21.3, 0.52, 10 + 4 * 16);
	add([-0.024, -0.082, 0.024, 0.082], 1, 23.7, 0.36, 0);
	add([0.03, -0.082, 0.276, 0.082], 2, 25.1, 0.54, 6 + 4 * 16);
	add([0.282, -0.082, 0.424, 0.082], 6, 29.9, 0.1, 0);
	add(ENCLAVE, 5, 31.3, 0.4, 0);
	// PLLs and thermal sensors in the corners of the core
	add([-0.418, 0.36, -0.36, 0.372], 6, 33.1, 0.7, 0);
	add([0.36, -0.372, 0.418, -0.36], 6, 34.7, 0.7, 0);

	const n = Math.min(NB, blocks.length);
	const rects = new Float32Array(NB * 4);
	const info = new Float32Array(NB * 4);
	blocks.slice(0, n).forEach((b, i) => {
		rects.set(b.r, i * 4);
		info.set([b.type, b.seed, b.film, b.extra], i * 4);
	});
	return { rects, info, n };
};

const VERT = `#version 300 es
in vec2 aPos;
void main(){ gl_Position = vec4(aPos, 0.0, 1.0); }`;

const FRAG = `#version 300 es
precision highp float;
#define NB ${NB}
uniform vec2 uRes;
uniform float uTime;
uniform vec3 uCam, uFwd, uRight, uUp;
uniform float uFocal;
uniform vec2 uShift;
uniform vec3 uLamp, uLamp2;
uniform float uFilm, uFocus, uAperture, uExpo;
uniform float uLidAng, uLidVis;
uniform vec3 uLidOff;
uniform sampler2D uMark;
uniform float uLayer, uSeal, uLock, uFlow, uAnswer, uDoor, uLink, uActive, uPurge, uHi;
uniform vec4 uBlk[NB];
uniform vec4 uInf[NB];
uniform int uNB;
uniform vec4 uEnc;
uniform vec2 uPath[6];
out vec4 outColor;

const float DX = 0.5, DY = 0.39, DT = 0.026;
const float LH = 0.92, LB = 0.03, LT = 0.07, LR = 0.11;
const vec3 TEAL = vec3(0.0284, 0.6514, 0.5647);
const vec3 GOLD = vec3(0.807, 0.546, 0.102);
const vec3 COPPER = vec3(0.578, 0.178, 0.042);
const vec3 VIOLET = vec3(0.262, 0.198, 1.0);

float h11(float p){ p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float h12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vn(vec2 p){
	vec2 i = floor(p), f = fract(p);
	vec2 u = f * f * (3.0 - 2.0 * f);
	return mix(mix(h12(i), h12(i + vec2(1, 0)), u.x), mix(h12(i + vec2(0, 1)), h12(i + vec2(1, 1)), u.x), u.y);
}
// periodic lines of width w (fraction of pitch); fades to its mean below a pixel
float pl(float x, float pitch, float w, float fw){
	float d = abs(fract(x / pitch) - 0.5) * pitch;
	float c = clamp((0.5 * w * pitch - d) / max(fw, 1e-7) + 0.5, 0.0, 1.0);
	return mix(c, w, smoothstep(0.3, 0.9, fw / pitch));
}
float boxc(vec2 p, vec2 hs, float fw){
	vec2 c = clamp((hs - abs(p)) / max(fw, 1e-7) + 0.5, 0.0, 1.0);
	return c.x * c.y;
}
float fade(float v, float mean, float size, float fw){ return mix(v, mean, smoothstep(0.3, 1.0, fw / size)); }

vec3 filmRamp(float x){
	x = fract(x);
	vec3 c0 = vec3(0.004, 0.02, 0.026);
	vec3 c1 = TEAL * 0.8;
	vec3 c2 = vec3(0.32, 0.58, 0.36);
	vec3 c3 = GOLD;
	vec3 c4 = COPPER;
	vec3 c5 = vec3(0.07, 0.022, 0.012);
	float s = x * 6.0;
	float f = smoothstep(0.0, 1.0, fract(s));
	if (s < 1.0) return mix(c0, c1, f);
	if (s < 2.0) return mix(c1, c2, f);
	if (s < 3.0) return mix(c2, c3, f);
	if (s < 4.0) return mix(c3, c4, f);
	if (s < 5.0) return mix(c4, c5, f);
	return mix(c5, c0, f);
}
vec3 violetRamp(float x){
	x = fract(x);
	vec3 a = vec3(0.015, 0.01, 0.07);
	vec3 b = VIOLET * 0.62;
	vec3 c = vec3(0.34, 0.27, 0.82);
	float s = x * 3.0;
	float f = smoothstep(0.0, 1.0, fract(s));
	if (s < 1.0) return mix(a, b, f);
	if (s < 2.0) return mix(b, c, f);
	return mix(c, a, f);
}

struct S { float m; float f; float h; vec3 a; vec3 e; float enc; float k; float sat; };

void filler(vec2 p, float fw, inout S s){
	vec2 pitch = vec2(0.0019);
	vec2 c = (fract(p / pitch) - 0.5) * pitch;
	float sq = boxc(c, pitch * 0.25, fw);
	sq = fade(sq, 0.25, pitch.x, fw);
	s.m = sq * 0.7;
	s.f = 0.1 + 0.06 * vn(p * 30.0);
	s.h = sq * 0.6;
	s.a = vec3(0.018, 0.022, 0.024);
}

void sram(vec2 q, vec2 size, float nx, float ny, float seed, float fw, inout S s);

void logic(vec2 p, float seed, float rowH, float fw, inout S s){
	// placement regions: a patchwork of rectangles, each with its own density,
	// separated by thin empty channels
	vec2 g1 = vec2(0.034, 0.022);
	float o1 = h11(floor(p.y / g1.y) + seed) * g1.x;
	vec2 f1 = (p + vec2(o1, 0.0)) / g1;
	float r1 = h12(floor(f1) + seed * 1.7);
	vec2 g2 = vec2(0.012, 0.008);
	float o2 = h11(floor(p.y / g2.y) + seed * 3.0) * g2.x;
	vec2 f2 = (p + vec2(o2, 0.0)) / g2;
	float r2 = h12(floor(f2) + seed * 2.9);
	vec2 e1 = (0.5 - abs(fract(f1) - 0.5)) * g1;
	float chan = 1.0 - clamp((min(e1.x, e1.y) - 0.0005) / max(fw, 1e-7) + 0.5, 0.0, 1.0);
	chan = fade(chan, 0.05, 0.0012, fw);
	float dens = 0.52 + 0.18 * r1 + 0.04 * r2;
	dens = clamp(dens * (1.0 - chan * 0.8), 0.05, 1.0);
	float ry = p.y / rowH;
	float row = floor(ry);
	float fy = fract(ry);
	float sw = rowH * 0.46;
	float sx = p.x / sw + h11(row * 1.37 + seed) * 97.0;
	float site = floor(sx);
	float wc = 1.0 + floor(h12(vec2(row, floor(site / 7.0)) + seed) * 4.0);
	float cell = floor(site / wc);
	float filled = step(1.0 - dens, h12(vec2(cell * 1.3 + seed, row)));
	float cf = fract(sx / wc);
	float edgeX = min(cf, 1.0 - cf) * wc * sw;
	float edgeY = min(fy - 0.15, 0.85 - fy) * rowH;
	float body = clamp((min(edgeY, edgeX - sw * 0.05)) / max(fw, 1e-7) + 0.5, 0.0, 1.0) * filled;
	float gates = pl(p.x + sw * 0.25, sw * 0.5, 0.3, fw) * body;
	float rowFade = smoothstep(0.15, 0.6, fw / rowH);
	body = mix(body, dens * 0.66, rowFade);
	gates = mix(gates, dens * 0.2, rowFade);
	float rails = pl(p.y + rowH * 0.5, rowH, 0.13, fw);
	// M2 horizontal tracks, M3 vertical tracks, segments of random length
	float t2 = rowH * 0.25;
	float k2 = floor(p.y / t2);
	float l2 = rowH * (2.0 + 7.0 * h11(k2 * 0.71 + seed));
	float s2 = floor(p.x / l2 + h11(k2 * 1.93 + seed));
	float m2 = step(0.52, h12(vec2(k2, s2) + seed * 3.1)) * pl(p.y, t2, 0.44, fw);
	m2 = fade(m2, 0.21 * dens, t2, fw);
	float t3 = rowH * 0.34;
	float k3 = floor(p.x / t3);
	float l3 = rowH * (3.0 + 10.0 * h11(k3 * 0.37 + seed * 2.0));
	float s3 = floor(p.y / l3 + h11(k3 * 2.3));
	float m3 = step(0.6, h12(vec2(s3, k3) + seed * 5.7)) * pl(p.x, t3, 0.4, fw);
	m3 = fade(m3, 0.16 * dens, t3, fw);
	float wires = max(m2, m3) * (1.0 - smoothstep(1.0, 1.8, uLayer));
	// top-metal power mesh: a crisp regular grid until the dive strips it
	float straps = max(pl(p.x + 0.004, 0.016, 0.075, fw), pl(p.y + 0.004, 0.016, 0.075, fw)) * (1.0 - smoothstep(0.2, 0.9, uLayer));
	s.m = max(rails * 0.8, wires);
	s.m = max(s.m, gates * 0.55);
	s.m = max(s.m, straps * 0.85);
	s.f = 0.22 + 0.05 * (dens - 0.5) + 0.07 * (r1 - 0.5) + 0.015 * (r2 - 0.5);
	s.h = body * 0.5 + wires * 0.8 + rails * 0.4;
	s.a = mix(vec3(0.03, 0.035, 0.032), vec3(0.09, 0.07, 0.05), body);
	// hard macros (register files, small arrays) placed through the logic
	vec2 gm = vec2(0.031, 0.022);
	vec2 cm = floor(p / gm);
	float hm = h12(cm + seed * 4.3);
	if (hm < 0.2) {
		vec2 sz = gm * vec2(0.42 + 0.34 * h12(cm + 1.7), 0.4 + 0.36 * h12(cm + 2.9));
		vec2 q2 = p - cm * gm - (gm - sz) * vec2(h12(cm + 3.3), h12(cm + 5.1));
		float mc = boxc(q2 - sz * 0.5, sz * 0.5, fw);
		if (mc > 0.001) {
			S t = s;
			sram(q2, sz, hm < 0.1 ? 2.0 : 1.0, 1.0, seed + hm * 9.0, fw, t);
			s.m = mix(s.m, t.m, mc);
			s.f = mix(s.f, t.f + 0.08 * (hm - 0.1), mc);
			s.h = mix(s.h, t.h, mc);
			s.a = mix(s.a, t.a, mc);
			s.sat = mix(s.sat, 0.8, mc);
			s.k = mix(s.k, 0.9, mc);
		}
	}
}

void sram(vec2 q, vec2 size, float nx, float ny, float seed, float fw, inout S s){
	vec2 sub = size / vec2(nx, ny);
	vec2 sid = floor(q / sub);
	vec2 sq = q - sid * sub;
	vec2 de = min(sq, sub - sq);
	float g = 0.0026;
	float inA = clamp((min(de.x, de.y) - g) / max(fw, 1e-7) + 0.5, 0.0, 1.0);
	vec2 cp = vec2(0.00044, 0.0007);
	float bl = pl(q.x, cp.x, 0.42, fw);
	float wl = pl(q.y, cp.y, 0.28, fw);
	float cells = max(bl * 0.85, wl * 0.6);
	// a few mats per subarray, separated by strap columns
	float strap = pl(q.x, sub.x / 4.0, 0.04, fw);
	cells = max(cells, strap);
	float alongX = step(de.y, de.x);
	float stripT = pl(alongX > 0.5 ? q.x : q.y, 0.0005, 0.5, fw);
	float strip = 0.55 + 0.45 * stripT;
	s.m = mix(strip, cells, inA);
	s.f = 0.5 + 0.03 * h12(sid + seed) + 0.02 * vn(q * 60.0 + seed);
	s.f = mix(s.f + 0.12, s.f, inA);
	s.h = s.m * 0.7;
	s.a = vec3(0.04, 0.05, 0.05);
}

float spiral(vec2 p, float r, float fw){
	// three-turn square spiral inductor
	float d = max(abs(p.x), abs(p.y));
	float turns = pl(d, r / 3.2, 0.42, fw) * step(d, r) * step(r * 0.25, d);
	float gap = step(abs(p.x), r * 0.08) * step(0.0, p.y);
	return turns * (1.0 - gap * 0.85);
}

void phy(vec2 q, vec2 size, float seed, float fw, inout S s){
	// SerDes lanes: a spiral inductor per lane, decoupling caps around it,
	// and the lane's wiring running in from the core side
	float lane = 0.018;
	float li = floor(q.y / lane);
	vec2 lc = vec2(q.x - size.x * 0.46, q.y - (li + 0.5) * lane);
	float r = lane * 0.34;
	float inInd = step(max(abs(lc.x), abs(lc.y)), r * 1.12);
	float ind = spiral(lc, r, fw);
	vec2 cc = (fract(q / 0.0016) - 0.5) * 0.0016;
	float caps = fade(boxc(cc, vec2(0.00052), fw), 0.42, 0.0016, fw);
	float wires = pl(q.y, 0.0009, 0.45, fw) * step(size.x * 0.82, q.x);
	float laneEdge = pl(q.y, lane, 0.07, fw);
	float m = mix(max(caps * 0.8, wires), ind, inInd);
	m = max(m, laneEdge * 0.85);
	s.m = m;
	s.f = 0.74 + 0.05 * h11(li + seed) + inInd * 0.12;
	s.h = m;
	s.a = vec3(0.05, 0.035, 0.025);
}

void bus(vec2 q, float dir, float seed, float fw, inout S s){
	float x = dir > 0.5 ? q.x : q.y;
	float y = dir > 0.5 ? q.y : q.x;
	float w = pl(x, 0.00062, 0.5, fw);
	float big = pl(x, 0.005, 0.14, fw);
	float rep = boxc(vec2(fract(y / 0.06) - 0.5, 0.0) * vec2(0.06, 1.0), vec2(0.0035, 1.0), fw);
	s.m = max(w * 0.85, big);
	s.m = mix(s.m, 0.9, rep * 0.5);
	s.f = 0.2 + 0.05 * vn(q * 50.0 + seed);
	s.h = s.m;
	s.a = vec3(0.02);
}

void enclave(vec2 q, vec2 size, float fw, inout S s){
	vec2 u = q / size;
	// internal moat
	float moat = 0.035;
	if (u.x < moat || u.y < moat || u.x > 1.0 - moat || u.y > 1.0 - moat) { filler(q, fw, s); s.f = 0.06; return; }
	if (u.x > 0.6 && u.y > 0.55) {
		vec2 o = vec2(0.6, 0.55) * size;
		sram(q - o, (vec2(0.965, 0.965) - vec2(0.6, 0.55)) * size, 2.0, 2.0, 41.0, fw, s);
		s.f += 0.06;
	} else if (u.x > 0.6) {
		// fuse array holding keys: short bars on a fine grid
		vec2 c = vec2(fract(q.x / 0.0011) - 0.5, fract(q.y / 0.0024) - 0.5) * vec2(0.0011, 0.0024);
		float bar = boxc(c, vec2(0.00018, 0.00075), fw);
		bar = fade(bar, 0.2, 0.0011, fw);
		s.m = bar + 0.15;
		s.f = 0.62;
		s.h = bar;
		s.a = vec3(0.05, 0.04, 0.06);
		if (u.y > 0.5) s.m = 0.1;
	} else if (u.y < 0.42) {
		// crypto datapath: bit-sliced columns of dense logic
		logic(q, 43.0, 0.0008, fw, s);
		float cols = pl(q.x, 0.0042, 0.1, fw);
		s.m = max(s.m, cols);
		s.f = 0.36;
	} else {
		logic(q, 47.0, 0.00095, fw, s);
		s.f = 0.33;
	}
}

void pads(vec2 p, float fw, float e, inout S s){
	// bond pads along every edge, a probe scrub mark in each opening
	float along = abs(p.x) > DX - 0.03 ? p.y : p.x;
	float pitch = 0.0125;
	vec2 pc = vec2((fract(along / pitch) - 0.5) * pitch, e - 0.0152);
	float pad = boxc(pc, vec2(0.0042, 0.0062), fw);
	float open = boxc(pc, vec2(0.0035, 0.0055), fw);
	float scrub = boxc(pc - vec2(0.0, -0.0012), vec2(0.0007, 0.0016), fw);
	float corner = step(DX - 0.04, abs(p.x)) * step(DY - 0.04, abs(p.y));
	pad *= 1.0 - corner;
	open *= 1.0 - corner;
	float ring = exp(-pow((e - 0.0255) / (0.0006 + fw), 2.0)) * 0.8;
	s.m = max(pad * (0.7 + 0.3 * open) - scrub * 0.5 * open, ring);
	s.f = mix(0.1, 0.93, pad);
	s.h = pad * 0.6 + open * 0.3;
	s.a = vec3(0.025);
}

S die(vec2 p, float fw){
	S s;
	s.m = 0.0; s.f = 0.1; s.h = 0.0; s.a = vec3(0.02); s.e = vec3(0.0); s.enc = 0.0; s.k = 1.0; s.sat = 0.3;
	float e = min(DX - abs(p.x), DY - abs(p.y));
	if (e < 0.0045) {
		// seal ring: guard lines around the die
		float g = max(pl(e, 0.0018, 0.4, fw), 0.0);
		s.m = g * step(0.0007, e);
		s.f = 0.85;
		s.h = s.m;
		return s;
	}
	if (e < 0.028) { pads(p, fw, e, s); s.sat = 0.5; return s; }
	filler(p, fw, s);
	int bt = 0;
	vec4 br = vec4(0.0), bi = vec4(0.0);
	for (int i = 0; i < NB; i++) {
		if (i >= uNB) break;
		vec4 r = uBlk[i];
		if (p.x >= r.x && p.y >= r.y && p.x <= r.z && p.y <= r.w) { bt = int(uInf[i].x + 0.5); br = r; bi = uInf[i]; }
	}
	if (bt == 0) return s;
	S f = s;
	vec2 q = p - br.xy;
	vec2 size = br.zw - br.xy;
	float ed = min(min(q.x, q.y), min(size.x - q.x, size.y - q.y));
	// logic reads as graphite until the lamp catches it; colour lives in the arrays and the sheen
	if (bt == 1) { s.k = 0.6; s.sat = 0.3; logic(p, bi.y, 0.00115, fw, s); }
	else if (bt == 2) {
		float nx = mod(bi.w, 16.0);
		float ny = floor(bi.w / 16.0);
		sram(q, size, nx, ny, bi.y, fw, s);
		s.f += bi.z - 0.5;
		s.sat = 0.8;
		s.k = 0.9;
	} else if (bt == 3) { phy(q, size, bi.y, fw, s); s.sat = 0.55; s.k = 0.75; }
	else if (bt == 4) { bus(q, bi.w, bi.y, fw, s); s.sat = 0.25; }
	else if (bt == 5) {
		enclave(q, size, fw, s);
		s.enc = 1.0;
		s.sat = 0.3;
		s.k = 0.7;
		// once sealed, memory reads as ciphertext from outside: a static scramble
		float scr = h12(floor(p / 0.0013) + 7.0);
		float sc = fade(scr, 0.5, 0.0013, fw);
		s.m = mix(s.m, s.m * (0.35 + 0.9 * sc), uLock * 0.85);
	}
	else if (bt == 6) { filler(p, fw, s); s.f = bi.z; s.m *= 0.6; }
	if (bt != 2 && bt != 5) s.f += (bi.z - 0.3) * 0.6;
	// block edges blend into the fill around them
	float k = clamp(ed / max(fw, 1e-7), 0.0, 1.0);
	s.sat = mix(f.sat, s.sat, k);
	s.k = mix(f.k, s.k, k);
	s.m = mix(f.m, s.m, k);
	s.f = mix(f.f, s.f, k);
	s.h = mix(f.h, s.h, k);
	s.a = mix(f.a, s.a, k);
	return s;
}

// distance and arc length to the request route
vec2 route(vec2 p){
	float best = 1e9, sAt = 0.0, acc = 0.0;
	for (int i = 0; i < 5; i++) {
		vec2 a = uPath[i], b = uPath[i + 1];
		vec2 ab = b - a;
		float L = length(ab);
		float t = clamp(dot(p - a, ab) / max(L * L, 1e-9), 0.0, 1.0);
		float d = length(p - a - ab * t);
		if (d < best) { best = d; sAt = acc + t * L; }
		acc += L;
	}
	return vec2(best, sAt / acc);
}

// signed distance to the ring rectangle, and the perimeter fraction walked
// from the door (on the bottom side) in both directions: 0 at the door, 1 opposite
vec2 ringP(vec2 p, vec4 r, float doorX){
	vec2 c = (r.xy + r.zw) * 0.5;
	vec2 h = (r.zw - r.xy) * 0.5;
	vec2 d = p - c;
	vec2 dd = abs(d) - h;
	float sd = length(max(dd, 0.0)) + min(max(dd.x, dd.y), 0.0);
	float per = 4.0 * (h.x + h.y);
	float dB = abs(d.y + h.y), dR = abs(d.x - h.x), dT = abs(d.y - h.y), dL = abs(d.x + h.x);
	float m = min(min(dB, dR), min(dT, dL));
	float s;
	if (m == dB) s = clamp(d.x + h.x, 0.0, 2.0 * h.x);
	else if (m == dR) s = 2.0 * h.x + clamp(d.y + h.y, 0.0, 2.0 * h.y);
	else if (m == dT) s = 2.0 * h.x + 2.0 * h.y + clamp(h.x - d.x, 0.0, 2.0 * h.x);
	else s = 4.0 * h.x + 2.0 * h.y + clamp(h.y - d.y, 0.0, 2.0 * h.y);
	float f = fract((s - (doorX - r.x)) / per);
	return vec2(sd, min(f, 1.0 - f) * 2.0);
}

vec3 envLight(vec3 R){
	float l = max(dot(R, uLamp), 0.0);
	float broad = pow(l, 8.0);
	float hot = pow(l, 90.0);
	// a faint fill bounced off the black velvet the chip sits on
	float fill = 0.03 + 0.03 * max(R.y, 0.0);
	// a cool strip light on the far side, so edges and lines separate from the black
	float l2 = max(dot(R, uLamp2), 0.0);
	vec3 cool = vec3(0.22, 0.5, 0.56) * pow(l2, 10.0) * 0.8 + vec3(0.6, 0.9, 1.0) * pow(l2, 140.0) * 1.6;
	return vec3(fill + 2.4 * broad) + vec3(1.0, 0.93, 0.82) * hot * 4.0 + cool;
}

vec3 shadeDie(S s, vec3 N, vec3 V, vec2 p, float fw){
	float cosV = clamp(dot(N, V), 0.0, 1.0);
	vec3 R = reflect(-V, N);
	float ph = s.f * 1.35 * (1.0 + 0.55 * (1.0 - cosV)) + uFilm + 0.18 * dot(R.xz, uLamp.xz);
	vec3 film = filmRamp(ph);
	float l = max(dot(R, uLamp), 0.0);
	// colour blooms where the lamp catches the layers; away from it the die is graphite,
	// tinted only as much as each material carries
	float lum = dot(film, vec3(0.3, 0.55, 0.15));
	float sheen = smoothstep(0.05, 0.6, pow(l, 6.0));
	film = mix(vec3(lum) * vec3(0.78, 0.86, 0.92), film, mix(s.sat, min(1.0, s.sat + 0.62), sheen));
	// the sealed region turns violet as it locks
	float encl = s.enc * uLock;
	film = mix(film, violetRamp(ph * 0.8 + 0.25) * 0.75, encl);
	vec3 env = envLight(R);
	vec3 metal = film * env + vec3(1.0, 0.95, 0.88) * pow(l, 90.0) * 2.0;
	vec3 diel = film * 0.28 * env + s.a * (0.25 + 0.75 * max(dot(N, uLamp), 0.0));
	vec3 c = mix(diel, metal, clamp(s.m, 0.0, 1.0)) * mix(s.k, 0.8, encl);
	c += s.e;
	return c;
}

vec3 overlays(vec2 p, float fw, float encMask){
	vec3 add = vec3(0.0);
	float t = uTime;
	// the request: ciphertext dashes running along the route
	vec2 rt = route(p);
	float w = 0.0016 + fw * 0.6;
	float core = exp(-pow(rt.x / w, 2.0));
	float halo = exp(-pow(rt.x / (w * 5.0), 2.0)) * 0.25;
	float head = uFlow;
	float behind = head - rt.y;
	float lit = step(0.0, behind) * step(0.001, uFlow);
	float trail = lit * (0.25 + 0.75 * exp(-behind * 9.0));
	float dash = 0.55 + 0.45 * step(0.45, fract(rt.y * 160.0 - t * 1.4));
	float spot = exp(-pow((rt.y - head) * 60.0, 2.0)) * step(0.001, uFlow) * (1.0 - step(0.999, uFlow) * 0.7);
	float req = (core * dash + halo) * trail * (1.0 - uAnswer * 0.6) * (1.0 - uPurge);
	add += TEAL * (req * 2.2 + spot * core * 6.0 + spot * halo * 4.0);
	// the answer streams back the same way
	float ah = 1.0 - uAnswer;
	float ahead = rt.y - ah;
	float alit = step(0.0, ahead) * step(0.001, uAnswer) * (1.0 - step(0.999, uAnswer));
	float atrail = alit * exp(-ahead * 7.0);
	float aspot = exp(-pow((rt.y - ah) * 60.0, 2.0)) * step(0.001, uAnswer) * (1.0 - step(0.999, uAnswer));
	add += GOLD * ((core * dash + halo) * atrail * 2.4 + aspot * (core * 6.0 + halo * 4.0));
	// the encrypted link off the die, towards the GPU
	float ly = abs(p.y - 0.02);
	float onLink = step(0.418, p.x) * exp(-pow(ly / (0.0018 + fw), 2.0));
	float flowL = 0.5 + 0.5 * step(0.5, fract(p.x * 90.0 - t * 1.8));
	add += TEAL * onLink * flowL * uLink * 1.2;
	// seal ring around the sealed region
	vec4 ring = vec4(uEnc.xy - 0.0065, uEnc.zw + 0.0065);
	vec2 rp = ringP(p, ring, 0.34);
	float r1 = exp(-pow(rp.x / (0.0009 + fw * 0.7), 2.0));
	float r2 = exp(-pow((rp.x - 0.0028) / (0.0007 + fw * 0.7), 2.0));
	float drawn = step(rp.y, uSeal) * step(0.0001, uSeal);
	float doorZone = step(abs(p.x - 0.34), 0.0075) * step(p.y, uEnc.y);
	float gate = 1.0 - doorZone * uDoor;
	float edgeGlow = exp(-pow((rp.y - uSeal) * 90.0, 2.0)) * step(0.0001, uSeal) * (1.0 - step(0.999, uSeal));
	vec3 vio = mix(VIOLET, vec3(0.75, 0.7, 1.0), 0.25);
	add += vio * (r1 + r2 * 0.7) * drawn * gate * (0.9 + 1.4 * uLock);
	add += vec3(0.85, 0.82, 1.0) * edgeGlow * (r1 + r2) * 3.0;
	add += vio * exp(-pow(rp.x / 0.006, 2.0)) * drawn * gate * 0.12 * (0.5 + uLock);
	// highlight while the region presents its credentials
	float inE = step(uEnc.x, p.x) * step(uEnc.y, p.y) * step(p.x, uEnc.z) * step(p.y, uEnc.w);
	float hiEdge = exp(-pow((rp.x + 0.0065) / (0.0012 + fw), 2.0));
	add += vec3(0.9, 0.85, 0.75) * hiEdge * uHi * (1.0 - uSeal) * 0.8;
	// activity while the model runs inside, then the purge sweep clears it
	vec2 cell = floor(p / 0.0024);
	float flick = step(0.93, h12(cell + floor(t * 9.0) * 0.37));
	float sweepX = mix(uEnc.x - 0.01, uEnc.z + 0.01, uPurge);
	float alive = step(sweepX, p.x) + step(uPurge, 0.0001);
	add += mix(TEAL, vec3(0.8, 0.95, 1.0), 0.5) * flick * inE * uActive * clamp(alive, 0.0, 1.0) * 0.55;
	float sweep = exp(-pow((p.x - sweepX) / (0.0016 + fw), 2.0)) * inE * step(0.001, uPurge) * (1.0 - step(0.999, uPurge));
	add += vec3(0.85, 0.82, 1.0) * sweep * 2.5;
	return add;
}

vec3 aces(vec3 x){ return clamp(x * (2.51 * x + 0.03) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }

vec2 boxHit(vec3 ro, vec3 rd, vec3 bmin, vec3 bmax, out vec3 n){
	vec3 inv = 1.0 / rd;
	vec3 t0 = (bmin - ro) * inv, t1 = (bmax - ro) * inv;
	vec3 tmn = min(t0, t1), tmx = max(t0, t1);
	float tn = max(max(tmn.x, tmn.y), tmn.z);
	float tf = min(min(tmx.x, tmx.y), tmx.z);
	n = vec3(0.0);
	if (tn > tf || tf < 0.0) return vec2(-1.0);
	if (tn == tmn.x) n = vec3(-sign(rd.x), 0.0, 0.0);
	else if (tn == tmn.y) n = vec3(0.0, -sign(rd.y), 0.0);
	else n = vec3(0.0, 0.0, -sign(rd.z));
	return vec2(tn, tf);
}

float sdRR(vec2 p, vec2 h, float r){ vec2 q = abs(p) - h + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }

// lid frame: hinge on the back edge, plus the slide-in offset
vec3 toLid(vec3 p){
	vec3 hinge = vec3(0.0, LB, -LH) + uLidOff;
	vec3 r = p - hinge;
	float c = cos(uLidAng), s = sin(uLidAng);
	// inverse of a rotation that lifts the front edge
	float y = r.y * c - r.z * s;
	float z = r.y * s + r.z * c;
	return vec3(r.x, y, z) + vec3(0.0, LB, -LH);
}
vec3 toLidDir(vec3 d){
	float c = cos(uLidAng), s = sin(uLidAng);
	return vec3(d.x, d.y * c - d.z * s, d.y * s + d.z * c);
}
vec3 fromLidDir(vec3 d){
	float c = cos(uLidAng), s = sin(uLidAng);
	return vec3(d.x, d.y * c + d.z * s, -d.y * s + d.z * c);
}

void main(){
	vec2 q = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y - uShift;
	vec3 rd = normalize(uFwd * uFocal + uRight * q.x + uUp * q.y);
	vec3 ro = uCam;
	vec3 V = -rd;

	// ---- uniform-flow samples: die plane, substrate plane, lid plane ----
	float tp = (DT - ro.y) / rd.y;
	vec3 pp = ro + rd * max(tp, 0.0);
	vec2 dp = vec2(pp.x, -pp.z);
	vec2 dfw = fwidth(dp);
	float fw = max(dfw.x, dfw.y);
	float coc = uAperture * abs(tp - uFocus) / max(uFocus, 1e-3);
	float fwE = fw + coc;
	S ds = die(dp, fwE);
	vec3 pb = pp + vec3(0.0, ds.h * fwE * 0.7, 0.0);
	vec3 nb = cross(dFdx(pb), dFdy(pb));
	nb = length(nb) > 1e-12 ? normalize(nb) : vec3(0.0, 1.0, 0.0);
	if (nb.y < 0.0) nb = -nb;
	nb = normalize(mix(vec3(0.0, 1.0, 0.0), nb, 0.9));

	vec3 lro = toLid(ro);
	vec3 lrd = toLidDir(rd);
	float tl = (LT - lro.y) / lrd.y;
	vec3 lp = lro + lrd * max(tl, 0.0);
	vec2 luv = vec2(lp.x / (2.0 * LH) + 0.5, 0.5 - lp.z / (2.0 * LH));
	float lcoc = uAperture * abs(tl - uFocus) / max(uFocus, 1e-3);
	float pxuv = max(length(dFdx(luv)), length(dFdy(luv)));
	float lbl = 1.0 + (lcoc / (2.0 * LH)) / max(pxuv, 1e-6);
	vec2 gx = dFdx(luv) * lbl, gy = dFdy(luv) * lbl;

	// ---- trace ----
	float tBest = 1e9; int id = 0; vec3 n = vec3(0.0); vec3 nn;
	vec2 hs = boxHit(ro, rd, vec3(-1.0, -0.05, -1.0), vec3(1.0, 0.0, 1.0), nn);
	if (hs.x > 0.0 && hs.x < tBest) { tBest = hs.x; id = 1; n = nn; }
	vec2 hd = boxHit(ro, rd, vec3(-DX, 0.0, -DY), vec3(DX, DT, DY), nn);
	if (hd.x > 0.0 && hd.x < tBest) { tBest = hd.x; id = 2; n = nn; }
	if (uLidVis > 0.001) {
		vec2 hl = boxHit(lro, lrd, vec3(-LH, LB, -LH), vec3(LH, LT, LH), nn);
		if (hl.x > 0.0 && hl.x < tBest) {
			vec3 lh = lro + lrd * hl.x;
			if (sdRR(lh.xz, vec2(LH), LR) < 0.0) { tBest = hl.x; id = 3; n = nn; }
		}
	}

	// ---- background: black velvet, a breath of lamp spill ----
	vec3 col = vec3(0.0035, 0.004, 0.0048) + vec3(0.010, 0.016, 0.017) * exp(-dot(q, q) * 2.2);

	vec3 P = ro + rd * tBest;
	if (id == 2) {
		if (n.y > 0.5) {
			col = shadeDie(ds, nb, V, dp, fwE);
			col += overlays(dp, fwE, ds.enc);
			// rim light along the top edges
			float e = min(DX - abs(dp.x), DY - abs(dp.y));
			col += vec3(0.9, 0.86, 0.8) * exp(-e / (0.0012 + fw * 1.5)) * (0.15 + 1.2 * pow(max(dot(reflect(-V, vec3(0, 1, 0)), uLamp), 0.0), 3.0));
		} else {
			// die sidewall: polished silicon, a sharp highlight along its edge
			vec3 R = reflect(-V, n);
			float l = max(dot(R, uLamp), 0.0);
			col = vec3(0.012, 0.013, 0.016) + vec3(0.5, 0.52, 0.56) * pow(l, 12.0) + vec3(0.03) * max(n.y, 0.0);
			float top = smoothstep(DT - 0.004, DT, P.y);
			col += vec3(0.4, 0.42, 0.45) * top * 0.35;
		}
	} else if (id == 1) {
		vec2 sp = P.xz;
		if (n.y > 0.5) {
			// solder mask over the organic substrate
			float grain = vn(sp * 37.0);
			vec3 base = vec3(0.010, 0.015, 0.013) * (0.8 + 0.4 * grain);
			vec3 R = reflect(-V, vec3(0.0, 1.0, 0.0));
			float l = max(dot(R, uLamp), 0.0);
			col = base + vec3(0.016, 0.022, 0.021) * pow(l, 8.0) + vec3(0.05, 0.055, 0.055) * pow(l, 90.0);
			// decoupling capacitors in a band around the die
			vec2 a = abs(sp);
			float sideBand = step(0.56, a.x) * step(a.x, 0.66) * step(a.y, 0.33);
			float endBand = step(0.47, a.y) * step(a.y, 0.55) * step(a.x, 0.42);
			vec2 cpos = sideBand > 0.5 ? vec2(a.x - 0.61, fract(sp.y / 0.052) * 0.052 - 0.026) : vec2(fract(sp.x / 0.052) * 0.052 - 0.026, a.y - 0.51);
			vec2 csz = sideBand > 0.5 ? vec2(0.018, 0.0095) : vec2(0.0095, 0.018);
			float cap = (sideBand + endBand) * boxc(cpos, csz, fw);
			float term = cap * (1.0 - boxc(cpos, sideBand > 0.5 ? vec2(0.011, 0.012) : vec2(0.012, 0.011), fw));
			col = mix(col, vec3(0.035, 0.024, 0.014) * (0.5 + pow(l, 6.0) * 2.0), cap);
			col = mix(col, vec3(0.07, 0.072, 0.075) * (0.15 + pow(l, 8.0) * 1.6), term);
			// lid seal footprint and the pin-one mark
			float foot = smoothstep(0.86, 0.87, max(a.x, a.y)) * (1.0 - smoothstep(0.93, 0.935, max(a.x, a.y)));
			col = mix(col, vec3(0.009, 0.011, 0.01) + vec3(0.03) * pow(l, 40.0), foot * 0.6);
			vec2 pin = sp - vec2(-0.955, -0.955);
			float tri = step(pin.x, 0.03) * step(pin.y, 0.03) * step(pin.x + pin.y, 0.035) * step(0.0, pin.x) * step(0.0, pin.y);
			col = mix(col, GOLD * (0.25 + 2.0 * pow(l, 5.0)), tri);
			// the encrypted link runs off the package toward the GPU
			float ly = abs(sp.y + 0.02);
			float trace = step(0.5, sp.x) * step(sp.x, 0.97) * exp(-pow(ly / (0.0025 + fw), 2.0));
			col = mix(col, GOLD * (0.03 + pow(l, 8.0) * 0.35), trace * 0.5 * uLink);
			float flowL = 0.5 + 0.5 * step(0.5, fract(sp.x * 30.0 - uTime * 1.2));
			col += TEAL * trace * flowL * uLink * 0.9;
			// contact shadow around the die
			vec2 dd = max(a - vec2(DX, DY), 0.0);
			float dist = length(dd);
			col *= 1.0 - 0.75 * exp(-dist / 0.018);
		} else {
			vec3 R = reflect(-V, n);
			col = vec3(0.01, 0.012, 0.012) + vec3(0.2) * pow(max(dot(R, uLamp), 0.0), 10.0);
		}
	} else if (id == 3) {
		vec3 lh = lro + lrd * tBest;
		vec3 nw = fromLidDir(n);
		vec3 R = reflect(-V, nw);
		float l = max(dot(R, uLamp), 0.0);
		if (n.y > 0.5) {
			// lapped nickel with laser marking
			vec4 mk = textureGrad(uMark, luv, gx, gy);
			float brush = vn(vec2(lh.x * 3.0, lh.z * 700.0)) * 0.6 + vn(vec2(lh.x * 9.0, lh.z * 2100.0)) * 0.4;
			float sd = sdRR(lh.xz, vec2(LH), LR);
			// lapped plateau inside a stepped flange, as on a real heat spreader
			float plateau = smoothstep(-0.088, -0.092, sd);
			// a softbox reflection: one soft diagonal band across the lapped face, moved by the lamp
			float bp = dot(lh.xz, vec2(0.8, -0.6)) - uLamp.x * 1.4 - uFilm * 3.0;
			float band = exp(-bp * bp / 0.16);
			float lk = 0.35 + 0.65 * pow(l, 2.0);
			vec3 metal = vec3(0.15, 0.155, 0.16) * (0.04 + 1.05 * band * lk) + vec3(1.0, 0.97, 0.92) * pow(band, 10.0) * 0.16 * lk;
			metal *= 0.86 + 0.28 * brush;
			metal = mix(metal * 0.55 + vec3(0.012), metal, plateau);
			// laser-etched marks are frosted: they scatter instead of mirroring the lamp
			vec3 etch = vec3(0.36, 0.36, 0.35) * (0.3 + 0.35 * max(dot(nw, uLamp), 0.0));
			etch = mix(etch, GOLD * 0.62, mk.g);
			col = mix(metal, etch, mk.r * plateau);
			col += vec3(0.85, 0.83, 0.8) * exp(-abs(sd + 0.09) / 0.0025) * (0.08 + 0.7 * pow(l, 3.0));
			col += vec3(0.85, 0.83, 0.8) * exp(sd / 0.005) * (0.05 + 0.45 * pow(l, 3.0));
		} else if (n.y < -0.5) {
			// the underside: bare copper and a thermal-paste imprint of the die
			vec2 a = abs(lh.xz);
			float paste = step(a.x, DX + 0.02) * step(a.y, DY + 0.02);
			vec3 cu = COPPER * (0.1 + 0.9 * pow(l, 3.0)) + vec3(1.0, 0.7, 0.5) * pow(l, 30.0);
			col = mix(cu, vec3(0.08, 0.085, 0.09) * (0.4 + pow(l, 4.0)), paste * 0.85);
		} else {
			col = vec3(0.12, 0.122, 0.125) * (0.15 + pow(l, 4.0) * 2.0);
		}
		col = mix(vec3(0.0035, 0.004, 0.0048), col, uLidVis);
	}

	// shadow the lid throws as it settles
	if (id == 1 || id == 2) {
		float gap = uLidOff.y + (uLidAng > 0.0 ? sin(uLidAng) * 1.2 : 0.0);
		float cover = uLidVis * (1.0 - smoothstep(0.0, 0.9, gap));
		vec2 a = abs(P.xz - uLidOff.xz);
		float under = 1.0 - smoothstep(LH - 0.05, LH + 0.25, max(a.x, a.y));
		col *= 1.0 - 0.85 * cover * under;
	}

	col = aces(col * 1.15 * uExpo);
	col = pow(col, vec3(1.0 / 2.2));
	// circle of confusion, as a fraction of the frame height, for the depth-of-field pass
	float tc = id > 0 ? tBest : uFocus * 2.5;
	float cocPx = uAperture * abs(tc - uFocus) / max(tc, 1e-3) * uFocal;
	outColor = vec4(col, clamp(cocPx / 0.045, 0.0, 1.0));
}`;

// ---- post: downsample, separable blur, composite (depth of field, bloom, lens) ----
const DOWN = `#version 300 es
precision highp float;
uniform sampler2D uTex;
uniform vec2 uRes, uSrc;
out vec4 o;
void main(){
	vec2 uv = gl_FragCoord.xy / uRes;
	vec2 t = 1.0 / uSrc;
	o = 0.25 * (texture(uTex, uv + vec2(-t.x, -t.y)) + texture(uTex, uv + vec2(t.x, -t.y)) + texture(uTex, uv + vec2(-t.x, t.y)) + texture(uTex, uv + vec2(t.x, t.y)));
}`;

const BLUR = `#version 300 es
precision highp float;
uniform sampler2D uTex;
uniform vec2 uRes, uDir;
out vec4 o;
void main(){
	vec2 uv = gl_FragCoord.xy / uRes;
	vec2 d = uDir / uRes;
	o = texture(uTex, uv) * 0.2270270270
		+ (texture(uTex, uv + d * 1.3846153846) + texture(uTex, uv - d * 1.3846153846)) * 0.3162162162
		+ (texture(uTex, uv + d * 3.2307692308) + texture(uTex, uv - d * 3.2307692308)) * 0.0702702703;
}`;

const COMP = `#version 300 es
precision highp float;
uniform sampler2D uScene, uQ, uE;
uniform vec2 uRes;
uniform float uTime, uBloom;
out vec4 o;
float h12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
void main(){
	vec2 uv = gl_FragCoord.xy / uRes;
	vec4 sc = texture(uScene, uv);
	vec3 q = texture(uQ, uv).rgb;
	vec3 e = texture(uE, uv).rgb;
	// macro depth of field: out-of-focus areas take the blurred image
	vec3 col = mix(sc.rgb, q, smoothstep(0.25, 0.95, sc.a));
	// bloom from the hot edges, pulses and the seal ring, screened on top
	vec3 bloom = (max(q - 0.66, 0.0) * 0.55 + max(e - 0.42, 0.0) * 0.9) * uBloom;
	col = 1.0 - (1.0 - col) * (1.0 - clamp(bloom, 0.0, 1.0));
	vec2 c = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
	col *= mix(0.62, 1.0, smoothstep(1.3, 0.3, length(c * vec2(0.82, 1.0))));
	col += (h12(gl_FragCoord.xy + fract(uTime) * 61.0) - 0.5) * (1.6 / 255.0);
	o = vec4(col, 1.0);
}`;

const compile = (gl: WebGL2RenderingContext, type: number, src: string): WebGLShader => {
	const sh = gl.createShader(type);
	if (!sh) throw new Error("shader");
	gl.shaderSource(sh, src);
	gl.compileShader(sh);
	if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) ?? "compile");
	return sh;
};

// ---- lid marking, painted on a canvas and uploaded as a texture -----------
const paintMarking = (cv: HTMLCanvasElement, m: MarkInfo): void => {
	const S = 1024;
	cv.width = S;
	cv.height = S;
	const c = cv.getContext("2d");
	if (!c) return;
	c.fillStyle = "#000";
	c.fillRect(0, 0, S, S);
	const mono = '"Azeret Mono", ui-monospace, monospace';
	const disp = '"Hubot Sans", system-ui, sans-serif';
	// red channel: frosted etch. green channel: the measurement, etched in gold
	c.fillStyle = "#f00";
	c.textBaseline = "alphabetic";
	c.font = `600 112px ${disp}`;
	c.fillText("LibertAI", 92, 228);
	c.font = `500 40px ${mono}`;
	c.fillText(m.model.toUpperCase(), 96, 316);
	c.font = `400 30px ${mono}`;
	c.fillText(`${m.vcpu.toUpperCase()}  SEV-SNP`, 96, 372);
	c.fillText(m.gpu.toUpperCase(), 96, 418);
	// lot code: the live launch measurement
	c.font = `500 30px ${mono}`;
	c.fillText("LOT", 96, 560);
	c.fillStyle = "#ff0";
	const hx = m.measurement.toUpperCase();
	for (let i = 0; i < 3; i++) c.fillText(hx.slice(i * 32, i * 32 + 32), 186, 560 + i * 46);
	c.fillStyle = "#f00";
	c.font = `400 28px ${mono}`;
	c.fillText(m.eth, 96, 760);
	// 2D bit field of the measurement: 24 x 16 cells, one per bit
	const bits = hx.split("").flatMap((ch) => {
		const v = parseInt(ch, 16);
		return [8, 4, 2, 1].map((b) => (v & b ? 1 : 0));
	});
	const cell = 11;
	const ox = S - 96 - 24 * cell;
	const oy = 132;
	bits.forEach((b, i) => {
		if (!b) return;
		const x = i % 24;
		const y = Math.floor(i / 24);
		c.fillRect(ox + x * cell + 1, oy + y * cell + 1, cell - 2, cell - 2);
	});
	c.fillRect(ox - 6, oy - 6, 24 * cell + 12, 2);
	c.fillRect(ox - 6, oy - 6, 2, 16 * cell + 12);
	// pin-one triangle and an alignment circle
	c.beginPath();
	c.moveTo(70, S - 70);
	c.lineTo(130, S - 70);
	c.lineTo(70, S - 130);
	c.closePath();
	c.fill();
	c.lineWidth = 4;
	c.strokeStyle = "#f00";
	c.beginPath();
	c.arc(S - 110, S - 110, 26, 0, Math.PI * 2);
	c.stroke();
};

export interface DieRenderer {
	render(state: DieState, time: number): void;
	resize(): void;
	setMarking(m: MarkInfo): void;
	/** project a world point to CSS pixels; null when behind the camera */
	project(p: [number, number, number]): [number, number] | null;
	quality(): number;
	setQuality(q: number): void;
	readonly ok: boolean;
}

const camBasis = (pose: Pose) => {
	const [tx, ty, tz] = pose.t;
	const cp = Math.cos(pose.pitch);
	const cam: [number, number, number] = [
		tx + pose.dist * cp * Math.sin(pose.yaw),
		ty + pose.dist * Math.sin(pose.pitch),
		tz + pose.dist * cp * Math.cos(pose.yaw),
	];
	const f = [tx - cam[0], ty - cam[1], tz - cam[2]];
	const fl = Math.hypot(f[0], f[1], f[2]);
	const fwd: [number, number, number] = [f[0] / fl, f[1] / fl, f[2] / fl];
	// right = fwd x up(0,1,0)
	let r: [number, number, number] = [-fwd[2], 0, fwd[0]];
	const rl = Math.hypot(r[0], r[2]) || 1;
	r = [r[0] / rl, 0, r[2] / rl];
	// up = right x fwd
	const up: [number, number, number] = [
		r[1] * fwd[2] - r[2] * fwd[1],
		r[2] * fwd[0] - r[0] * fwd[2],
		r[0] * fwd[1] - r[1] * fwd[0],
	];
	return { cam, fwd, right: r, up, focal: 0.5 / Math.tan(pose.fov / 2), dist: fl };
};

interface Target {
	tex: WebGLTexture;
	fb: WebGLFramebuffer;
	w: number;
	h: number;
}

export function createDieRenderer(canvas: HTMLCanvasElement, mark: MarkInfo): DieRenderer {
	const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, premultipliedAlpha: false, powerPreference: "high-performance" });
	const dead: DieRenderer = {
		render() {},
		resize() {},
		setMarking() {},
		project: () => null,
		quality: () => 0,
		setQuality() {},
		ok: false,
	};
	if (!gl) return dead;
	const link = (frag: string): WebGLProgram => {
		const p = gl.createProgram();
		if (!p) throw new Error("program");
		gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, VERT));
		gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, frag));
		gl.bindAttribLocation(p, 0, "aPos");
		gl.linkProgram(p);
		if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? "link");
		return p;
	};
	let prog: WebGLProgram;
	let down: WebGLProgram;
	let blur: WebGLProgram;
	let comp: WebGLProgram;
	try {
		prog = link(FRAG);
		down = link(DOWN);
		blur = link(BLUR);
		comp = link(COMP);
	} catch (e) {
		console.warn("[die-shot] shader unavailable", e);
		return dead;
	}
	const buf = gl.createBuffer();
	gl.bindBuffer(gl.ARRAY_BUFFER, buf);
	gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
	gl.enableVertexAttribArray(0);
	gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

	gl.useProgram(prog);
	const U = (n: string) => gl.getUniformLocation(prog, n);
	const loc = {
		res: U("uRes"), time: U("uTime"), cam: U("uCam"), fwd: U("uFwd"), right: U("uRight"), up: U("uUp"),
		focal: U("uFocal"), shift: U("uShift"), lamp: U("uLamp"), lamp2: U("uLamp2"), film: U("uFilm"), focus: U("uFocus"),
		aperture: U("uAperture"), lidAng: U("uLidAng"), lidVis: U("uLidVis"), lidOff: U("uLidOff"),
		mark: U("uMark"), layer: U("uLayer"), seal: U("uSeal"), lock: U("uLock"), flow: U("uFlow"),
		answer: U("uAnswer"), door: U("uDoor"), link: U("uLink"), active: U("uActive"), purge: U("uPurge"),
		hi: U("uHi"), expo: U("uExpo"), blk: U("uBlk"), inf: U("uInf"), nb: U("uNB"), enc: U("uEnc"), path: U("uPath"),
	};
	const fp = floorplan();
	gl.uniform4fv(loc.blk, fp.rects);
	gl.uniform4fv(loc.inf, fp.info);
	gl.uniform1i(loc.nb, fp.n);
	gl.uniform4f(loc.enc, ...ENCLAVE);
	gl.uniform2fv(loc.path, new Float32Array(PATH.flat()));
	gl.uniform1i(loc.mark, 0);
	const P = (p: WebGLProgram, n: string) => gl.getUniformLocation(p, n);
	const dl = { tex: P(down, "uTex"), res: P(down, "uRes"), src: P(down, "uSrc") };
	const bl = { tex: P(blur, "uTex"), res: P(blur, "uRes"), dir: P(blur, "uDir") };
	const cl = { scene: P(comp, "uScene"), q: P(comp, "uQ"), e: P(comp, "uE"), res: P(comp, "uRes"), time: P(comp, "uTime"), bloom: P(comp, "uBloom") };

	const tex = gl.createTexture();
	const markCanvas = document.createElement("canvas");
	const aniso = gl.getExtension("EXT_texture_filter_anisotropic");
	const upload = (m: MarkInfo): void => {
		paintMarking(markCanvas, m);
		gl.activeTexture(gl.TEXTURE0);
		gl.bindTexture(gl.TEXTURE_2D, tex);
		gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, markCanvas);
		gl.generateMipmap(gl.TEXTURE_2D);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
		if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
	};
	upload(mark);

	// render targets: the scene, then a half / quarter / eighth chain for blur and bloom
	const makeTarget = (w: number, h: number, old?: Target): Target => {
		if (old) {
			gl.deleteTexture(old.tex);
			gl.deleteFramebuffer(old.fb);
		}
		const t = gl.createTexture()!;
		gl.bindTexture(gl.TEXTURE_2D, t);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
		const fb = gl.createFramebuffer()!;
		gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
		gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
		gl.bindFramebuffer(gl.FRAMEBUFFER, null);
		return { tex: t, fb, w, h };
	};
	let rt: { scene: Target; half: Target; q1: Target; q2: Target; e1: Target; e2: Target } | null = null;

	let q = 1;
	let cssW = 1;
	let cssH = 1;
	let last: ReturnType<typeof camBasis> | null = null;
	let lastShift: [number, number] = [0, 0];
	const resize = (): void => {
		cssW = canvas.clientWidth || innerWidth;
		cssH = canvas.clientHeight || innerHeight;
		const dpr = Math.min(devicePixelRatio || 1, 1.6) * q;
		const w = Math.max(8, Math.round(cssW * dpr));
		const h = Math.max(8, Math.round(cssH * dpr));
		if (canvas.width !== w || canvas.height !== h || !rt) {
			canvas.width = w;
			canvas.height = h;
			const hw = Math.max(2, w >> 1);
			const hh = Math.max(2, h >> 1);
			const qw = Math.max(2, w >> 2);
			const qh = Math.max(2, h >> 2);
			const ew = Math.max(2, w >> 3);
			const eh = Math.max(2, h >> 3);
			rt = {
				scene: makeTarget(w, h, rt?.scene),
				half: makeTarget(hw, hh, rt?.half),
				q1: makeTarget(qw, qh, rt?.q1),
				q2: makeTarget(qw, qh, rt?.q2),
				e1: makeTarget(ew, eh, rt?.e1),
				e2: makeTarget(ew, eh, rt?.e2),
			};
		}
	};
	resize();

	const pass = (target: Target | null, w: number, h: number): void => {
		gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.fb : null);
		gl.viewport(0, 0, w, h);
		gl.drawArrays(gl.TRIANGLES, 0, 3);
	};
	const downTo = (src: Target, dst: Target): void => {
		gl.useProgram(down);
		gl.activeTexture(gl.TEXTURE1);
		gl.bindTexture(gl.TEXTURE_2D, src.tex);
		gl.uniform1i(dl.tex, 1);
		gl.uniform2f(dl.res, dst.w, dst.h);
		gl.uniform2f(dl.src, src.w, src.h);
		pass(dst, dst.w, dst.h);
	};
	const blurTo = (src: Target, dst: Target, dx: number, dy: number): void => {
		gl.useProgram(blur);
		gl.activeTexture(gl.TEXTURE1);
		gl.bindTexture(gl.TEXTURE_2D, src.tex);
		gl.uniform1i(bl.tex, 1);
		gl.uniform2f(bl.res, dst.w, dst.h);
		gl.uniform2f(bl.dir, dx, dy);
		pass(dst, dst.w, dst.h);
	};

	return {
		ok: true,
		resize,
		quality: () => q,
		setQuality(v: number) {
			q = v;
			resize();
		},
		setMarking: upload,
		project(p) {
			if (!last) return null;
			const v = [p[0] - last.cam[0], p[1] - last.cam[1], p[2] - last.cam[2]];
			const z = v[0] * last.fwd[0] + v[1] * last.fwd[1] + v[2] * last.fwd[2];
			if (z <= 0.01) return null;
			const x = (v[0] * last.right[0] + v[1] * last.right[1] + v[2] * last.right[2]) / z * last.focal;
			const y = (v[0] * last.up[0] + v[1] * last.up[1] + v[2] * last.up[2]) / z * last.focal;
			return [cssW / 2 + (x + lastShift[0]) * cssH, cssH / 2 - (y + lastShift[1]) * cssH];
		},
		render(s, time) {
			if (!rt) return;
			const b = camBasis(s.pose);
			last = b;
			lastShift = s.pose.shift;
			gl.useProgram(prog);
			gl.activeTexture(gl.TEXTURE0);
			gl.bindTexture(gl.TEXTURE_2D, tex);
			gl.uniform2f(loc.res, rt.scene.w, rt.scene.h);
			gl.uniform1f(loc.time, time);
			gl.uniform3f(loc.cam, ...b.cam);
			gl.uniform3f(loc.fwd, ...b.fwd);
			gl.uniform3f(loc.right, ...b.right);
			gl.uniform3f(loc.up, ...b.up);
			gl.uniform1f(loc.focal, b.focal);
			gl.uniform2f(loc.shift, ...s.pose.shift);
			const ce = Math.cos(s.lampEl);
			gl.uniform3f(loc.lamp, ce * Math.sin(s.lampAz), Math.sin(s.lampEl), -ce * Math.cos(s.lampAz));
			// the cool strip light sits across from the key lamp, a little lower
			const az2 = s.lampAz + 2.5;
			const el2 = s.lampEl * 0.8;
			const c2 = Math.cos(el2);
			gl.uniform3f(loc.lamp2, c2 * Math.sin(az2), Math.sin(el2), -c2 * Math.cos(az2));
			gl.uniform1f(loc.film, s.film);
			gl.uniform1f(loc.focus, b.dist);
			gl.uniform1f(loc.aperture, s.aperture);
			gl.uniform1f(loc.lidAng, s.lidAng);
			gl.uniform1f(loc.lidVis, s.lidVis);
			gl.uniform3f(loc.lidOff, ...s.lidOff);
			gl.uniform1f(loc.layer, s.layer);
			gl.uniform1f(loc.seal, s.seal);
			gl.uniform1f(loc.lock, s.lock);
			gl.uniform1f(loc.flow, s.flow);
			gl.uniform1f(loc.answer, s.answer);
			gl.uniform1f(loc.door, s.door);
			gl.uniform1f(loc.link, s.link);
			gl.uniform1f(loc.active, s.active);
			gl.uniform1f(loc.purge, s.purge);
			gl.uniform1f(loc.hi, s.hi);
			gl.uniform1f(loc.expo, s.expo ?? 1);
			pass(rt.scene, rt.scene.w, rt.scene.h);

			downTo(rt.scene, rt.half);
			downTo(rt.half, rt.q1);
			blurTo(rt.q1, rt.q2, 1.2, 0);
			blurTo(rt.q2, rt.q1, 0, 1.2);
			downTo(rt.q1, rt.e1);
			blurTo(rt.e1, rt.e2, 1.6, 0);
			blurTo(rt.e2, rt.e1, 0, 1.6);
			blurTo(rt.e1, rt.e2, 2.4, 0);
			blurTo(rt.e2, rt.e1, 0, 2.4);

			gl.useProgram(comp);
			gl.activeTexture(gl.TEXTURE1);
			gl.bindTexture(gl.TEXTURE_2D, rt.scene.tex);
			gl.activeTexture(gl.TEXTURE2);
			gl.bindTexture(gl.TEXTURE_2D, rt.q1.tex);
			gl.activeTexture(gl.TEXTURE3);
			gl.bindTexture(gl.TEXTURE_2D, rt.e1.tex);
			gl.uniform1i(cl.scene, 1);
			gl.uniform1i(cl.q, 2);
			gl.uniform1i(cl.e, 3);
			gl.uniform2f(cl.res, rt.scene.w, rt.scene.h);
			gl.uniform1f(cl.time, time);
			gl.uniform1f(cl.bloom, s.bloom ?? 1);
			pass(null, rt.scene.w, rt.scene.h);
		},
	};
}
