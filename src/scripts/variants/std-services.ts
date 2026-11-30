/**
 * The companies page: the route instrument in the hero plays a company's path
 * from first call to production, one step at a time, and the evidence packet
 * carries the live launch measurement. The markup ships in its finished state,
 * so without JavaScript or with reduced motion every step reads as cleared.
 */
import { fetchAttestation } from "../lib/live.ts";

const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

const root = document.getElementById("route");
if (root && !reduce) {
	const ops = [...root.querySelectorAll<HTMLElement>(".rt-op")];
	const list = root.querySelector<HTMLElement>(".rt-ops");
	const state = root.querySelector<HTMLElement>("[data-rt-state]");
	const word = root.querySelector<HTMLElement>("[data-rt-word]");
	const count = root.querySelector<HTMLElement>("[data-rt-count]");
	const replay = root.querySelector<HTMLButtonElement>("[data-rt-replay]");
	const n = ops.length;

	/** k steps cleared; the next one is working when `working` is set */
	const paint = (k: number, working: boolean): void => {
		ops.forEach((op, i) => (op.dataset.st = i < k ? "done" : i === k && working ? "run" : "idle"));
		list?.style.setProperty("--p", String(Math.min(1, (k + (working ? 0.5 : 0)) / n)));
		if (count) count.textContent = String(k);
		const done = k >= n;
		if (state) state.dataset.state = done ? "live" : "wait";
		if (word) word.textContent = (done ? word.dataset.done : word.dataset.wait) ?? "";
		if (replay) replay.hidden = !done;
	};

	let timers: number[] = [];
	const run = (): void => {
		timers.forEach(clearTimeout);
		timers = [];
		paint(0, false);
		// each step works for a beat, then its check resolves and its stamp lands
		const STEP = 1100;
		const WORK = 700;
		for (let i = 0; i < n; i++) {
			timers.push(window.setTimeout(() => paint(i, true), 450 + i * STEP));
			timers.push(window.setTimeout(() => paint(i + 1, false), 450 + i * STEP + WORK));
		}
	};

	paint(0, false);
	const o = new IntersectionObserver(
		([e]) => {
			if (!e.isIntersecting) return;
			o.disconnect();
			run();
		},
		{ threshold: 0.35 },
	);
	o.observe(root);
	replay?.addEventListener("click", run);
}

// the evidence packet shows the full measurement, as published on Aleph
fetchAttestation().then((att) => {
	if (!att) return;
	document.querySelectorAll<HTMLElement>("[data-live-measure]").forEach((el) => (el.textContent = att.measurement));
});
