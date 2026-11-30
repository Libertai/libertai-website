/**
 * Companies page: the laminar flow in both amber bays, the lot traveler that
 * gets stamped operation by operation as the visitor scrolls, and the live
 * launch measurement that keeps the attestation figures current.
 */
import { laminar } from "./home/laminar.ts";
import { initReveal } from "./lib/reveal.ts";
import { fetchAttestation } from "./lib/live.ts";

const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

initReveal();

// the exit headline rises once it is seen
const fnH = document.querySelector(".sv-fn-h");
if (fnH) {
	const o = new IntersectionObserver(([e]) => {
		if (!e.isIntersecting) return;
		o.disconnect();
		fnH.classList.add("in");
	});
	o.observe(fnH);
}

// ---- the flow ----------------------------------------------------------------
const hero = document.querySelector<HTMLElement>(".sv-hero");
const c1 = document.getElementById("svLaminar") as HTMLCanvasElement | null;
if (c1) laminar(c1, { still: reduce, pointerTarget: hero ?? undefined });
const c2 = document.getElementById("svLaminar2") as HTMLCanvasElement | null;
if (c2) laminar(c2, { still: reduce, density: 1.2, alpha: 0.8, pointerTarget: c2.parentElement ?? undefined });

// ---- the lot traveler ----------------------------------------------------------
// Without JS, or under reduced motion, the sheet is a finished record: every
// operation stamped and the lot released. Otherwise it starts at the first
// operation and stamps forward. On wide screens the hero holds still (sticky)
// while scroll advances the lot; on narrow ones each row stamps as it rises
// into view. Stamps never come off once they land.
const tv = document.getElementById("traveler");
if (tv && hero && !reduce) {
	const ops = [...tv.querySelectorAll<HTMLElement>(".tv-op")];
	const n = ops.length;
	const state = tv.querySelector<HTMLElement>(".tv-state");
	const andon = tv.querySelector<HTMLElement>(".andon");
	const cleared = tv.querySelector<HTMLElement>("[data-cleared]");
	const wide = matchMedia("(min-width: 961px)");
	const sticky = (): boolean => wide.matches && innerHeight >= 680;
	let reached = -1;

	const show = (): void => {
		ops.forEach((op, i) => op.classList.toggle("cur", i === reached + 1));
		const done = reached >= n - 1;
		if (state) state.textContent = (done ? state.dataset.done : state.dataset.wait) ?? "";
		if (andon) andon.dataset.state = done ? "live" : "wait";
		if (cleared) cleared.textContent = String(reached + 1);
		tv.classList.toggle("released", done);
	};
	const stampTo = (k: number): void => {
		k = Math.min(n - 1, k);
		if (k <= reached) return;
		// a fast scroll stamps several rows in quick succession, never all at once
		for (let i = reached + 1, d = 0; i <= k; i++, d++) {
			const op = ops[i];
			op.style.setProperty("--sd", `${d * 150}ms`);
			op.classList.add("st");
		}
		reached = k;
		show();
	};

	tv.classList.add("armed");
	show();

	let raf = 0;
	let ready = false;
	const read = (): void => {
		raf = 0;
		if (!ready) return;
		if (sticky()) {
			const r = hero.getBoundingClientRect();
			const span = r.height - innerHeight;
			const p = span > 0 ? Math.min(1, Math.max(0, -r.top / span)) : 1;
			// the first stamp lands on arrival; the rest share the scroll
			stampTo(Math.floor((p / 0.9) * (n - 1)));
		} else {
			let k = reached;
			ops.forEach((op, i) => {
				if (op.getBoundingClientRect().top < innerHeight * 0.78) k = Math.max(k, i);
			});
			stampTo(k);
		}
	};
	const kick = (): void => {
		if (!raf) raf = requestAnimationFrame(read);
	};
	const layout = (): void => {
		hero.classList.toggle("scrolly", sticky());
		kick();
	};
	wide.addEventListener("change", layout);
	addEventListener("resize", layout);
	addEventListener("scroll", kick, { passive: true });
	layout();

	// nothing stamps until the sheet has settled into place; then the first
	// operation lands on its own if the sheet is on screen
	setTimeout(() => {
		ready = true;
		if (sticky() || tv.getBoundingClientRect().top < innerHeight * 0.85) stampTo(0);
		kick();
	}, 900);
}

// ---- live measurement -----------------------------------------------------------
fetchAttestation().then((att) => {
	if (!att) return;
	const m = att.measurement;
	document.querySelectorAll("[data-live-measure-short]").forEach((el) => (el.textContent = `${m.slice(0, 8)}…${m.slice(-6)}`));
	document.querySelectorAll("[data-live-measure]").forEach((el) => (el.textContent = m));
});
