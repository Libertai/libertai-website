/**
 * Homepage engine: the lithography corridor walk, the retention counter, the attestation
 * airlock, the wafer prober, the fab floor, the typed migration diff, and the
 * live reads (prices, network, measurement) that keep every figure current.
 */
import { corridor } from "./home/corridor.ts";
import { airlock } from "./home/airlock.ts";
import { wafer } from "./home/wafer.ts";
import { floor } from "./home/floor.ts";
import { fetchTextModels, hydratePriceElements } from "./lib/pricing.ts";
import { fetchNetwork, fetchAttestation } from "./lib/live.ts";
import type { FabNode } from "../lib/network.ts";

const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const FR = document.documentElement.lang === "fr";
const fmt = new Intl.NumberFormat(FR ? "fr-FR" : "en-US");

// ---- reveals: one observer, each section brings its own entrance ----------
const io = new IntersectionObserver(
	(entries) => {
		for (const e of entries) {
			if (!e.isIntersecting) continue;
			e.target.classList.add("in");
			io.unobserve(e.target);
		}
	},
	{ threshold: 0.18, rootMargin: "0px 0px -6% 0px" },
);
document.querySelectorAll(".rv, .cp-rows, .fn-h, .tool").forEach((el) => io.observe(el));
// tools keep their screens running only while visible
const toolIo = new IntersectionObserver((entries) => {
	for (const e of entries) e.target.classList.toggle("in", e.isIntersecting);
});
document.querySelectorAll(".tool").forEach((el) => toolIo.observe(el));

// ---- instrument ballistics: numbers settle with mass, never snap ----------
const settle = (el: Element, to: number, from = 0): void => {
	if (reduce) {
		el.textContent = fmt.format(to);
		return;
	}
	let x = from;
	let v = 0;
	let last = performance.now();
	const step = (now: number): void => {
		const dt = Math.min(0.033, (now - last) / 1000);
		last = now;
		// under-damped spring: a light overshoot, then rest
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
		if (!e.isIntersecting) return;
		o.disconnect();
		settle(el, to);
	});
	o.observe(el);
};

// ---- the corridor: walk to the airlock, pass into the white bay ----------
const hero = document.querySelector<HTMLElement>(".hero");
const pin = document.getElementById("heroPin");
const heroCanvas = document.getElementById("corridor") as HTMLCanvasElement | null;
if (reduce) hero?.classList.add("still");
const walk = heroCanvas ? corridor(heroCanvas, { still: reduce, pointerTarget: hero ?? undefined }) : null;
if (walk && heroCanvas) requestAnimationFrame(() => heroCanvas.classList.add("ready"));
if (hero && pin && !reduce) {
	let ticking = false;
	const onScroll = (): void => {
		ticking = false;
		const r = pin.getBoundingClientRect();
		const span = r.height - innerHeight;
		const p = span > 0 ? Math.min(1, Math.max(0, -r.top / span)) : 0;
		hero.style.setProperty("--hp", p.toFixed(4));
		walk?.setProgress(p);
	};
	addEventListener(
		"scroll",
		() => {
			if (!ticking) {
				ticking = true;
				requestAnimationFrame(onScroll);
			}
		},
		{ passive: true },
	);
	onScroll();
}
const finalCanvas = document.getElementById("corridor2") as HTMLCanvasElement | null;
if (finalCanvas) {
	const fin = corridor(finalCanvas, { still: reduce, progress: 0.7, pointerTarget: finalCanvas.parentElement ?? undefined });
	if (fin) requestAnimationFrame(() => finalCanvas.classList.add("ready"));
}

// ---- the airlock ------------------------------------------------------------
const alRoot = document.getElementById("airlock");
const al = alRoot ? airlock(alRoot, reduce) : null;

// ---- the wafer -----------------------------------------------------------------
const waferSvg = document.getElementById("wafer") as SVGSVGElement | null;
if (waferSvg) wafer(waferSvg, reduce);

// ---- the fab floor -----------------------------------------------------------
const floorCanvas = document.getElementById("floor") as HTMLCanvasElement | null;
const floorTip = document.getElementById("flTip");
const fl =
	floorCanvas && floorTip
		? floor(
				floorCanvas,
				floorTip,
				FR
					? { linked: "relié", waiting: "en attente", score: "score" }
					: { linked: "linked", waiting: "waiting", score: "score" },
				reduce,
			)
		: null;
try {
	const baked = JSON.parse(document.getElementById("floorData")?.textContent ?? "[]") as FabNode[];
	if (baked.length) fl?.setNodes(baked);
} catch {
	/* the live read below fills the floor */
}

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
	fl?.setNodes(snap.nodes);
	document.querySelectorAll("[data-live-linked]").forEach((el) => (el.textContent = fmt.format(snap.linked)));
	if (snap.total !== bakedNum(readouts.total) || snap.linked !== bakedNum(readouts.linked)) {
		showNetwork(snap.total, snap.linked);
	}
});

fetchAttestation().then((att) => {
	if (!att) return;
	al?.setMeasurement(att.measurement);
	document
		.querySelectorAll("[data-live-measure-short]")
		.forEach((el) => (el.textContent = `${att.measurement.slice(0, 8)}…${att.measurement.slice(-6)}`));
});

// ---- prices -----------------------------------------------------------------
fetchTextModels()
	.then((byId) => {
		hydratePriceElements(byId);
		// comparison bars follow the live output prices of the LibertAI rows
		document.querySelectorAll<HTMLElement>("[data-cp-mid]").forEach((row) => {
			const m = byId.get(row.dataset.cpMid ?? "");
			if (m) row.style.setProperty("--v", String(m.pricing.price_per_million_output_tokens));
		});
	})
	.catch(() => {});

// ---- region: currency symbol and tax note on the plans ---------------------
const SYMBOLS: Record<string, string> = { EUR: "€", USD: "$" };
fetch("https://inference.api.libertai.io/payments/region")
	.then((r) => (r.ok ? r.json() : null))
	.then((region: { currency?: string; vat_rate?: number } | null) => {
		const symbol = region?.currency ? SYMBOLS[region.currency] : undefined;
		if (!region || !symbol) return;
		document.querySelectorAll<HTMLElement>("#pricing .cur").forEach((el) => (el.textContent = symbol));
		const vat = document.querySelector<HTMLElement>("#pricing .vatnote");
		if (vat) {
			vat.textContent =
				(region.currency === "EUR" && (region.vat_rate ?? 0) > 0 ? vat.dataset.vatIn : vat.dataset.vatOut) ?? "";
		}
	})
	.catch(() => {});

// ---- the migration types itself once ---------------------------------------
const typed = document.querySelector<HTMLElement>(".diff .typed");
if (typed && !reduce) {
	const full = typed.dataset.type ?? typed.textContent ?? "";
	typed.textContent = "";
	const o = new IntersectionObserver(([e]) => {
		if (!e.isIntersecting) return;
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

// ---- agents demo: tasks finish one after another, then the run repeats -----
const agentLines = [...document.querySelectorAll<HTMLElement>(".dm-agents .ln")];
if (agentLines.length && !reduce) {
	let k = 0;
	setInterval(() => {
		agentLines.forEach((ln, i) => {
			const done = i < k;
			ln.querySelector<HTMLElement>(".r")!.style.display = done ? "none" : "";
			ln.querySelector<HTMLElement>(".d")!.style.display = done ? "inline" : "";
		});
		k = (k + 1) % (agentLines.length + 2);
	}, 1300);
}
