/**
 * Die Shot page engine: the scroll-driven dive (package lid, die, sealed
 * region) rendered by the WebGL die, its narration and callouts, the live
 * reads (measurement, network, prices), the wafer of Aleph nodes and the
 * smaller section behaviours.
 */
import { createDieRenderer, DIE, DOOR_AT, pathPoint, type DieState, type MarkInfo, type Pose } from "./die-shot-gl.ts";
import { wafer } from "./die-shot-wafer.ts";
import { fetchTextModels, hydratePriceElements } from "../lib/pricing.ts";
import { fetchNetwork, fetchAttestation } from "../lib/live.ts";
import type { FabNode } from "../../lib/network.ts";

const root = document.documentElement;
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const fmt = new Intl.NumberFormat("en-US");
const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));
const smooth = (k: number): number => k * k * (3 - 2 * k);

// ---- reveals ------------------------------------------------------------------
// headings start fully clipped (they are etched in), which an observer reads as
// invisible, so a heading is watched through its parent
const revealBy = new Map<Element, Element[]>();
document.querySelectorAll(".rv, .cp").forEach((el) => {
	const watch = el.matches(".h2") && el.parentElement ? el.parentElement : el;
	revealBy.set(watch, [...(revealBy.get(watch) ?? []), el]);
});
const io = new IntersectionObserver(
	(entries) => {
		for (const e of entries) {
			if (!e.isIntersecting) continue;
			revealBy.get(e.target)?.forEach((el) => el.classList.add("in"));
			io.unobserve(e.target);
		}
	},
	{ threshold: 0.16, rootMargin: "0px 0px -6% 0px" },
);
revealBy.forEach((_, watch) => io.observe(watch));
const liveIo = new IntersectionObserver((entries) => {
	for (const e of entries) e.target.classList.toggle("live", e.isIntersecting);
});
document.querySelectorAll(".blk").forEach((el) => liveIo.observe(el));

// ---- thin film follows the pointer, as if the page were tilted under a lamp ---
const ptr = { x: 0, y: 0, tx: 0, ty: 0 };
addEventListener(
	"pointermove",
	(e) => {
		ptr.tx = (e.clientX / innerWidth) * 2 - 1;
		ptr.ty = (e.clientY / innerHeight) * 2 - 1;
		if (!reduce) root.style.setProperty("--fa", (0.5 + ptr.tx * 0.2 + ptr.ty * 0.08).toFixed(3));
	},
	{ passive: true },
);

// ---- the dive -------------------------------------------------------------------
type Key = [number, number];
const track = (x: number, keys: Key[]): number => {
	if (x <= keys[0][0]) return keys[0][1];
	for (let i = 1; i < keys.length; i++) {
		if (x <= keys[i][0]) {
			const [x0, v0] = keys[i - 1];
			const [x1, v1] = keys[i];
			return v0 + (v1 - v0) * smooth((x - x0) / Math.max(1e-6, x1 - x0));
		}
	}
	return keys[keys.length - 1][1];
};

const D = Math.PI / 180;
const DT = DIE.top;
type PoseName = "hero" | "lid" | "die" | "approach" | "enclave" | "open" | "purge" | "final";
const posesFor = (m: boolean): Record<PoseName, Pose> => ({
	// hero: the package sits low and right, so the copy reads over bare substrate
	hero: { t: [0.05, 0, -0.02], yaw: (m ? -64 : -102) * D, pitch: (m ? 34 : 38) * D, dist: m ? 3.4 : 1.7, fov: 30 * D, shift: m ? [0.06, 0.48] : [0.63, 0.03] },
	lid: { t: [0, 0.05, 0], yaw: -4 * D, pitch: 72 * D, dist: m ? 8.4 : 4.9, fov: 30 * D, shift: m ? [0, 0.17] : [0.4, 0.0] },
	die: { t: [0, DT, 0], yaw: -6 * D, pitch: 62 * D, dist: m ? 4.6 : 2.5, fov: 30 * D, shift: m ? [0, 0.04] : [0.33, 0.04] },
	approach: { t: [0.32, DT, 0.035], yaw: -12 * D, pitch: 56 * D, dist: m ? 1.7 : 1.0, fov: 30 * D, shift: m ? [0, 0.04] : [0.27, 0.1] },
	enclave: { t: [0.353, DT, 0.004], yaw: -18 * D, pitch: 52 * D, dist: m ? 0.74 : 0.46, fov: 30 * D, shift: m ? [0, 0.05] : [0.24, 0.14] },
	open: { t: [0.6, 0.012, 0.0], yaw: -22 * D, pitch: 50 * D, dist: m ? 2.5 : 1.25, fov: 30 * D, shift: m ? [0, 0.05] : [0.22, 0.12] },
	purge: { t: [0.353, DT, 0.0], yaw: -6 * D, pitch: 60 * D, dist: m ? 0.82 : 0.52, fov: 30 * D, shift: m ? [0, 0.05] : [0.24, 0.14] },
	final: { t: [0.12, 0, 0.02], yaw: 34 * D, pitch: 26 * D, dist: m ? 3.3 : 1.95, fov: 30 * D, shift: m ? [0.05, -0.22] : [0.26, 0.16] },
});
const camKeys: [number, PoseName][] = [
	[0, "hero"],
	[0.92, "lid"],
	[1.7, "lid"],
	[2.65, "die"],
	[2.75, "die"],
	[3.7, "approach"],
	[3.75, "approach"],
	[4.5, "enclave"],
	[4.95, "enclave"],
	[5.6, "open"],
	[5.8, "open"],
	[6.5, "purge"],
];
const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;
const poseAt = (x: number, P: Record<PoseName, Pose>): Pose => {
	let i = 1;
	while (i < camKeys.length && x > camKeys[i][0]) i++;
	if (i >= camKeys.length) return P[camKeys[camKeys.length - 1][1]];
	const [x0, n0] = camKeys[i - 1];
	const [x1, n1] = camKeys[i];
	const a = P[n0];
	const b = P[n1];
	const k = x <= x0 ? 0 : smooth(clamp((x - x0) / Math.max(1e-6, x1 - x0)));
	return {
		t: [lerp(a.t[0], b.t[0], k), lerp(a.t[1], b.t[1], k), lerp(a.t[2], b.t[2], k)],
		yaw: lerp(a.yaw, b.yaw, k),
		pitch: lerp(a.pitch, b.pitch, k),
		dist: Math.exp(lerp(Math.log(a.dist), Math.log(b.dist), k)),
		fov: lerp(a.fov, b.fov, k),
		shift: [lerp(a.shift[0], b.shift[0], k), lerp(a.shift[1], b.shift[1], k)],
	};
};

const STEP_AT = [1.6, 2.7, 3.75, 4.85, 5.75];
const SEAL: [number, number] = [3.8, 4.55];

// the opening: the lamp sweeps in from the dark as the headline rises
let bootAt = 0;
const boot = (time: number): number => (reduce ? 1 : smooth(clamp((time - bootAt) / 2.6)));

const stateAt = (x: number, P: Record<PoseName, Pose>, final: boolean, time: number): DieState => {
	const b = boot(time);
	const pose = final ? { ...P.final } : poseAt(x, P);
	const idle = reduce ? 0 : 1;
	const px = reduce ? 0 : ptr.x;
	const py = reduce ? 0 : ptr.y;
	pose.yaw += px * 1.4 * D;
	pose.pitch += py * 0.9 * D;
	const s: DieState = {
		pose,
		// the lamp sits behind the subject, just off the mirror angle, so the sheen always crosses the frame
		lampAz: -pose.yaw + (final ? 0.85 : track(x, [[0, 0.3], [0.9, 0.48]])) + px * 0.55 + Math.sin(time * 0.33) * 0.16 * idle - (1 - b) * 1.5,
		expo: 0.2 + 0.8 * b,
		lampEl: pose.pitch * 0.8 - py * 0.12,
		film: px * 0.09 + Math.sin(time * 0.21) * 0.035 * idle,
		aperture: pose.dist * track(x, [
			[0, 0.016],
			[0.9, 0.006],
			[2.6, 0.012],
			[4.5, 0.02],
			[5.6, 0.012],
			[6.5, 0.02],
		]),
		lidAng: track(x, [
			[1.7, 0],
			[2.4, 1.95],
		]),
		lidOff: [0, track(x, [[0.25, 0.9], [0.92, 0]]), track(x, [[0.25, -3.4], [0.92, 0]])],
		lidVis: track(x, [
			[0.15, 0],
			[0.3, 1],
			[2.35, 1],
			[2.55, 0],
		]),
		layer: track(x, [
			[2.9, 0],
			[3.7, 1],
			[4.5, 1.6],
		]),
		seal: track(x, [
			[0.45, 1],
			[0.8, 0],
			[SEAL[0], 0],
			[SEAL[1], 1],
		]),
		lock: track(x, [
			[0.4, 1],
			[0.75, 0],
			[4.5, 0],
			[4.75, 1],
		]),
		flow: track(x, [
			[2.0, 0],
			[2.65, 0.32],
			[3.6, DOOR_AT],
			[5.0, DOOR_AT],
			[5.35, 1],
		]),
		answer: track(x, [
			[5.8, 0],
			[6.45, 1],
		]),
		door: track(x, [
			[4.9, 0],
			[5.1, 1],
			[6.2, 1],
			[6.4, 0],
		]),
		link: track(x, [
			[5.2, 0],
			[5.55, 1],
			[6.0, 1],
			[6.4, 0],
		]),
		active: track(x, [
			[5.2, 0],
			[5.45, 1],
			[6.5, 1],
			[6.85, 0],
		]),
		purge: track(x, [
			[6.45, 0],
			[6.85, 1],
		]),
		hi: track(x, [
			[3.0, 0],
			[3.4, 1],
			[4.4, 1],
			[4.6, 0],
		]),
	};
	if (final) {
		Object.assign(s, { lidVis: 0, lidOff: [0, 0, 0], layer: 0, seal: 1, lock: 1, flow: 0, answer: 0, door: 0, link: 0, active: 0, purge: 0, hi: 0 });
		s.aperture = pose.dist * 0.026;
	}
	return s;
};

const canvas = document.getElementById("dsGL") as HTMLCanvasElement | null;
const hero = document.querySelector<HTMLElement>(".hero");
const trackEl = document.getElementById("diveTrack");
const finalEl = document.getElementById("final");
const veil = document.querySelector<HTMLElement>(".gl-veil");
const markEl = document.getElementById("markData");
let mark: MarkInfo = { model: "", measurement: "", vcpu: "", gpu: "", eth: "" };
try {
	mark = JSON.parse(markEl?.textContent ?? "{}") as MarkInfo;
} catch {
	/* the marking falls back to blank lines */
}

const steps = [...document.querySelectorAll<HTMLElement>(".step")];
const rails = [...document.querySelectorAll<HTMLElement>(".rl")];
const railBar = document.querySelector<HTMLElement>(".rail-bar");
const intro = document.querySelector<HTMLElement>(".dive-intro");
const readout = document.getElementById("readout");
const countEl = document.querySelector<HTMLElement>("[data-hash-count]");
const wordEl = document.querySelector<HTMLElement>(".ro-word");
const hashRows = [...document.querySelectorAll<HTMLElement>("[data-hash-a], [data-hash-b]")];
const callouts = new Map<string, HTMLElement>();
document.querySelectorAll<HTMLElement>("[data-co]").forEach((el) => callouts.set(el.dataset.co ?? "", el));

// the measurement, one span per hex digit so the comparison can walk it
let hashSpans: HTMLElement[][] = [];
const paintHash = (h: string): void => {
	hashSpans = hashRows.map((row) => {
		row.dataset.hash = h;
		row.textContent = "";
		return h.split("").map((ch) => {
			const s = document.createElement("span");
			s.textContent = ch;
			row.append(s);
			return s;
		});
	});
};

let lastCount = -1;
const showCompare = (count: number): void => {
	if (count === lastCount) return;
	lastCount = count;
	for (const row of hashSpans) row.forEach((s, i) => (s.className = i < count ? "m" : "x"));
	if (countEl) countEl.textContent = String(count);
	const done = count >= 96;
	readout?.setAttribute("data-state", done ? "match" : "pending");
	if (wordEl) wordEl.textContent = (done ? wordEl.dataset.match : wordEl.dataset.pending) ?? "";
};

const r = canvas ? createDieRenderer(canvas, mark) : null;
const glOk = !!r?.ok;
if (glOk) {
	root.classList.add("ds-gl");
	if (!reduce) root.classList.add("ds-live");
}
document.fonts?.ready.then(() => r?.setMarking(mark));
if (glOk && !reduce && hashRows.length) paintHash(hashRows[0].dataset.hash ?? "");

let mobile = innerWidth / innerHeight < 0.9;
let P = posesFor(mobile);
let X = 0;
let Xt = 0;
let finalMode = false;
let active = true;
let raf = 0;
let lastT = performance.now();
const forcedQ = new URLSearchParams(location.search).get("glq");
if (forcedQ && r) r.setQuality(Number(forcedQ) || 1);
const frames: number[] = [];

const readScroll = (): void => {
	const vh = innerHeight;
	const hr = hero?.getBoundingClientRect();
	const tr = trackEl?.getBoundingClientRect();
	const fr = finalEl?.getBoundingClientRect();
	const S = hr ? clamp(-hr.top / Math.max(1, hr.height)) : 0;
	const span = tr ? Math.max(1, tr.height - vh) : 1;
	const Pr = tr ? clamp(-tr.top / span) : 0;
	Xt = S < 1 ? S : 1 + Pr * 6;
	const inFinal = !!fr && fr.top < vh && fr.bottom > 0;
	const inDive = !tr || tr.bottom > -vh * 0.25;
	finalMode = inFinal && !inDive;
	active = inDive || inFinal;
	if (reduce) {
		// final states only: the hero shot, then the sealed region, then the bookend
		Xt = S < 0.6 ? 0 : 4.9;
		X = Xt;
	}
};

const place = (key: string, on: boolean, world: [number, number, number] | null): void => {
	const el = callouts.get(key);
	if (!el || !r) return;
	const p = on && world ? r.project(world) : null;
	el.classList.toggle("on", !!p);
	// labels hang right of their anchor unless that would run off the screen
	if (p) el.classList.toggle("flip", p[0] + 64 + (el.querySelector<HTMLElement>(".co-t")?.offsetWidth ?? 160) > innerWidth - 8);
	if (p) el.style.transform = `translate3d(${p[0].toFixed(1)}px, ${p[1].toFixed(1)}px, 0)`;
};
const dieWorld = (d: [number, number]): [number, number, number] => [d[0], DT, -d[1]];

const overlay = (x: number, s: DieState): void => {
	if (reduce) return;
	let idx = -1;
	STEP_AT.forEach((a, i) => {
		if (x >= a - 0.05) idx = i;
	});
	intro?.classList.toggle("off", x >= STEP_AT[0] - 0.08 || x < 0.55);
	steps.forEach((el, i) => {
		el.classList.toggle("on", i === idx);
		el.classList.toggle("past", i < idx);
	});
	rails.forEach((el, i) => {
		el.classList.toggle("on", i === idx);
		el.classList.toggle("done", i < idx);
	});
	railBar?.style.setProperty("--rp", clamp((x - STEP_AT[0]) / (7 - STEP_AT[0])).toFixed(3));
	readout?.classList.toggle("on", x >= STEP_AT[1] + 0.05);
	showCompare(Math.round(clamp((x - SEAL[0]) / (SEAL[1] - SEAL[0])) * 96));
	const live = !finalMode;
	place("outer", live && x > 1.0 && x < 1.75, [-0.9, 0.07, 0.7]);
	place("prompt", live && s.flow > 0.01 && s.flow < 0.995 && x < 5.5, dieWorld(pathPoint(s.flow)));
	place("answer", live && s.answer > 0.02 && s.answer < 0.985, dieWorld(pathPoint(1 - s.answer)));
	place("enclave", live && x > 2.95, [0.288, DT, -0.07]);
	place("inner", live && x > 4.0 && x < 5.9, [0.34, DT, 0.0765]);
	place("gpu", live && x > 5.15 && x < 6.3, [1.0, 0.0, -0.02]);
	place("purged", live && x > 6.6, [0.353, DT, 0.0]);
	// the hero names the glowing region: this is where confidential inference runs
	const hp = live && x < 0.3 && r ? r.project([0.288, DT, -0.07]) : null;
	place("hero", !!hp && hp[0] > innerWidth * 0.5 && hp[0] < innerWidth - 20 && hp[1] > 90 && hp[1] < innerHeight * 0.75, [0.288, DT, -0.07]);
};

const frame = (now: number): void => {
	raf = 0;
	const dt = Math.min(0.1, (now - lastT) / 1000);
	lastT = now;
	if (!r || !active) return;
	// the camera follows the scroll almost 1:1, so nothing keeps turning once scrolling stops
	X += (Xt - X) * (1 - Math.exp(-dt * 18));
	if (Math.abs(Xt - X) < 1e-3) X = Xt;
	ptr.x += (ptr.tx - ptr.x) * (1 - Math.exp(-dt * 9));
	ptr.y += (ptr.ty - ptr.y) * (1 - Math.exp(-dt * 9));
	if (!bootAt) bootAt = now / 1000;
	const s = stateAt(X, P, finalMode, now / 1000);
	r.render(s, now / 1000);
	overlay(X, s);
	if (veil) {
		veil.style.setProperty("--veil", finalMode ? "0.9" : X < 1 ? (0.5 + 0.5 * X).toFixed(3) : "1");
		// phones: the hero copy sits on the die, the dive keeps its text in cards
		veil.style.setProperty("--veil-m", finalMode ? "1" : X < 1 ? (1 - X * 0.85).toFixed(3) : "0.15");
	}
	canvas?.classList.add("on");
	// adaptive resolution: hold ~45fps or better on the hardware at hand
	if (!forcedQ) {
		frames.push(dt);
		if (frames.length >= 24) {
			const avg = frames.reduce((a, b) => a + b, 0) / frames.length;
			frames.length = 0;
			const q = r.quality();
			if (avg > 0.028 && q > 0.5) r.setQuality(Math.max(0.5, q * 0.82));
			else if (avg < 0.0175 && q < 1) r.setQuality(Math.min(1, q * 1.08));
		}
	}
	if (!reduce) raf = requestAnimationFrame(frame);
};
const kick = (): void => {
	if (!raf && active) {
		lastT = performance.now();
		raf = requestAnimationFrame(frame);
	}
};
if (glOk) {
	readScroll();
	X = Xt;
	kick();
	addEventListener(
		"scroll",
		() => {
			readScroll();
			kick();
		},
		{ passive: true },
	);
	addEventListener("resize", () => {
		mobile = innerWidth / innerHeight < 0.9;
		P = posesFor(mobile);
		r?.resize();
		readScroll();
		kick();
	});
	if (!reduce) addEventListener("pointermove", kick, { passive: true });
}

// ---- the flagship lid tilts under the pointer ------------------------------------------
const plate = document.querySelector<HTMLElement>(".plate");
if (plate && !reduce && matchMedia("(hover: hover)").matches) {
	plate.addEventListener("pointermove", (e) => {
		const r = plate.getBoundingClientRect();
		const x = (e.clientX - r.left) / r.width;
		const y = (e.clientY - r.top) / r.height;
		plate.style.setProperty("--ry", `${((x - 0.5) * 7).toFixed(2)}deg`);
		plate.style.setProperty("--rx", `${((0.5 - y) * 5).toFixed(2)}deg`);
		plate.style.setProperty("--mx", `${(x * 100).toFixed(1)}%`);
		plate.style.setProperty("--my", `${(y * 100).toFixed(1)}%`);
	});
	plate.addEventListener("pointerleave", () => {
		for (const k of ["--rx", "--ry", "--mx", "--my"]) plate.style.removeProperty(k);
	});
}

// ---- the wafer ---------------------------------------------------------------------
const waferCanvas = document.getElementById("wafer") as HTMLCanvasElement | null;
const waferTip = document.getElementById("wfTip");
const wf = waferCanvas && waferTip ? wafer(waferCanvas, waferTip, { linked: "linked", waiting: "waiting", score: "score" }, reduce) : null;
try {
	const baked = JSON.parse(document.getElementById("waferData")?.textContent ?? "[]") as FabNode[];
	if (baked.length) wf?.setNodes(baked);
} catch {
	/* the live read below fills the wafer */
}

// ---- instrument ballistics: numbers settle with mass ------------------------------
const settle = (el: Element, to: number): void => {
	if (reduce) {
		el.textContent = fmt.format(to);
		return;
	}
	let x = 0;
	let v = 0;
	let last = performance.now();
	const step = (now: number): void => {
		const dt = Math.min(0.033, (now - last) / 1000);
		last = now;
		const a = 90 * (to - x) - 11 * v;
		v += a * dt;
		x += v * dt;
		el.textContent = fmt.format(Math.max(0, Math.round(x)));
		if (Math.abs(to - x) > 0.5 || Math.abs(v) > 0.5) requestAnimationFrame(step);
		else el.textContent = fmt.format(to);
	};
	requestAnimationFrame(step);
};
const settleWhenSeen = (el: Element, to: number): void => {
	const o = new IntersectionObserver(([e]) => {
		if (!e?.isIntersecting) return;
		o.disconnect();
		settle(el, to);
	});
	o.observe(el);
};
const readouts = {
	total: document.querySelector("[data-net-total]"),
	linked: document.querySelector("[data-net-linked]"),
	waiting: document.querySelector("[data-net-waiting]"),
};
const bakedNum = (el: Element | null): number => Number((el?.textContent ?? "").replace(/\D/g, "")) || 0;
const showNetwork = (total: number, linked: number): void => {
	if (readouts.total) settleWhenSeen(readouts.total, total);
	if (readouts.linked) settleWhenSeen(readouts.linked, linked);
	if (readouts.waiting) settleWhenSeen(readouts.waiting, total - linked);
};
if (bakedNum(readouts.total)) showNetwork(bakedNum(readouts.total), bakedNum(readouts.linked));

fetchNetwork().then((snap) => {
	if (!snap) return;
	wf?.setNodes(snap.nodes);
	document.querySelectorAll("[data-live-linked]").forEach((el) => (el.textContent = fmt.format(snap.linked)));
	if (snap.total !== bakedNum(readouts.total) || snap.linked !== bakedNum(readouts.linked)) showNetwork(snap.total, snap.linked);
});

// ---- the live measurement: lot code, bit field, readout ------------------------------
const bitfield = document.querySelector<SVGSVGElement>("[data-bitfield]");
const paintBits = (h: string): void => {
	if (!bitfield) return;
	const ns = "http://www.w3.org/2000/svg";
	bitfield.replaceChildren();
	h.split("").forEach((ch, j) => {
		const v = parseInt(ch, 16);
		[8, 4, 2, 1].forEach((b, k) => {
			if (!(v & b)) return;
			const i = j * 4 + k;
			const rect = document.createElementNS(ns, "rect");
			rect.setAttribute("x", String(i % 24));
			rect.setAttribute("y", String(Math.floor(i / 24)));
			rect.setAttribute("width", "0.78");
			rect.setAttribute("height", "0.78");
			bitfield.append(rect);
		});
	});
};
fetchAttestation().then((att) => {
	if (!att || att.measurement === mark.measurement) return;
	mark = { ...mark, measurement: att.measurement, vcpu: att.vcpu, eth: att.ethHeight ? `ETH ${att.ethHeight}` : mark.eth };
	r?.setMarking(mark);
	paintBits(att.measurement);
	if (glOk && !reduce) {
		paintHash(att.measurement);
		lastCount = -1;
	} else hashRows.forEach((row) => (row.textContent = att.measurement));
	document
		.querySelectorAll("[data-live-measure-short]")
		.forEach((el) => (el.textContent = `${att.measurement.slice(0, 8)}…${att.measurement.slice(-6)}`));
	document.querySelectorAll("[data-live-measure-full]").forEach((el) => {
		el.replaceChildren(
			...[0, 32, 64].map((i) => {
				const s = document.createElement("span");
				s.textContent = att.measurement.slice(i, i + 32);
				return s;
			}),
		);
	});
});

// ---- prices --------------------------------------------------------------------------
fetchTextModels()
	.then((byId) => {
		hydratePriceElements(byId);
		// comparison bars follow the live output prices of the LibertAI rows
		let cheap: { name: string; out: number } | null = null;
		document.querySelectorAll<HTMLElement>(".cp-row[data-cp-mid]").forEach((row) => {
			const m = byId.get(row.dataset.cpMid ?? "");
			if (!m) return;
			const out = m.pricing.price_per_million_output_tokens;
			row.style.setProperty("--v", String(out));
			if (!cheap || out < cheap.out) cheap = { name: m.name, out };
		});
		// the lead's saving follows the live prices too
		const max = Number(document.getElementById("cpRows")?.style.getPropertyValue("--max"));
		const c = cheap as { name: string; out: number } | null;
		if (c && max > 0) {
			document.querySelectorAll("[data-cp-saving]").forEach((el) => (el.textContent = String(Math.floor((1 - c.out / max) * 100))));
			document.querySelectorAll("[data-cp-cheap-name]").forEach((el) => (el.textContent = c.name));
			document.querySelectorAll("[data-cp-cheap-price]").forEach((el) => (el.innerHTML = `<i>$</i>${c.out.toFixed(2)}`));
		}
	})
	.catch(() => {});

// ---- region: currency symbol and tax note on the plans --------------------------------
const SYMBOLS: Record<string, string> = { EUR: "€", USD: "$" };
fetch("https://inference.api.libertai.io/payments/region")
	.then((res) => (res.ok ? res.json() : null))
	.then((region: { currency?: string; vat_rate?: number } | null) => {
		const symbol = region?.currency ? SYMBOLS[region.currency] : undefined;
		if (!region || !symbol) return;
		document.querySelectorAll<HTMLElement>("#pricing .cur").forEach((el) => (el.textContent = symbol));
		const vat = document.querySelector<HTMLElement>("#pricing .vatnote");
		if (vat) vat.textContent = (region.currency === "EUR" && (region.vat_rate ?? 0) > 0 ? vat.dataset.vatIn : vat.dataset.vatOut) ?? "";
	})
	.catch(() => {});

// ---- the migration types itself once ---------------------------------------------------
const typed = document.querySelector<HTMLElement>(".diff .typed");
if (typed && !reduce) {
	const full = typed.dataset.type ?? typed.textContent ?? "";
	typed.textContent = "";
	const o = new IntersectionObserver(([e]) => {
		if (!e?.isIntersecting) return;
		o.disconnect();
		typed.classList.add("typing");
		let i = 0;
		const step = (): void => {
			typed.textContent = full.slice(0, ++i);
			if (i < full.length) setTimeout(step, 28 + Math.random() * 40);
			else setTimeout(() => typed.classList.remove("typing"), 1400);
		};
		setTimeout(step, 500);
	});
	o.observe(typed);
}

// ---- agents demo: tasks finish one after another while visible ---------------------------
const agentLines = [...document.querySelectorAll<HTMLElement>(".dm-agents .ln")];
const agentsBlk = document.querySelector(".blk-agents");
if (agentLines.length && !reduce) {
	let k = 0;
	setInterval(() => {
		if (!agentsBlk?.classList.contains("live")) return;
		agentLines.forEach((ln, i) => ln.classList.toggle("done", i < k));
		k = (k + 1) % (agentLines.length + 2);
	}, 1300);
}
