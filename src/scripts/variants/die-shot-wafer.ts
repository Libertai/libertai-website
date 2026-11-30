/**
 * The Aleph network as a wafer: every registered compute node is one die.
 * Linked nodes carry the thin-film sheen of finished metal, nodes waiting to
 * link are bare dark dies, and the rest of the wafer is edge exclusion. The
 * sheen follows the pointer like a wafer tilted under a lamp; pointing at a
 * die reads the node's registered name, status and score.
 */
import type { FabNode } from "../../lib/network.ts";

interface Die {
	x: number;
	y: number;
	node: FabNode | null;
	r: number;
	order: number;
}

const hashName = (s: string): number => {
	let h = 2166136261;
	for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
	return h >>> 0;
};

// thin-film stops, sRGB: deep teal, teal, pale green-gold, gold, copper, brown
const FILM: [number, number, number][] = [
	[14, 42, 46],
	[47, 211, 198],
	[160, 214, 168],
	[232, 195, 90],
	[200, 116, 58],
	[70, 34, 18],
];
const film = (x: number): [number, number, number] => {
	const f = ((x % 1) + 1) % 1;
	const s = f * FILM.length;
	const i = Math.floor(s);
	const k = s - i;
	const e = k * k * (3 - 2 * k);
	const a = FILM[i];
	const b = FILM[(i + 1) % FILM.length];
	return [a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e, a[2] + (b[2] - a[2]) * e];
};

export function wafer(
	canvas: HTMLCanvasElement,
	tip: HTMLElement,
	labels: { linked: string; waiting: string; score: string },
	reduce: boolean,
): { setNodes(nodes: FabNode[]): void } {
	const ctx = canvas.getContext("2d");
	let nodes: FabNode[] = [];
	let dies: Die[] = [];
	let S = 0;
	let R = 0;
	let dw = 10;
	let dh = 8;
	let hover: Die | null = null;
	let tilt = 0.18;
	let tiltT = 0.18;
	let probe = reduce ? 1 : 0;
	let probing = false;
	let raf = 0;
	let seen = false;

	const layout = (): void => {
		const dpr = Math.min(devicePixelRatio || 1, 2);
		S = canvas.clientWidth;
		canvas.width = Math.round(S * dpr);
		canvas.height = Math.round(S * dpr);
		ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
		R = S * 0.47;
		dies = [];
		const need = Math.max(nodes.length, 1);
		// shrink the die until the wafer holds every node with a ring of edge dies to spare
		for (dw = S * 0.12; dw > 3; dw *= 0.97) {
			dh = dw * 0.78;
			const g = Math.max(1.2, dw * 0.09);
			const cand: Die[] = [];
			const cols = Math.ceil((2 * R) / (dw + g)) + 2;
			const rows = Math.ceil((2 * R) / (dh + g)) + 2;
			const ox = S / 2 - (cols * (dw + g)) / 2 + g / 2;
			const oy = S / 2 - (rows * (dh + g)) / 2 + g / 2;
			for (let j = 0; j < rows; j++) {
				for (let i = 0; i < cols; i++) {
					const x = ox + i * (dw + g);
					const y = oy + j * (dh + g);
					const far = Math.max(
						Math.hypot(x - S / 2, y - S / 2),
						Math.hypot(x + dw - S / 2, y - S / 2),
						Math.hypot(x - S / 2, y + dh - S / 2),
						Math.hypot(x + dw - S / 2, y + dh - S / 2),
					);
					if (far < R - 4) cand.push({ x, y, node: null, r: Math.hypot(x + dw / 2 - S / 2, y + dh / 2 - S / 2), order: 0 });
				}
			}
			if (cand.length >= need * 1.12 || dw < 5) {
				dies = cand;
				break;
			}
		}
		// nodes take the dies nearest the centre, scattered by name so the bin map reads honestly
		const byR = [...dies].sort((a, b) => a.r - b.r);
		const sorted = [...nodes].sort((a, b) => hashName(a.n) - hashName(b.n));
		const slots = byR.slice(0, sorted.length).sort((a, b) => hashName(`${a.x},${a.y}`) - hashName(`${b.x},${b.y}`));
		slots.forEach((d, i) => (d.node = sorted[i]));
		dies.forEach((d) => (d.order = d.r / R));
	};

	const draw = (): void => {
		if (!ctx || !S) return;
		ctx.clearRect(0, 0, S, S);
		const c = S / 2;
		// the wafer: polished silicon with a bevelled edge and the orientation notch
		const base = ctx.createRadialGradient(c - R * 0.3, c - R * 0.35, R * 0.1, c, c, R);
		base.addColorStop(0, "#1a1d21");
		base.addColorStop(1, "#0b0c0e");
		ctx.save();
		ctx.beginPath();
		ctx.arc(c, c, R, 0, Math.PI * 2);
		ctx.fillStyle = base;
		ctx.fill();
		ctx.clip();
		// sheen band across the whole wafer, following the tilt
		const ang = tilt * Math.PI * 2;
		const gx = Math.cos(ang) * R;
		const gy = Math.sin(ang) * R;
		const sheen = ctx.createLinearGradient(c - gx, c - gy, c + gx, c + gy);
		sheen.addColorStop(0, "rgba(255,255,255,0)");
		sheen.addColorStop(0.45, "rgba(255,255,255,0.05)");
		sheen.addColorStop(0.55, "rgba(255,255,255,0)");
		ctx.fillStyle = sheen;
		ctx.fillRect(0, 0, S, S);

		for (const d of dies) {
			const lit = probe >= d.order;
			if (!d.node) {
				ctx.fillStyle = "#101215";
				ctx.fillRect(d.x, d.y, dw, dh);
				continue;
			}
			if (d.node.l && lit) {
				// thickness rings from the centre, shifted by the tilt
				const dx = (d.x + dw / 2 - c) / R;
				const dy = (d.y + dh / 2 - c) / R;
				const ph = 0.1 + d.order * 0.3 + tilt + (dx * Math.cos(ang) + dy * Math.sin(ang)) * 0.42;
				// graphite dies; the film colour shows only inside the lamp's band
				const band = Math.max(0, 1 - Math.abs(dx * Math.cos(ang) + dy * Math.sin(ang) - 0.05) * 1.9);
				const [fr, fg, fb] = film(ph);
				const mixk = 0.22 + 0.78 * band * band;
				const r = 58 + (fr - 58) * mixk;
				const g = 64 + (fg - 64) * mixk;
				const b = 68 + (fb - 68) * mixk;
				const k = 0.6 + 0.4 * band;
				const grd = ctx.createLinearGradient(d.x, d.y, d.x + dw, d.y + dh);
				grd.addColorStop(0, `rgb(${(r * k * 0.95 + 14) | 0},${(g * k * 0.95 + 14) | 0},${(b * k * 0.95 + 14) | 0})`);
				grd.addColorStop(1, `rgb(${(r * k * 0.5) | 0},${(g * k * 0.5) | 0},${(b * k * 0.5) | 0})`);
				ctx.fillStyle = grd;
				ctx.fillRect(d.x, d.y, dw, dh);
				// the die's own floorplan, too small to read, enough to catch light
				if (dw > 9) {
					ctx.fillStyle = "rgba(0,0,0,0.14)";
					ctx.fillRect(d.x + dw * 0.08, d.y + dh * 0.47, dw * 0.84, Math.max(1, dh * 0.06));
				}
				ctx.fillStyle = "rgba(255,255,255,0.16)";
				ctx.fillRect(d.x, d.y, dw, 1);
			} else {
				ctx.fillStyle = lit ? "#16191c" : "#121417";
				ctx.fillRect(d.x, d.y, dw, dh);
				ctx.strokeStyle = "rgba(236,234,228,0.13)";
				ctx.lineWidth = 1;
				ctx.strokeRect(d.x + 0.5, d.y + 0.5, dw - 1, dh - 1);
			}
		}
		// reticle fields: every exposure printed a block of dies
		ctx.strokeStyle = "rgba(236,234,228,0.06)";
		ctx.lineWidth = 1;
		const step = Math.max(1, dies.length ? Math.round(R / (dw * 2.6)) : 1);
		for (let i = -step * 4; i <= step * 4; i++) {
			const x = c + i * (dw * 3 + Math.max(1.2, dw * 0.09) * 3) + 0.5;
			const y = c + i * (dh * 2 + Math.max(1.2, dw * 0.09) * 2) + 0.5;
			ctx.beginPath();
			ctx.moveTo(x, 0);
			ctx.lineTo(x, S);
			ctx.moveTo(0, y);
			ctx.lineTo(S, y);
			ctx.stroke();
		}
		ctx.restore();
		// edge bevel and notch
		ctx.beginPath();
		ctx.arc(c, c, R, 0, Math.PI * 2);
		ctx.strokeStyle = "rgba(236,234,228,0.22)";
		ctx.lineWidth = 1.2;
		ctx.stroke();
		ctx.beginPath();
		ctx.arc(c, c, R + 5, Math.PI * 0.62, Math.PI * 1.15);
		ctx.strokeStyle = "rgba(236,234,228,0.08)";
		ctx.lineWidth = 1;
		ctx.stroke();
		ctx.beginPath();
		ctx.arc(c, c + R, 7, Math.PI, 0);
		ctx.fillStyle = "#07080a";
		ctx.fill();
		// probe front while the map is being read
		if (probe < 1 && probe > 0) {
			ctx.beginPath();
			ctx.arc(c, c, probe * R, 0, Math.PI * 2);
			ctx.strokeStyle = "rgba(47,211,198,0.5)";
			ctx.lineWidth = 1;
			ctx.stroke();
		}
		if (hover) {
			ctx.strokeStyle = "#eceae4";
			ctx.lineWidth = 1.5;
			ctx.strokeRect(hover.x - 2, hover.y - 2, dw + 4, dh + 4);
			ctx.beginPath();
			const hx = hover.x + dw / 2;
			const hy = hover.y + dh / 2;
			ctx.moveTo(hx - dw, hy);
			ctx.lineTo(hx - dw * 0.75, hy);
			ctx.moveTo(hx + dw * 0.75, hy);
			ctx.lineTo(hx + dw, hy);
			ctx.moveTo(hx, hy - dh * 1.1);
			ctx.lineTo(hx, hy - dh * 0.85);
			ctx.moveTo(hx, hy + dh * 0.85);
			ctx.lineTo(hx, hy + dh * 1.1);
			ctx.stroke();
		}
	};

	const tick = (): void => {
		raf = 0;
		tilt += (tiltT - tilt) * 0.12;
		if (probing) {
			probe = Math.min(1, probe + 0.014);
			if (probe >= 1) probing = false;
		}
		draw();
		if (probing || Math.abs(tiltT - tilt) > 0.0005) raf = requestAnimationFrame(tick);
	};
	const kick = (): void => {
		if (!raf) raf = requestAnimationFrame(tick);
	};

	const show = (d: Die | null): void => {
		const rect = canvas.getBoundingClientRect();
		if (d !== hover) {
			hover = d;
			if (d?.node) {
				const b = tip.querySelector("b");
				const s = tip.querySelector("span");
				if (b) b.textContent = d.node.n;
				if (s) s.textContent = `${d.node.l ? labels.linked : labels.waiting} · ${labels.score} ${d.node.s.toFixed(2)}`;
				tip.hidden = false;
			} else tip.hidden = true;
		}
		if (d) {
			const flip = d.x + dw / 2 > rect.width * 0.62;
			tip.style.transform = flip ? "translate(calc(-100% - 14px), -50%)" : "translate(14px, -50%)";
			tip.style.left = `${d.x + (flip ? 0 : dw)}px`;
			tip.style.top = `${d.y + dh / 2}px`;
		}
		kick();
	};
	let userHover = false;
	let visible = false;
	const pick = (ev: PointerEvent): void => {
		const rect = canvas.getBoundingClientRect();
		const x = ev.clientX - rect.left;
		const y = ev.clientY - rect.top;
		userHover = true;
		if (!reduce) tiltT = 0.1 + (x / rect.width) * 0.35 + (y / rect.height) * 0.1;
		show(dies.find((q) => q.node && x >= q.x - 1 && x <= q.x + dw + 1 && y >= q.y - 1 && y <= q.y + dh + 1) ?? null);
	};
	canvas.addEventListener("pointermove", pick);
	canvas.addEventListener("pointerdown", pick);
	canvas.addEventListener("pointerleave", () => {
		userHover = false;
		show(null);
	});
	// left alone, the prober steps from die to die and reads each node aloud on the tip
	if (!reduce) {
		setInterval(() => {
			if (userHover || !visible || probe < 1) return;
			const live = dies.filter((d) => d.node);
			if (live.length) show(live[Math.floor(Math.random() * live.length)]);
		}, 1600);
	}

	const io = new IntersectionObserver(([e]) => {
		visible = !!e?.isIntersecting;
		if (!visible || seen) return;
		seen = true;
		if (!reduce) probing = true;
		kick();
	});
	io.observe(canvas);
	new ResizeObserver(() => {
		layout();
		kick();
	}).observe(canvas);

	return {
		setNodes(n: FabNode[]) {
			nodes = n;
			layout();
			kick();
		},
	};
}
