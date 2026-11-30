/**
 * The attestation airlock: a request crossing outer door, report, measurement
 * check, inner door, processing and purge, driven by scroll position through
 * a sticky stage. All state is written as data attributes on the section so
 * the drawing itself is styled in CSS; this file only decides *when*.
 */
const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));
const ease = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const inAny = (p: number, ranges: [number, number][]): boolean => ranges.some(([a, b]) => p >= a && p < b);

// step boundaries: arrive, present, compare, open, purge
const STEPS = [0, 0.14, 0.32, 0.55, 0.76];
// packet path [progress, x, y] in drawing units
const PATH: [number, number, number][] = [
	[0, 105, 437],
	[0.12, 330, 437],
	[0.55, 330, 437],
	[0.66, 700, 437],
	[0.7, 812, 400],
	[0.78, 812, 400],
	[0.82, 700, 437],
	[0.92, 105, 437],
];
const HEX = "0123456789abcdef";
const SHOWN = 24;

export function airlock(root: HTMLElement, reduce: boolean): { setMeasurement(h: string): void } {
	const steps = [...root.querySelectorAll<HTMLElement>(".al-step")];
	const pkt = root.querySelector<SVGGElement>("#alPkt");
	const hashA = root.querySelector<HTMLElement>("[data-hash-a]");
	const hashB = root.querySelector<HTMLElement>("[data-hash-b]");
	const count = root.querySelector<HTMLElement>("[data-hash-count]");
	const word = root.querySelector<HTMLElement>(".ro-word");
	let hash = hashA?.dataset.hash ?? "";

	const set = (k: string, v: string): void => {
		if (root.dataset[k] !== v) root.dataset[k] = v;
	};

	const renderHash = (locked: number, scramble: boolean): void => {
		if (!hashA || !hashB) return;
		const shownLocked = Math.round((locked / 96) * SHOWN);
		const row = (side: number): string => {
			let out = "";
			for (let i = 0; i < SHOWN; i++) {
				const real = hash[i] ?? "0";
				if (i < shownLocked) out += `<span class="${locked >= 96 ? "m" : "k"}">${real}</span>`;
				else out += scramble ? HEX[(Math.random() * 16) | 0] : "·";
			}
			return out + (side ? "" : "");
		};
		hashA.innerHTML = row(0) + "…";
		hashB.innerHTML = row(1) + "…";
		if (count) count.textContent = String(locked);
		if (word) word.textContent = (locked >= 96 ? word.dataset.wordMatch : word.dataset.wordPending) ?? "";
	};

	if (reduce) {
		root.classList.add("static");
		Object.assign(root.dataset, {
			step: "4",
			outer: "closed",
			inner: "closed",
			report: "on",
			match: "yes",
			run: "off",
			pkt: "hide",
			purge: "on",
		});
		steps.forEach((s) => s.classList.add("done"));
		renderHash(96, false);
		return { setMeasurement: (h) => ((hash = h), renderHash(96, false)) };
	}

	let p = 0;
	let raf = 0;
	let visible = false;
	const measure = (): void => {
		const r = root.getBoundingClientRect();
		const span = r.height - innerHeight;
		p = span > 0 ? clamp(-r.top / span) : 0;
	};
	const draw = (): void => {
		raf = 0;
		measure();
		const step = STEPS.filter((s) => p >= s).length - 1;
		set("step", String(step));
		steps.forEach((el, i) => {
			el.classList.toggle("on", i === step);
			el.classList.toggle("done", i < step);
		});
		set(
			"outer",
			inAny(p, [
				[0.03, 0.12],
				[0.86, 0.93],
			])
				? "open"
				: "closed",
		);
		set(
			"inner",
			inAny(p, [
				[0.56, 0.68],
				[0.77, 0.84],
			])
				? "open"
				: "closed",
		);
		set("report", p >= 0.16 ? "on" : "off");
		set("run", inAny(p, [[0.66, 0.8]]) ? "on" : "off");
		set("pkt", p >= 0.93 ? "hide" : p >= 0.76 ? "a" : "q");
		set("purge", p >= 0.93 ? "on" : "off");
		const cp = clamp((p - 0.34) / 0.18);
		const locked = p < 0.34 ? 0 : Math.floor(cp * 96);
		set("match", locked >= 96 ? "yes" : "no");
		renderHash(locked, p >= 0.16 && locked < 96);

		// packet position along its path
		let x = PATH[0][1];
		let y = PATH[0][2];
		for (let i = 0; i < PATH.length - 1; i++) {
			const [p0, x0, y0] = PATH[i];
			const [p1, x1, y1] = PATH[i + 1];
			if (p >= p0 && p <= p1) {
				const k = ease(clamp((p - p0) / (p1 - p0)));
				x = x0 + (x1 - x0) * k;
				y = y0 + (y1 - y0) * k;
				break;
			}
			if (p > p1) {
				x = x1;
				y = y1;
			}
		}
		pkt?.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
		// keep the scramble alive while the comparison is running
		if (visible && p >= 0.16 && p < 0.53) raf = requestAnimationFrame(draw);
	};
	const kick = (): void => {
		if (!raf) raf = requestAnimationFrame(draw);
	};
	new IntersectionObserver(([e]) => {
		visible = e.isIntersecting;
		if (visible) kick();
	}).observe(root);
	addEventListener("scroll", kick, { passive: true });
	addEventListener("resize", kick);
	kick();

	return {
		setMeasurement(h: string) {
			hash = h;
			kick();
		},
	};
}
