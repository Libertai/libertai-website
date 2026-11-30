/**
 * API page engine, on top of the shared standard.ts (nav, tabs, reveals,
 * spotlight, ribbon, price hydration): the endpoint console, which streams an
 * example answer token by token while its token count and cost settle on
 * spring readouts at the selected model's live price, and the full launch
 * measurement on the attestation plate.
 */
import { fetchTextModels, usd } from "../lib/pricing.ts";
import { fetchAttestation } from "../lib/live.ts";
import { exampleTokens } from "../../i18n/api.ts";

const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const fmt = new Intl.NumberFormat(document.documentElement.lang === "fr" ? "fr-FR" : "en-US");

// ---- instrument ballistics: a figure chases its target with a little mass ----
interface Gauge {
	set(to: number, instant?: boolean): void;
}
const gauge = (render: (x: number) => void, eps: number): Gauge => {
	let x = 0;
	let v = 0;
	let to = 0;
	let raf = 0;
	let last = 0;
	const step = (now: number): void => {
		const dt = Math.min(0.033, (now - last) / 1000);
		last = now;
		// slightly under-damped: a whisper of overshoot, then rest
		const a = 140 * (to - x) - 19 * v;
		v += a * dt;
		x += v * dt;
		if (Math.abs(to - x) < eps && Math.abs(v) < eps * 4) {
			x = to;
			v = 0;
			raf = 0;
			render(x);
			return;
		}
		render(Math.max(0, x));
		raf = requestAnimationFrame(step);
	};
	return {
		set(target, instant = false) {
			to = target;
			if (instant || reduce) {
				cancelAnimationFrame(raf);
				raf = 0;
				x = to;
				v = 0;
				render(x);
				return;
			}
			if (!raf) {
				last = performance.now();
				raf = requestAnimationFrame(step);
			}
		},
	};
};

// ---- the endpoint console ------------------------------------------------------
interface Rate {
	id: string;
	in: number;
	out: number;
	tee: boolean;
}
const root = document.getElementById("console");
const dataEl = document.getElementById("cData");
if (root && dataEl) {
	const data = JSON.parse(dataEl.textContent ?? "{}") as { rates: Rate[]; prompt: string; answer: string };
	const rates = new Map(data.rates.map((r) => [r.id, r]));
	const tokens = exampleTokens(data.answer);
	const promptTokens = exampleTokens(data.prompt).length;

	const q = <T extends Element>(sel: string): T | null => root.querySelector<T>(sel);
	const select = q<HTMLSelectElement>("#cModel");
	const live = q<HTMLElement>("#cResp");
	const send = q<HTMLButtonElement>("#cSend");
	const announce = document.getElementById("cAnnounce");
	const state = q<HTMLElement>("[data-c-state]");
	const word = q<HTMLElement>("[data-c-word]");
	const teeEl = q<HTMLElement>("[data-c-tee]");
	const pin = q<HTMLElement>("[data-c-pin]");
	const pout = q<HTMLElement>("[data-c-pout]");
	const tokRead = q<HTMLElement>("[data-c-tokens]");
	const costRead = q<HTMLElement>("[data-c-cost]");

	let model = rates.get(select?.value ?? "") ?? data.rates[0];
	let streamed = tokens.length;

	const tokGauge = gauge((x) => {
		if (tokRead) tokRead.textContent = fmt.format(Math.round(x));
	}, 0.4);
	// cost is kept in micro-dollars (tokens x $/1M) so the spring works in whole units
	const costGauge = gauge((u) => {
		if (costRead) costRead.textContent = `$${(u / 1e6).toFixed(7)}`;
	}, 0.02);
	const micro = (n: number): number => promptTokens * model.in + n * model.out;

	const showModel = (): void => {
		root.querySelectorAll("[data-model-id]").forEach((el) => (el.textContent = model.id));
		if (teeEl) teeEl.dataset.tee = model.tee ? "on" : "off";
		if (pin) pin.textContent = usd(model.in);
		if (pout) pout.textContent = usd(model.out);
	};
	const setState = (s: "streaming" | "done"): void => {
		root.dataset.state = s;
		if (state) state.dataset.state = s === "done" ? "live" : "wait";
		if (word) word.textContent = (s === "done" ? word.dataset.done : word.dataset.streaming) ?? "";
		if (send) send.disabled = s === "streaming";
	};
	const finish = (): void => {
		setState("done");
		if (announce) {
			announce.textContent = `${announce.dataset.label ?? ""}: ${tokens.length} · $${(micro(tokens.length) / 1e6).toFixed(7)}`;
		}
	};
	const showFinished = (): void => {
		run++;
		if (live) live.textContent = data.answer;
		streamed = tokens.length;
		tokGauge.set(streamed, true);
		costGauge.set(micro(streamed), true);
		finish();
	};

	// a run streams the example answer; starting another cancels the one in flight
	let run = 0;
	const stream = (): void => {
		const me = ++run;
		setState("streaming");
		streamed = 0;
		if (live) live.textContent = "";
		const caret = document.createElement("span");
		caret.className = "ac-caret";
		live?.appendChild(caret);
		tokGauge.set(0);
		costGauge.set(micro(0));
		const next = (): void => {
			if (me !== run) return;
			if (streamed >= tokens.length) {
				caret.remove();
				finish();
				return;
			}
			caret.insertAdjacentText("beforebegin", tokens[streamed++]);
			tokGauge.set(streamed);
			costGauge.set(micro(streamed));
			// tokens arrive in uneven bursts, the way a real stream does
			setTimeout(next, Math.random() < 0.16 ? 110 + Math.random() * 90 : 24 + Math.random() * 34);
		};
		setTimeout(next, 420);
	};

	select?.addEventListener("change", () => {
		model = rates.get(select.value) ?? model;
		showModel();
		if (reduce) showFinished();
		else stream();
	});
	send?.addEventListener("click", () => (reduce ? showFinished() : stream()));

	// the first stream starts once the console is on screen; leaving it mid-stream
	// settles it, so it never sits half-written out of sight
	if (!reduce) {
		let seen = false;
		new IntersectionObserver(
			([e]) => {
				if (e.isIntersecting && !seen) {
					seen = true;
					setTimeout(stream, 650);
				} else if (!e.isIntersecting && root.dataset.state === "streaming") {
					showFinished();
				}
			},
			{ threshold: 0.3 },
		).observe(root);
	}

	// live prices: the console re-prices the request it is showing
	fetchTextModels()
		.then((byId) => {
			for (const r of rates.values()) {
				const p = byId.get(r.id)?.pricing;
				if (!p) continue;
				r.in = p.price_per_million_input_tokens;
				r.out = p.price_per_million_output_tokens;
			}
			showModel();
			costGauge.set(micro(streamed), root.dataset.state !== "streaming");
		})
		.catch(() => {});
}

// ---- the full measurement on the attestation plate --------------------------------
fetchAttestation().then((att) => {
	if (!att) return;
	document.querySelectorAll<HTMLElement>("[data-live-measure]").forEach((el) => (el.textContent = att.measurement));
});
