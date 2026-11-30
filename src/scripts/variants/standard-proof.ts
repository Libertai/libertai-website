/**
 * The verification sequence. A continuous progress p in [0, 5): the integer
 * part is the active step, the fraction plays that step's motion (the request
 * travelling, the report returning, the measurement compared character by
 * character, the inner door opening, the answer leaving). It plays on its own
 * while the panel is on screen, without taking over the page's scroll; a tab or
 * a step jumps to that step. Reduced motion shows each step's final state.
 */

const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;
const ss = (e0: number, e1: number, x: number): number => {
	const k = clamp((x - e0) / (e1 - e0));
	return k * k * (3 - 2 * k);
};

/** a point along a polyline, by fraction of its total length */
const along = (pts: [number, number][], k: number, aspect: number): [number, number] => {
	const segs = pts.slice(1).map((b, i) => {
		const a = pts[i];
		return Math.hypot((b[0] - a[0]) * aspect, b[1] - a[1]);
	});
	const total = segs.reduce((s, x) => s + x, 0);
	let d = clamp(k) * total;
	for (let i = 0; i < segs.length; i++) {
		if (d <= segs[i] || i === segs.length - 1) {
			const t = segs[i] ? d / segs[i] : 0;
			return [lerp(pts[i][0], pts[i + 1][0], t), lerp(pts[i][1], pts[i + 1][1], t)];
		}
		d -= segs[i];
	}
	return pts[pts.length - 1];
};

export function proof(root: HTMLElement, reduce: boolean): { setMeasurement(h: string): void } {
	const steps = [...root.querySelectorAll<HTMLElement>(".pv-step")];
	const tabs = [...root.querySelectorAll<HTMLButtonElement>(".pv-tab")];
	const panel = root.querySelector<HTMLElement>(".pv-panel")!;
	const dia = root.querySelector<HTMLElement>(".pv-dia")!;
	const pkt = root.querySelector<HTMLElement>("#pvPkt")!;
	const doc = root.querySelector<HTMLElement>("#pvDoc")!;
	const tok = root.querySelector<HTMLElement>("#pvTok")!;
	const cipher = root.querySelector<HTMLElement>("[data-cipher]");
	const ctLines = [...root.querySelectorAll<HTMLElement>("[data-ct] span")];
	const word = root.querySelector<HTMLElement>("[data-word]");
	const count = root.querySelector<HTMLElement>("[data-count]");
	let hashA = [...root.querySelectorAll<HTMLElement>("[data-hash-a] span")];
	let hashB = [...root.querySelectorAll<HTMLElement>("[data-hash-b] span")];

	root.classList.add("live");
	root.classList.remove("matched");

	const place = (el: HTMLElement, x: number, y: number, o: number, s = 1): void => {
		el.style.setProperty("--mx", x.toFixed(2));
		el.style.setProperty("--my", y.toFixed(2));
		el.style.setProperty("--mo", o.toFixed(3));
		el.style.setProperty("--ms", s.toFixed(3));
	};

	let lastN = -1;
	const setCompared = (n: number): void => {
		if (n === lastN) return;
		lastN = n;
		for (const row of [hashA, hashB]) {
			row.forEach((el, i) => {
				el.classList.toggle("m", i < n);
				el.classList.toggle("c", i === n && n < row.length);
			});
		}
		if (count) count.textContent = String(n);
		const done = n >= hashA.length;
		root.classList.toggle("matched", done);
		if (word) word.textContent = (done ? word.dataset.match : word.dataset.pending) ?? "";
	};

	// the dashed line from Aleph lights segment by segment, in proportion to length
	const setAleph = (k: number, aspect: number): void => {
		const L = [8 / aspect, 32, 2 / aspect];
		const total = L[0] + L[1] + L[2];
		let d = k * total;
		L.forEach((len, i) => {
			dia.style.setProperty(`--a${i + 1}`, clamp(d / len).toFixed(3));
			d -= len;
		});
	};

	// ---- one frame of the sequence ------------------------------------------
	const render = (p: number): void => {
		const step = Math.min(4, Math.floor(p));
		let k = p - step;
		if (reduce) k = 0.999;
		root.dataset.step = String(step);
		root.style.setProperty("--p", p.toFixed(3));
		steps.forEach((s, i) => {
			s.classList.toggle("on", i === step);
			s.style.setProperty("--f", clamp(p - i).toFixed(3));
		});
		tabs.forEach((b, i) => {
			b.classList.toggle("on", i === step);
			b.classList.toggle("done", i < step);
			b.setAttribute("aria-current", i === step ? "step" : "false");
		});

		const aspect = dia.clientWidth / Math.max(1, dia.clientHeight);
		const ANTE = 66.5;
		const GPU = 85;
		const CLIENT = 23;

		// the request
		let px = CLIENT;
		let po = 0;
		let answer = false;
		if (step === 0) {
			const m = ss(0.05, 0.85, k);
			px = lerp(CLIENT, ANTE, m);
			po = ss(0, 0.08, k);
		} else if (step <= 2) {
			px = ANTE;
			po = 1;
		} else if (step === 3) {
			px = lerp(ANTE, GPU, ss(0.25, 0.75, k));
			po = 1 - 0.0 * k;
		} else {
			answer = true;
			px = lerp(GPU, CLIENT, ss(0.05, 0.72, k));
			po = 1 - ss(0.82, 0.96, k);
		}
		place(pkt, px, 50, po);
		root.classList.toggle("answer", answer);

		// the doors
		const od =
			step === 0
				? ss(0.55, 0.7, k) * (1 - ss(0.86, 0.98, k))
				: step === 4
					? ss(0.28, 0.36, k) * (1 - ss(0.5, 0.62, k))
					: 0;
		const id = step === 3 ? ss(0.05, 0.25, k) : step === 4 ? 1 - ss(0.2, 0.32, k) : 0;
		dia.style.setProperty("--od", od.toFixed(3));
		dia.style.setProperty("--id", id.toFixed(3));
		root.classList.toggle("od-open", od > 0.5);
		root.classList.toggle("id-open", id > 0.5);

		// the attestation report travels back to the client
		if (step === 1) {
			const appear = ss(0, 0.2, k);
			const [dx, dy] = along(
				[
					[69, 50],
					[69, 38],
					[19, 38],
					[19, 47],
				],
				ss(0.2, 0.85, k),
				aspect,
			);
			place(doc, dx, dy, appear, (0.7 + 0.3 * appear) * (1 - 0.15 * ss(0.8, 0.85, k)));
		} else if (step === 2) {
			place(doc, 19, 47, 1 - ss(0.88, 1, k), 0.85);
		} else {
			place(doc, 69, 50, 0, 0.7);
		}

		// the measurement arrives from Aleph, then is compared
		if (step === 2) {
			const [tx, ty] = along(
				[
					[46, 21],
					[46, 29],
					[14, 29],
					[14, 31],
				],
				ss(0, 0.3, k),
				aspect,
			);
			place(tok, tx, ty, ss(0, 0.05, k) * (1 - ss(0.3, 0.38, k)));
			setAleph(ss(0, 0.3, k), aspect);
			setCompared(Math.round(ss(0.32, 0.86, k) * hashA.length));
			dia.style.setProperty("--lit", ss(0.86, 1, k).toFixed(3));
		} else {
			place(tok, 46, 21, 0);
			setAleph(step > 2 ? 1 : 0, aspect);
			setCompared(step > 2 ? hashA.length : 0);
			dia.style.setProperty("--lit", step > 2 ? (step === 4 ? (1 - ss(0.8, 1, k)).toFixed(3) : "1") : "0");
		}

		root.classList.toggle("gpu-on", (step === 3 && k > 0.72) || (step === 4 && k < 0.25));
		root.classList.toggle("purged", step === 4 && k > 0.62);
	};

	// ---- motion: the sequence plays itself while it is on screen ---------------
	// Each step takes STEP seconds and the purge holds before it starts over. A
	// picked step plays its motion, then holds for a while before play resumes.
	const STEP = 3.4;
	const HOLD_END = 2200;
	const HOLD_PICK = 7000;
	// reduced motion rests on the compare step, matched, as without JavaScript
	let cur = reduce ? 2 : 0;
	let visible = false;
	let raf = 0;
	let last = 0;
	let endAt = 0;
	let stopAt: number | null = null;
	let holdUntil = 0;
	const frame = (now: number): void => {
		raf = 0;
		if (!visible || document.hidden) {
			last = 0;
			return;
		}
		const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
		last = now;
		if (stopAt !== null && now >= holdUntil) stopAt = null;
		let next = cur + dt / STEP;
		if (stopAt !== null) next = Math.min(next, stopAt);
		if (next >= 5) {
			next = 4.999;
			endAt ||= now;
			if (now - endAt > HOLD_END) {
				next = 0;
				endAt = 0;
			}
		}
		cur = next;
		render(cur);
		raf = requestAnimationFrame(frame);
	};
	const play = (): void => {
		if (!reduce && visible && !raf) raf = requestAnimationFrame(frame);
	};
	new IntersectionObserver(
		([e]) => {
			visible = e.isIntersecting;
			play();
		},
		{ threshold: 0.3 },
	).observe(root);
	document.addEventListener("visibilitychange", play);
	render(cur);

	// a tab in the panel or a step in the list jumps to that step
	const pick = (i: number): void => {
		cur = i;
		stopAt = i + 0.999;
		holdUntil = performance.now() + HOLD_PICK;
		endAt = 0;
		render(cur);
		play();
	};
	root
		.querySelectorAll<HTMLElement>("[data-go]")
		.forEach((el) => el.addEventListener("click", () => pick(Number(el.dataset.go))));

	// ciphertext in transit keeps changing while the section is on screen
	const HEX = "0123456789abcdef";
	const rnd = (n: number): string => Array.from({ length: n }, () => HEX[(Math.random() * 16) | 0]).join("");
	if (!reduce) {
		setInterval(() => {
			if (!visible || document.hidden) return;
			if (cipher) cipher.textContent = `${rnd(4)}·${rnd(4)}·${rnd(4)}`;
			if (root.dataset.step === "0") {
				const i = (Math.random() * ctLines.length) | 0;
				const line = ctLines[i];
				if (line) line.textContent = Array.from({ length: 8 }, () => rnd(4)).join(" ");
			}
		}, 110);
	}

	return {
		setMeasurement(h: string) {
			if (!/^[0-9a-f]{96}$/.test(h)) return;
			for (const sel of ["[data-hash-a]", "[data-hash-b]"]) {
				const el = root.querySelector<HTMLElement>(sel);
				if (!el) continue;
				el.innerHTML = [...h].map((c) => `<span>${c}</span>`).join("");
			}
			hashA = [...root.querySelectorAll<HTMLElement>("[data-hash-a] span")];
			hashB = [...root.querySelectorAll<HTMLElement>("[data-hash-b] span")];
			const launch = root.querySelector<HTMLElement>(".ip-1 .kv dd");
			if (launch) launch.textContent = `${h.slice(0, 32)}…`;
			tok.textContent = h.slice(0, 6);
			lastN = -1;
			render(cur);
		},
	};
}
