/**
 * The standard world's page engine: the enclave, the product shot, the
 * verification sequence, the network sphere, the product demos, code tabs,
 * spotlight surfaces, and the live reads (prices, network, measurement,
 * region) that keep every figure current.
 */
import { ribbon, type RibbonPreset } from "./standard-gl.ts";
import { enclave, type EnclaveLayout } from "./standard-enclave.ts";
import { proof } from "./standard-proof.ts";
import { globe } from "./standard-globe.ts";
import { fetchTextModels, hydratePriceElements } from "../lib/pricing.ts";
import { fetchNetwork, fetchAttestation } from "../lib/live.ts";
import type { FabNode } from "../../lib/network.ts";

const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const fmt = new Intl.NumberFormat(document.documentElement.lang === "fr" ? "fr-FR" : "en-US");

// ---- nav: glass once the page moves ------------------------------------------
const nav = document.getElementById("nav");
const onScroll = (): void => {
	nav?.classList.toggle("scrolled", window.scrollY > 8);
};
onScroll();
window.addEventListener("scroll", onScroll, { passive: true });
document
	.querySelectorAll<HTMLAnchorElement>(".nav-sheet a")
	.forEach((a) => a.addEventListener("click", () => a.closest("details")?.removeAttribute("open")));
// the products menu: opens on hover with a little intent, on click and on Enter,
// closes on Escape, on a click elsewhere, or when focus leaves it
document.querySelectorAll<HTMLElement>("[data-dd]").forEach((dd) => {
	const btn = dd.querySelector<HTMLButtonElement>(".nav-dd-btn");
	const panel = dd.querySelector<HTMLElement>(".nav-panel");
	if (!btn || !panel) return;
	let timer = 0;
	const set = (open: boolean): void => {
		clearTimeout(timer);
		dd.toggleAttribute("data-open", open);
		btn.setAttribute("aria-expanded", String(open));
	};
	const later = (open: boolean, ms: number): void => {
		clearTimeout(timer);
		timer = window.setTimeout(() => set(open), ms);
	};
	btn.addEventListener("click", () => set(!dd.hasAttribute("data-open")));
	if (matchMedia("(hover: hover) and (pointer: fine)").matches) {
		dd.addEventListener("pointerenter", () => later(true, 90));
		dd.addEventListener("pointerleave", () => later(false, 180));
	}
	dd.addEventListener("keydown", (e) => {
		if (e.key !== "Escape" || !dd.hasAttribute("data-open")) return;
		set(false);
		btn.focus();
	});
	dd.addEventListener("focusout", (e) => {
		if (!dd.contains(e.relatedTarget as Node | null)) set(false);
	});
	document.addEventListener("pointerdown", (e) => {
		if (!dd.contains(e.target as Node)) set(false);
	});
});
// the section in view lights its link; one pill glides between them
const ind = document.querySelector<HTMLElement>(".nav-ind");
const secLinks = [...document.querySelectorAll<HTMLAnchorElement>(".nav-links a[data-sec]")];
const inView = new Map<string, boolean>();
const markCurrent = (): void => {
	const current = secLinks.find((a) => inView.get(a.dataset.sec ?? ""));
	secLinks.forEach((a) => a.setAttribute("aria-current", String(a === current)));
	if (!ind) return;
	ind.classList.toggle("on", !!current);
	if (current) {
		const li = current.parentElement as HTMLElement;
		ind.style.setProperty("--ix", `${li.offsetLeft}px`);
		ind.style.setProperty("--iw", `${li.offsetWidth}px`);
	}
};
const secIo = new IntersectionObserver(
	(entries) => {
		for (const e of entries) inView.set(e.target.id, e.isIntersecting);
		markCurrent();
	},
	{ rootMargin: "-45% 0px -50% 0px" },
);
secLinks.forEach((a) => {
	const sec = document.getElementById(a.dataset.sec ?? "");
	if (sec) secIo.observe(sec);
});

// ---- reveals -----------------------------------------------------------------
const io = new IntersectionObserver(
	(entries) => {
		for (const e of entries) {
			if (!e.isIntersecting) continue;
			e.target.classList.add("in");
			io.unobserve(e.target);
		}
	},
	{ threshold: 0.15, rootMargin: "0px 0px -6% 0px" },
);
document.querySelectorAll(".rv").forEach((el) => io.observe(el));
// content above a restored scroll position never intersects; reveal it directly
setTimeout(() => {
	document.querySelectorAll(".rv:not(.in)").forEach((el) => {
		if (el.getBoundingClientRect().bottom < 0) el.classList.add("in");
	});
}, 300);

// ---- the light ----------------------------------------------------------------
// where the slab stands: right of the text column on wide screens, tucked into
// the top right corner on narrow ones
const enclaveLayout = (w: number, h: number): EnclaveLayout => {
	if (w < 900) {
		const height = w < 640 ? 178 : 250;
		return {
			x: w - 24 - height * 0.23,
			y: 70 + height / 2,
			height,
			beamX: w * 0.6,
			beamGain: 0.45,
			yaw: 0.5,
			pitch: 0.1,
		};
	}
	const height = Math.min(h * 0.6, 540);
	const right = (w - Math.min(w, 1200)) / 2 + 24;
	const text = right + 640;
	return { x: w - right - height * 0.24, y: h * 0.42, height, beamX: text + 40, beamGain: 1, yaw: 0.46, pitch: 0.1 };
};
const finalPreset = (w: number, h: number): RibbonPreset => {
	const a = w / h;
	return a < 0.9
		? { angle: 0.12, center: [0, -0.36], scale: 0.5, len: 0.6, gain: 0.85, fadeL: -9, t0: 3, tw: 3, amp: 0.8 }
		: { angle: 0.06, center: [0.05, -0.33], scale: 0.7, len: 1.1, gain: 1, fadeL: -9, t0: 3, tw: 2.2, amp: 0.8 };
};
const encCanvas = document.getElementById("enclave") as HTMLCanvasElement | null;
const hero = document.querySelector<HTMLElement>(".hero");
// phones skip the slab: the headline needs the full width, and the battery matters more
if (encCanvas && hero && matchMedia("(min-width: 641px)").matches) {
	enclave(encCanvas, {
		still: reduce,
		target: hero,
		layout: enclaveLayout,
		scroll: () => window.scrollY / Math.max(1, hero.offsetHeight * 0.85),
	});
}
const finalGl = document.getElementById("finalGl") as HTMLCanvasElement | null;
const final = document.querySelector<HTMLElement>(".final");
if (finalGl && final) ribbon(finalGl, { still: reduce, target: final, preset: finalPreset });

// ---- the verification sequence ---------------------------------------------------
const pvRoot = document.getElementById("pv");
const pv = pvRoot ? proof(pvRoot, reduce) : null;

// ---- the product shot ---------------------------------------------------------------
const shot = document.getElementById("shot");
const app = shot?.querySelector<HTMLElement>(".app");
if (shot && app) {
	const flatten = (): void => {
		const r = shot.getBoundingClientRect();
		const vh = window.innerHeight;
		// fully tilted while the shot's top sits at the bottom of the screen, flat by the time it reaches a third
		const k = Math.min(1, Math.max(0, (vh - r.top) / (vh * 0.67)));
		const e = 1 - Math.pow(1 - k, 3);
		app.style.setProperty("--tilt", `${(20 * (1 - e)).toFixed(2)}deg`);
		app.style.setProperty("--sc", (0.94 + 0.06 * e).toFixed(4));
		shot.style.setProperty("--flat", e.toFixed(3));
	};
	if (reduce) {
		app.style.setProperty("--tilt", "0deg");
		app.style.setProperty("--sc", "1");
	} else {
		let raf = 0;
		const kick = (): void => {
			if (!raf)
				raf = requestAnimationFrame(() => {
					raf = 0;
					flatten();
				});
		};
		flatten();
		window.addEventListener("scroll", kick, { passive: true });
		window.addEventListener("resize", kick);
	}
	// stream the answer: text appears in token-sized steps behind a caret
	const body = shot.querySelector<HTMLElement>("[data-stream]");
	if (body && !reduce) {
		const nodes: { node: Text; full: string }[] = [];
		const walker = document.createTreeWalker(body, NodeFilter.SHOW_TEXT);
		while (walker.nextNode()) {
			const node = walker.currentNode as Text;
			if (node.data.trim()) nodes.push({ node, full: node.data.replace(/\s+/g, " ") });
		}
		const blockOf = (n: Text): HTMLElement | null => n.parentElement?.closest<HTMLElement>("p, li") ?? null;
		nodes.forEach((n) => {
			n.node.data = "";
			blockOf(n.node)?.setAttribute("data-wait", "");
		});
		const caret = document.createElement("span");
		caret.className = "caret";
		const o = new IntersectionObserver(
			([e]) => {
				if (!e.isIntersecting) return;
				o.disconnect();
				let i = 0;
				let c = 0;
				const step = (): void => {
					const n = nodes[i];
					if (!n) {
						setTimeout(() => caret.remove(), 900);
						return;
					}
					blockOf(n.node)?.removeAttribute("data-wait");
					c = Math.min(n.full.length, c + 2 + Math.floor(Math.random() * 4));
					n.node.data = n.full.slice(0, c);
					n.node.after(caret);
					if (c >= n.full.length) {
						i++;
						c = 0;
					}
					setTimeout(step, 26 + Math.random() * 30);
				};
				setTimeout(step, 700);
			},
			{ threshold: 0.35 },
		);
		o.observe(body);
	}
}

// ---- spotlight surfaces: one pointer listener feeds every card in view ------------
const spots = new Set<HTMLElement>();
if (matchMedia("(hover: hover) and (pointer: fine)").matches) {
	const spotIo = new IntersectionObserver((entries) => {
		for (const e of entries) {
			const el = e.target as HTMLElement;
			if (e.isIntersecting) spots.add(el);
			else spots.delete(el);
		}
	});
	document.querySelectorAll<HTMLElement>(".spot").forEach((el) => spotIo.observe(el));
	let px = -1e4;
	let py = -1e4;
	let raf = 0;
	const paint = (): void => {
		raf = 0;
		for (const el of spots) {
			const r = el.getBoundingClientRect();
			el.style.setProperty("--mx", `${(px - r.left).toFixed(1)}px`);
			el.style.setProperty("--my", `${(py - r.top).toFixed(1)}px`);
		}
	};
	const queue = (): void => {
		if (!raf) raf = requestAnimationFrame(paint);
	};
	window.addEventListener(
		"pointermove",
		(e) => {
			px = e.clientX;
			py = e.clientY;
			queue();
		},
		{ passive: true },
	);
	window.addEventListener("scroll", queue, { passive: true });
	document.documentElement.addEventListener("pointerleave", () => {
		px = py = -1e4;
		queue();
	});
}

// ---- tabs (code samples, migration diff) ------------------------------------------
const retype = (pane: Element | null): void => {
	const el = pane?.querySelector<HTMLElement>(".typed");
	if (!el || reduce) return;
	const full = el.dataset.type ?? "";
	el.textContent = "";
	el.classList.add("typing");
	let i = 0;
	const step = (): void => {
		el.textContent = full.slice(0, ++i);
		if (i < full.length) setTimeout(step, 24 + Math.random() * 36);
		else setTimeout(() => el.classList.remove("typing"), 1200);
	};
	setTimeout(step, 380);
};
document.querySelectorAll<HTMLElement>("[data-tabs]").forEach((box) => {
	const tabs = [...box.querySelectorAll<HTMLButtonElement>("[role=tab]")];
	const panes = [...box.querySelectorAll<HTMLElement>("[role=tabpanel]")];
	const select = (i: number, focus = false): void => {
		tabs.forEach((t, j) => {
			t.setAttribute("aria-selected", String(i === j));
			t.tabIndex = i === j ? 0 : -1;
		});
		panes.forEach((p, j) => p.toggleAttribute("data-active", i === j));
		if (focus) tabs[i].focus();
		retype(panes[i]);
	};
	tabs.forEach((t, i) => {
		t.tabIndex = i === 0 ? 0 : -1;
		t.addEventListener("click", () => select(i));
		t.addEventListener("keydown", (e) => {
			if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
			e.preventDefault();
			select((i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length, true);
		});
	});
	const copy = box.querySelector<HTMLButtonElement>("[data-copy]");
	copy?.addEventListener("click", async () => {
		const code = box.querySelector("[role=tabpanel][data-active] pre")?.textContent ?? "";
		const label = copy.querySelector("span")!;
		const idle = label.textContent;
		try {
			await navigator.clipboard.writeText(code);
			copy.classList.add("done");
			label.textContent = copy.dataset.copied ?? idle;
			setTimeout(() => {
				copy.classList.remove("done");
				label.textContent = idle;
			}, 1600);
		} catch {
			/* clipboard refused; nothing to do */
		}
	});
});
// the diff types its new address once it is first seen
document.querySelectorAll(".diff").forEach((diff) => {
	if (reduce) return;
	diff.querySelectorAll<HTMLElement>(".typed").forEach((el) => (el.textContent = ""));
	const o = new IntersectionObserver(([e]) => {
		if (!e.isIntersecting) return;
		o.disconnect();
		diff
			.querySelectorAll<HTMLElement>(".code-pane:not([data-active]) .typed")
			.forEach((el) => (el.textContent = el.dataset.type ?? ""));
		retype(diff.querySelector(".code-pane[data-active]"));
	});
	o.observe(diff);
});

// ---- product demos, alive only while on screen -----------------------------------
const whileVisible = (el: Element | null, run: () => () => void): void => {
	if (!el || reduce) return;
	let stop: (() => void) | null = null;
	new IntersectionObserver(([e]) => {
		if (e.isIntersecting && !stop) stop = run();
		else if (!e.isIntersecting && stop) {
			stop();
			stop = null;
		}
	}).observe(el);
};

whileVisible(document.querySelector(".tile-chat"), () => {
	const a = document.querySelector<HTMLElement>(".uc-a");
	if (!a) return () => {};
	const full = a.dataset.typeloop ?? a.textContent ?? "";
	let timer = 0;
	let i = 0;
	const type = (): void => {
		a.classList.add("typing");
		a.textContent = full.slice(0, (i += 2));
		if (i < full.length) timer = window.setTimeout(type, 38);
		else {
			a.textContent = full;
			timer = window.setTimeout(() => {
				a.classList.remove("typing");
				timer = window.setTimeout(() => {
					i = 0;
					a.textContent = "";
					type();
				}, 3600);
			}, 600);
		}
	};
	a.textContent = "";
	timer = window.setTimeout(type, 500);
	return () => {
		clearTimeout(timer);
		a.textContent = full;
		a.classList.remove("typing");
	};
});

whileVisible(document.querySelector(".tile-agents"), () => {
	const rows = [...document.querySelectorAll<HTMLElement>(".ua-list li")];
	let k = 0;
	const tick = (): void => {
		rows.forEach((r, i) => r.classList.toggle("done", i < k));
		k = (k + 1) % (rows.length + 2);
	};
	tick();
	const id = window.setInterval(tick, 1300);
	return () => clearInterval(id);
});

whileVisible(document.querySelector(".tile-code"), () => {
	const lines = [...document.querySelectorAll<HTMLElement>(".tile-code .ut-ln")];
	let k = 0;
	const tick = (): void => {
		lines.forEach((l, i) => l.classList.toggle("shown", i < k));
		k = k > lines.length + 2 ? 0 : k + 1;
	};
	tick();
	const id = window.setInterval(tick, 900);
	return () => {
		clearInterval(id);
		lines.forEach((l) => l.classList.add("shown"));
	};
});
if (reduce) document.querySelectorAll(".tile-code .ut-ln").forEach((l) => l.classList.add("shown"));

whileVisible(document.querySelector(".tile-search"), () => {
	const q = document.querySelector<HTMLElement>(".us-q span");
	if (!q) return () => {};
	const full = q.textContent ?? "";
	let i = 0;
	let timer = 0;
	const type = (): void => {
		q.textContent = full.slice(0, ++i);
		if (i < full.length) timer = window.setTimeout(type, 45);
		else
			timer = window.setTimeout(() => {
				i = 0;
				type();
			}, 4200);
	};
	q.textContent = "";
	timer = window.setTimeout(type, 400);
	return () => {
		clearTimeout(timer);
		q.textContent = full;
	};
});

// the credits card tilts toward the pointer
const card = document.getElementById("ccard");
if (card && !reduce) {
	card.addEventListener("pointermove", (e) => {
		const r = card.getBoundingClientRect();
		const x = (e.clientX - r.left) / r.width - 0.5;
		const y = (e.clientY - r.top) / r.height - 0.5;
		card.style.setProperty("--ry", `${(x * 10).toFixed(2)}deg`);
		card.style.setProperty("--rx", `${(-y * 10).toFixed(2)}deg`);
	});
	card.addEventListener("pointerleave", () => {
		card.style.setProperty("--ry", "0deg");
		card.style.setProperty("--rx", "0deg");
	});
}

// ---- numbers settle on springs when first seen ----------------------------------------
const springTo = (el: Element, to: number, from = 0): void => {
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
		// stiff and nearly critically damped: a whisper of overshoot, then rest
		const a = 120 * (to - x) - 19 * v;
		v += a * dt;
		x += v * dt;
		el.textContent = fmt.format(Math.max(0, Math.round(x)));
		if (Math.abs(to - x) > 0.4 || Math.abs(v) > 0.4) requestAnimationFrame(step);
		else el.textContent = fmt.format(to);
	};
	requestAnimationFrame(step);
};
const countTo = springTo;
const countWhenSeen = (el: Element | null, to: number | (() => number)): void => {
	if (!el) return;
	const o = new IntersectionObserver(([e]) => {
		if (!e.isIntersecting) return;
		o.disconnect();
		countTo(el, typeof to === "function" ? to() : to);
	});
	o.observe(el);
};
document
	.querySelectorAll<HTMLElement>("[data-spring]")
	.forEach((el) => countWhenSeen(el, () => Number(el.dataset.spring) || 0));

// ---- the network ---------------------------------------------------------------------
const globeCanvas = document.getElementById("globe") as HTMLCanvasElement | null;
const globeTip = document.getElementById("globeTip");
const gl =
	globeCanvas && globeTip
		? globe(
				globeCanvas,
				globeTip,
				{
					linked: globeCanvas.dataset.lLinked ?? "linked",
					waiting: globeCanvas.dataset.lWaiting ?? "waiting",
					score: globeCanvas.dataset.lScore ?? "score",
				},
				reduce,
			)
		: null;
try {
	const baked = JSON.parse(document.getElementById("globeData")?.textContent ?? "[]") as FabNode[];
	if (baked.length) gl?.setNodes(baked);
} catch {
	/* the live read below fills the sphere */
}
const readouts = {
	total: document.querySelector("[data-net-total]"),
	linked: document.querySelector("[data-net-linked]"),
	waiting: document.querySelector("[data-net-waiting]"),
};
const bakedNum = (el: Element | null): number => Number((el?.textContent ?? "").replace(/\D/g, "")) || 0;
const showNetwork = (total: number, linked: number): void => {
	countWhenSeen(readouts.total, total);
	countWhenSeen(readouts.linked, linked);
	countWhenSeen(readouts.waiting, total - linked);
};
if (bakedNum(readouts.total)) showNetwork(bakedNum(readouts.total), bakedNum(readouts.linked));

const wantsNetwork = document.querySelector("#globe, [data-live-linked], [data-net-total]");
(wantsNetwork ? fetchNetwork() : Promise.resolve(null)).then((snap) => {
	if (!snap) return;
	gl?.setNodes(snap.nodes);
	// the hero figure is in the first view: it updates in place, without a count
	document.querySelectorAll("[data-live-linked]").forEach((el) => (el.textContent = fmt.format(snap.linked)));
	if (snap.total !== bakedNum(readouts.total) || snap.linked !== bakedNum(readouts.linked)) {
		showNetwork(snap.total, snap.linked);
	}
});

fetchAttestation().then((att) => {
	if (!att) return;
	pv?.setMeasurement(att.measurement);
	document
		.querySelectorAll("[data-live-measure-short]")
		.forEach((el) => (el.textContent = `${att.measurement.slice(0, 8)}…${att.measurement.slice(-6)}`));
	document.querySelectorAll("[data-live-measure]").forEach((el) => (el.textContent = att.measurement));
});

// ---- prices ------------------------------------------------------------------------------
fetchTextModels()
	.then((byId) => {
		hydratePriceElements(byId);
		// the comparison: bars follow live prices, and the headline saving is re-derived from them
		let best: { name: string; out: number } | null = null;
		for (const row of document.querySelectorAll<HTMLElement>(".cp-row[data-row-mid]")) {
			const m = byId.get(row.dataset.rowMid ?? "");
			if (!m) continue;
			const out = m.pricing.price_per_million_output_tokens;
			row.style.setProperty("--v", String(out));
			if (!best || out < best.out) best = { name: m.name, out };
		}
		const max = Number(document.getElementById("cpChart")?.style.getPropertyValue("--max")) || 0;
		if (best && max > 0) {
			const pct = String(Math.round((1 - best.out / max) * 100));
			document.querySelectorAll("[data-max-saving]").forEach((el) => (el.textContent = pct));
			document.querySelectorAll("[data-saving-model]").forEach((el) => (el.textContent = best.name));
			const big = document.querySelector<HTMLElement>(".cp-big .num");
			if (big && big.dataset.spring !== pct) {
				big.dataset.spring = pct;
				big.textContent = pct;
			}
		}
	})
	.catch(() => {});

// ---- region: currency symbol and tax note on the plans -------------------------------
const SYMBOLS: Record<string, string> = { EUR: "€", USD: "$" };
(document.querySelector("#pricing .cur") ? fetch("https://inference.api.libertai.io/payments/region") : Promise.reject())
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
