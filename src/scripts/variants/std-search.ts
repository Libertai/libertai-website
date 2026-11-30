/**
 * The Search API page's instruments: the consensus comparator (an example query
 * fans out to three engines, rows arrive as each engine reports, then the list
 * re-sorts by agreement), the worker rotation timeline, and the query meter.
 * Every figure comes from the per-engine rates baked from LTAI_PRICING.
 */

const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const FR = document.documentElement.lang === "fr";

const money = (n: number, d?: number): string => {
	const s = d === undefined ? n.toFixed(4).replace(/0$/, "") : n.toFixed(d);
	return FR ? `${s.replace(".", ",")} $` : `$${s}`;
};

const readJson = <T>(id: string): T | null => {
	try {
		return JSON.parse(document.getElementById(id)?.textContent ?? "") as T;
	} catch {
		return null;
	}
};

/** Run `start` while `el` is on screen; `start` returns its own stop. */
const whileVisible = (el: Element, start: () => () => void, threshold = 0): void => {
	let stop: (() => void) | null = null;
	new IntersectionObserver(
		([e]) => {
			if (e.isIntersecting && !stop) stop = start();
			else if (!e.isIntersecting && stop) {
				stop();
				stop = null;
			}
		},
		{ threshold },
	).observe(el);
};

/** A figure that chases its target on a stiff spring: a whisper of overshoot, then rest. */
const spring = (render: (x: number) => void, initial: number, eps: number) => {
	let x = initial;
	let v = 0;
	let to = initial;
	let raf = 0;
	let last = 0;
	const step = (now: number): void => {
		const dt = Math.min(0.033, (now - last) / 1000);
		last = now;
		v += (150 * (to - x) - 20 * v) * dt;
		x += v * dt;
		if (Math.abs(to - x) < eps && Math.abs(v) < eps * 6) {
			x = to;
			raf = 0;
			render(x);
			return;
		}
		render(Math.max(0, x));
		raf = requestAnimationFrame(step);
	};
	return (target: number): void => {
		to = target;
		if (reduce) {
			x = to;
			render(x);
			return;
		}
		if (!raf) {
			last = performance.now();
			raf = requestAnimationFrame(step);
		}
	};
};

// ---- the consensus comparator ------------------------------------------------------
interface CxData {
	lanes: Record<string, string[]>;
	order: string[];
	engines: string[];
	rates: Record<string, number>;
	words: { waiting: string; running: string; returned: string; done: string };
}
const cx = document.getElementById("cx");
const cxData = readJson<CxData>("cxData");
if (cx && cxData) {
	const q = <T extends Element>(sel: string): T | null => cx.querySelector<T>(sel);
	const list = q<HTMLOListElement>("[data-cx-list]")!;
	const rows = new Map([...list.querySelectorAll<HTMLLIElement>(".cx-row")].map((r) => [r.dataset.id ?? "", r]));
	const queryEl = q<HTMLElement>("[data-cx-query]")!;
	const fullQuery = queryEl.textContent ?? "";
	const engs = new Map([...cx.querySelectorAll<HTMLElement>(".cx-eng")].map((e) => [e.dataset.eng ?? "", e]));
	const state = q<HTMLElement>("[data-cx-state]")!;
	const word = q<HTMLElement>("[data-cx-word]")!;
	const uniqueEl = q<HTMLElement>("[data-cx-unique]")!;
	const returnedEl = q<HTMLElement>("[data-cx-returned]")!;
	const priceEl = q<HTMLElement>("[data-cx-price]")!;
	const rerun = document.querySelector<HTMLButtonElement>("[data-cx-rerun]");
	const announce = document.querySelector<HTMLElement>("[data-cx-announce]");
	const W = cxData.words;
	const total = cxData.engines.reduce((n, e) => n + (cxData.rates[e] ?? 0), 0);

	const setEngine = (id: string, s: "waiting" | "running" | "done", n = 0): void => {
		const el = engs.get(id);
		if (!el) return;
		el.dataset.state = s;
		const w = el.querySelector<HTMLElement>("[data-eng-word]");
		if (w) w.textContent = s === "done" ? `${W.returned} ${n}` : s === "running" ? W.running : W.waiting;
	};
	const setState = (busy: boolean): void => {
		state.dataset.state = busy ? "wait" : "live";
		word.textContent = busy ? W.running : W.done;
		if (rerun) rerun.disabled = busy;
	};
	const renumber = (): void => {
		[...list.children].forEach((r, i) => {
			const n = r.querySelector(".cx-rank");
			if (n) n.textContent = String(i + 1);
		});
	};
	const sortByAgreement = (animate: boolean): void => {
		const first = new Map([...rows].map(([id, r]) => [id, r.getBoundingClientRect().top]));
		for (const id of cxData.order) {
			const r = rows.get(id);
			if (r) list.appendChild(r);
		}
		renumber();
		if (!animate) return;
		rows.forEach((r, id) => {
			r.classList.remove("arrive");
			const dy = (first.get(id) ?? 0) - r.getBoundingClientRect().top;
			if (Math.abs(dy) < 1) return;
			r.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], {
				duration: 760,
				easing: "cubic-bezier(0.16, 1, 0.3, 1)",
			});
		});
	};
	const settled = (): void => {
		cx.removeAttribute("data-intro");
		cx.dataset.settled = "";
		setState(false);
		if (announce) announce.textContent = `${W.done} · ${priceEl.textContent ?? ""}`;
	};

	let run = 0;
	const timers: number[] = [];
	const wait = (ms: number): Promise<void> =>
		new Promise((res) => {
			timers.push(window.setTimeout(res, ms));
		});

	const play = async (): Promise<void> => {
		const me = ++run;
		timers.splice(0).forEach(clearTimeout);
		cx.removeAttribute("data-intro");
		delete cx.dataset.settled;
		setState(true);
		// clear the board
		rows.forEach((r) => {
			r.remove();
			r.classList.remove("arrive");
			r.querySelectorAll("[data-e]").forEach((d) => d.classList.remove("on", "pop"));
			r.dataset.n = "0";
			const n = r.querySelector(".cx-n");
			if (n) n.textContent = "";
		});
		cxData.engines.forEach((e) => setEngine(e, "waiting"));
		let unique = 0;
		let returned = 0;
		let price = 0;
		uniqueEl.textContent = "0";
		returnedEl.textContent = "0";
		priceEl.textContent = money(0);

		// type the query
		queryEl.textContent = "";
		cx.dataset.typing = "";
		await wait(260);
		for (let i = 1; i <= fullQuery.length; i++) {
			if (me !== run) return;
			queryEl.textContent = fullQuery.slice(0, i);
			await wait(28 + Math.random() * 34);
		}
		delete cx.dataset.typing;
		await wait(220);

		// fan out, then each engine reports in its own time
		for (const e of cxData.engines) {
			if (me !== run) return;
			setEngine(e, "running");
			await wait(90);
		}
		for (const [k, e] of cxData.engines.entries()) {
			await wait(k === 0 ? 520 : 300 + Math.random() * 160);
			if (me !== run) return;
			const lane = cxData.lanes[e] ?? [];
			for (const id of lane) {
				const r = rows.get(id);
				if (!r) continue;
				if (!r.isConnected) {
					list.appendChild(r);
					r.classList.add("arrive");
					unique++;
					renumber();
				}
				const dot = r.querySelector(`[data-e="${e}"]`);
				dot?.classList.add("on", "pop");
				// the count follows the dots: how many engines have found it so far
				const lit = r.querySelectorAll("[data-e].on").length;
				r.dataset.n = String(lit);
				const count = r.querySelector(".cx-n");
				if (count) count.textContent = String(lit);
				returned++;
				uniqueEl.textContent = String(unique);
				returnedEl.textContent = String(returned);
				await wait(110);
				if (me !== run) return;
			}
			setEngine(e, "done", lane.length);
			price += cxData.rates[e] ?? 0;
			priceEl.textContent = money(price);
		}

		// the consensus: agreement first, the single-engine hits sink
		await wait(650);
		if (me !== run) return;
		sortByAgreement(true);
		priceEl.textContent = money(total);
		settled();
	};

	if (reduce) settled();
	else {
		const o = new IntersectionObserver(
			([e]) => {
				if (!e.isIntersecting) return;
				o.disconnect();
				void play();
			},
			{ threshold: 0.35 },
		);
		o.observe(cx);
	}
	rerun?.addEventListener("click", () => {
		if (reduce) {
			sortByAgreement(false);
			settled();
		} else void play();
	});
}

// ---- the worker rotation timeline ------------------------------------------------------
interface TlModel {
	life: number;
	half: number;
	gap: number;
	offsets: number[];
	t0: number;
}
const tl = document.getElementById("tl");
if (tl && !reduce) {
	let model: TlModel | null = null;
	try {
		model = JSON.parse(tl.dataset.tl ?? "") as TlModel;
	} catch {
		model = null;
	}
	const m = model;
	const tracks = [...tl.querySelectorAll<HTMLElement>(".sx-track")];
	if (m && tracks.length) {
		// a pool of bars per lane, reused every frame
		const pools = tracks.map((track) => {
			const bars = [...track.querySelectorAll<HTMLElement>(".sx-bar")];
			while (bars.length < 4) {
				const b = document.createElement("span");
				b.className = "sx-bar";
				track.appendChild(b);
				bars.push(b);
			}
			return bars;
		});
		const draw = (now: number): void => {
			const from = now - m.half;
			pools.forEach((bars, i) => {
				const off = m.offsets[i] ?? 0;
				let j = 0;
				for (let k = Math.floor((from - off) / m.life); k * m.life + off < now + m.half && j < bars.length; k++) {
					const start = k * m.life + off;
					const end = start + m.life - m.gap;
					if (end < from) continue;
					const b = bars[j++];
					const cls = end <= now ? "retired" : start > now ? "queued" : "serving";
					if (!b.classList.contains(cls)) b.className = `sx-bar ${cls}`;
					b.style.left = `${(((start - from) / (2 * m.half)) * 100).toFixed(3)}%`;
					b.style.width = `${(((end - start) / (2 * m.half)) * 100).toFixed(3)}%`;
					b.hidden = false;
				}
				for (; j < bars.length; j++) bars[j].hidden = true;
			});
		};
		let hours = m.t0;
		// one rotation (12 hours) every eight seconds
		const RATE = m.life / 8;
		whileVisible(tl, () => {
			let raf = 0;
			let last = performance.now();
			const frame = (now: number): void => {
				hours += ((now - last) / 1000) * RATE;
				last = now;
				draw(hours);
				raf = requestAnimationFrame(frame);
			};
			raf = requestAnimationFrame(frame);
			return () => cancelAnimationFrame(raf);
		});
	}
}

// ---- the query meter ----------------------------------------------------------------------
const meter = document.getElementById("meter");
const meterData = readJson<{ rates: Record<string, number> }>("meterData");
if (meter && meterData) {
	const toggles = [...meter.querySelectorAll<HTMLButtonElement>(".sx-eng")];
	const qEl = meter.querySelector<HTMLElement>("[data-meter-q]");
	const kEl = meter.querySelector<HTMLElement>("[data-meter-k]");
	const hint = meter.querySelector<HTMLElement>("[data-meter-hint]");
	const sum = (): number =>
		toggles
			.filter((b) => b.getAttribute("aria-checked") === "true")
			.reduce((n, b) => n + (meterData.rates[b.dataset.eng ?? ""] ?? 0), 0);
	// work in hundred-thousandths of a dollar so the spring settles on whole steps
	const UNIT = 1e5;
	const start = Math.round(sum() * UNIT);
	const setQ = spring(
		(u) => {
			if (qEl) qEl.textContent = money(Math.round(u) / UNIT);
		},
		start,
		0.3,
	);
	const setK = spring(
		(u) => {
			if (kEl) kEl.textContent = money((Math.round(u) / UNIT) * 1000, 2);
		},
		start,
		0.3,
	);
	const update = (): void => {
		const on = toggles.filter((b) => b.getAttribute("aria-checked") === "true");
		const last = on.length === 1 ? on[0] : null;
		toggles.forEach((b) => {
			if (b === last) b.setAttribute("aria-disabled", "true");
			else b.removeAttribute("aria-disabled");
		});
		if (hint) hint.hidden = !last;
		const u = Math.round(sum() * UNIT);
		setQ(u);
		setK(u);
	};
	toggles.forEach((b) =>
		b.addEventListener("click", () => {
			const on = b.getAttribute("aria-checked") === "true";
			if (on && b.getAttribute("aria-disabled") === "true") return;
			b.setAttribute("aria-checked", String(!on));
			const w = b.querySelector<HTMLElement>("[data-word]");
			if (w) w.textContent = (!on ? b.dataset.on : b.dataset.off) ?? "";
			update();
		}),
	);
}
