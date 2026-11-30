/**
 * The fab floor: every registered Aleph compute node drawn as a tool
 * footprint in a bay, with overhead transport pods carrying work along the
 * aisles and docking at linked tools. Linked nodes carry a lit lamp; nodes
 * waiting to link are drawn as empty outlines. Pointing at a footprint reads
 * the node's registered name, status and score.
 */
import type { FabNode } from "../../lib/network.ts";

interface Tool {
	x: number;
	y: number;
	node: FabNode;
}
interface Pod {
	aisle: number;
	x: number;
	v: number;
	dock: number;
	dockT: number;
}

const hashName = (s: string): number => {
	let h = 2166136261;
	for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
	return h >>> 0;
};

export function floor(
	canvas: HTMLCanvasElement,
	tip: HTMLElement,
	labels: { linked: string; waiting: string; score: string },
	reduce: boolean,
): { setNodes(nodes: FabNode[]): void } {
	const ctx = canvas.getContext("2d");
	let nodes: FabNode[] = [];
	let tools: Tool[] = [];
	let aisles: number[] = [];
	let pods: Pod[] = [];
	let fw = 14;
	let fh = 10;
	let w = 0;
	let h = 0;
	let hover: Tool | null = null;
	let raf = 0;
	let visible = false;
	let last = performance.now();

	const layout = (): void => {
		const dpr = Math.min(devicePixelRatio || 1, 2);
		w = canvas.clientWidth;
		h = canvas.clientHeight;
		canvas.width = Math.round(w * dpr);
		canvas.height = Math.round(h * dpr);
		ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
		tools = [];
		aisles = [];
		const n = nodes.length;
		if (!n) return;
		const pad = 22;
		// shrink the footprint until every node fits: two tool rows per bay, one aisle between bays
		for (fw = 30; fw >= 5; fw -= 1) {
			fh = Math.round(fw * 0.7);
			const gx = Math.max(3, Math.round(fw * 0.35));
			const cols = Math.floor((w - pad * 2 + gx) / (fw + gx));
			const rowsNeeded = Math.ceil(n / cols);
			const bays = Math.ceil(rowsNeeded / 2);
			const aisleH = fh * 1.6;
			const height = bays * (fh * 2 + 4) + (bays - 1) * aisleH;
			if (height <= h - pad * 2) {
				const left = (w - (cols * (fw + gx) - gx)) / 2;
				const top = (h - height) / 2;
				const sorted = [...nodes].sort((a, b) => hashName(a.n) - hashName(b.n));
				sorted.forEach((node, i) => {
					const row = Math.floor(i / cols);
					const col = i % cols;
					const bay = Math.floor(row / 2);
					const y = top + bay * (fh * 2 + 4 + aisleH) + (row % 2) * (fh + 4);
					tools.push({ x: left + col * (fw + gx), y, node });
				});
				for (let b = 0; b < bays - 1; b++) aisles.push(top + b * (fh * 2 + 4 + aisleH) + fh * 2 + 4 + aisleH / 2);
				break;
			}
		}
		if (!pods.length || pods.some((p) => p.aisle >= aisles.length)) {
			pods = Array.from({ length: Math.max(4, aisles.length * 2) }, (_, i) => ({
				aisle: i % Math.max(1, aisles.length),
				x: Math.random() * w,
				v: (i % 2 ? -1 : 1) * (28 + Math.random() * 40),
				dock: -1,
				dockT: 0,
			}));
		}
	};

	const linkedNear = (aisle: number, x: number): number => {
		const y = aisles[aisle];
		let best = -1;
		let bd = 1e9;
		tools.forEach((t, i) => {
			if (!t.node.l) return;
			const d = Math.abs(t.x + fw / 2 - x) + Math.abs(t.y - y) * 0.2;
			if (d < bd && Math.abs(t.y - y) < fh * 3) {
				bd = d;
				best = i;
			}
		});
		return bd < fw ? best : -1;
	};

	const draw = (dt: number): void => {
		if (!ctx) return;
		ctx.clearRect(0, 0, w, h);
		// aisles: overhead transport rails
		ctx.strokeStyle = "rgba(255,176,0,0.22)";
		ctx.lineWidth = 1;
		ctx.setLineDash([2, 5]);
		for (const y of aisles) {
			ctx.beginPath();
			ctx.moveTo(12, y + 0.5);
			ctx.lineTo(w - 12, y + 0.5);
			ctx.stroke();
		}
		ctx.setLineDash([]);
		// tools
		const now = performance.now();
		const glowing = new Set(pods.filter((p) => p.dock >= 0).map((p) => p.dock));
		tools.forEach((t, i) => {
			if (t.node.l) {
				ctx.fillStyle = glowing.has(i) ? "#3b3524" : "#24261f";
				ctx.fillRect(t.x, t.y, fw, fh);
				ctx.strokeStyle = "#3b3f37";
				ctx.strokeRect(t.x + 0.5, t.y + 0.5, fw - 1, fh - 1);
				const flick = 0.75 + 0.25 * Math.sin(now / 900 + i * 1.7);
				ctx.fillStyle = glowing.has(i) ? "#ffd166" : `rgba(255,176,0,${(0.55 + 0.4 * t.node.s) * flick})`;
				const r = Math.max(1.2, fw * 0.11);
				ctx.beginPath();
				ctx.arc(t.x + fw - r - 2, t.y + r + 2, r, 0, Math.PI * 2);
				ctx.fill();
			} else {
				ctx.strokeStyle = "rgba(162,167,157,0.32)";
				ctx.strokeRect(t.x + 0.5, t.y + 0.5, fw - 1, fh - 1);
			}
		});
		// pods ride the rails and dock at linked tools: workloads landing on nodes
		for (const p of pods) {
			if (!aisles.length) break;
			const y = aisles[p.aisle];
			if (p.dock >= 0) {
				p.dockT -= dt;
				if (p.dockT <= 0) p.dock = -1;
			} else {
				p.x += p.v * dt;
				if (p.x > w - 10) p.x = 10;
				if (p.x < 10) p.x = w - 10;
				if (Math.random() < dt * 0.35) {
					const d = linkedNear(p.aisle, p.x);
					if (d >= 0) {
						p.dock = d;
						p.dockT = 1.2 + Math.random();
					}
				}
			}
			ctx.fillStyle = "#ffb000";
			ctx.fillRect(p.x - 4, y - 3, 8, 6);
			if (p.dock >= 0) {
				const t = tools[p.dock];
				ctx.strokeStyle = "rgba(255,176,0,0.7)";
				ctx.beginPath();
				ctx.moveTo(p.x + 0.5, y);
				ctx.lineTo(t.x + fw / 2 + 0.5, t.y + (t.y < y ? fh : 0));
				ctx.stroke();
			}
		}
		if (hover) {
			ctx.strokeStyle = "#ffb000";
			ctx.lineWidth = 1.5;
			ctx.strokeRect(hover.x - 2, hover.y - 2, fw + 4, fh + 4);
		}
	};

	const loop = (now: number): void => {
		raf = 0;
		const dt = Math.min(0.05, (now - last) / 1000);
		last = now;
		draw(dt);
		if (visible && !reduce && !document.hidden) raf = requestAnimationFrame(loop);
	};
	const kick = (): void => {
		if (reduce) {
			draw(0);
			return;
		}
		if (!raf && visible) {
			last = performance.now();
			raf = requestAnimationFrame(loop);
		}
	};

	canvas.addEventListener("pointermove", (e) => {
		const r = canvas.getBoundingClientRect();
		const x = e.clientX - r.left;
		const y = e.clientY - r.top;
		hover =
			tools.find((t) => x >= t.x - 2 && x <= t.x + fw + 2 && y >= t.y - 2 && y <= t.y + fh + 2) ?? null;
		if (hover) {
			tip.hidden = false;
			tip.style.left = `${hover.x + fw / 2}px`;
			tip.style.top = `${hover.y}px`;
			const b = tip.querySelector("b");
			const s = tip.querySelector("span");
			if (b) b.textContent = hover.node.n;
			if (s)
				s.textContent = `${hover.node.l ? labels.linked : labels.waiting} · ${labels.score} ${hover.node.s.toFixed(2)}`;
		} else tip.hidden = true;
		if (reduce) draw(0);
	});
	canvas.addEventListener("pointerleave", () => {
		hover = null;
		tip.hidden = true;
		if (reduce) draw(0);
	});

	new ResizeObserver(() => {
		layout();
		kick();
		if (reduce) draw(0);
	}).observe(canvas);
	new IntersectionObserver(([e]) => {
		visible = e.isIntersecting;
		kick();
	}).observe(canvas);
	document.addEventListener("visibilitychange", kick);

	return {
		setNodes(next: FabNode[]) {
			nodes = next;
			layout();
			kick();
			if (reduce) draw(0);
		},
	};
}
