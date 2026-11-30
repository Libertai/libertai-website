/**
 * The network as a slowly turning sphere of points: one point per registered
 * Aleph Cloud compute node, linked ones lit in the accent family, waiting ones
 * grey. Points are spread on a Fibonacci lattice (the layout is abstract, not
 * geographic). Pointing at one names it; dragging spins the sphere.
 */
import type { FabNode } from "../../lib/network.ts";

interface Labels {
	linked: string;
	waiting: string;
	score: string;
}

export function globe(canvas: HTMLCanvasElement, tip: HTMLElement, labels: Labels, reduce: boolean) {
	const ctx = canvas.getContext("2d");
	let nodes: FabNode[] = [];
	let pts: { x: number; y: number; z: number; hue: number }[] = [];
	let w = 0;
	let h = 0;
	let dpr = 1;
	let yaw = 0.6;
	let vel = 0;
	const tilt = -0.32;
	let hover = -1;
	let pointer: { x: number; y: number } | null = null;
	let drag: { x: number; yaw: number } | null = null;
	let visible = false;
	let raf = 0;
	let last = performance.now();
	const pulses: { i: number; t: number }[] = [];

	const lattice = (n: number): void => {
		const ga = Math.PI * (3 - Math.sqrt(5));
		pts = Array.from({ length: n }, (_, i) => {
			const y = 1 - (i / Math.max(1, n - 1)) * 2;
			const r = Math.sqrt(1 - y * y);
			const th = ga * i;
			return { x: Math.cos(th) * r, y, z: Math.sin(th) * r, hue: (Math.sin(i * 12.9898) * 43758.5453) % 1 };
		});
	};

	// faint graticule for depth
	const rings: [number, number, number][][] = [];
	for (let k = -2; k <= 2; k++) {
		const lat = (k / 3) * (Math.PI / 2);
		const ring: [number, number, number][] = [];
		for (let a = 0; a <= 72; a++) {
			const th = (a / 72) * Math.PI * 2;
			ring.push([Math.cos(th) * Math.cos(lat), Math.sin(lat), Math.sin(th) * Math.cos(lat)]);
		}
		rings.push(ring);
	}
	for (let m = 0; m < 6; m++) {
		const lon = (m / 6) * Math.PI;
		const ring: [number, number, number][] = [];
		for (let a = 0; a <= 72; a++) {
			const th = (a / 72) * Math.PI * 2;
			ring.push([Math.cos(th) * Math.cos(lon), Math.sin(th), Math.cos(th) * Math.sin(lon)]);
		}
		rings.push(ring);
	}

	const resize = (): void => {
		const r = canvas.getBoundingClientRect();
		if (!r.width) return;
		dpr = Math.min(window.devicePixelRatio || 1, 2);
		w = r.width;
		h = r.height;
		canvas.width = Math.round(w * dpr);
		canvas.height = Math.round(h * dpr);
		draw();
	};

	const project = (x: number, y: number, z: number): [number, number, number] => {
		// yaw around Y, then tilt around X
		const cy = Math.cos(yaw);
		const sy = Math.sin(yaw);
		const x1 = x * cy + z * sy;
		const z1 = -x * sy + z * cy;
		const ct = Math.cos(tilt);
		const st = Math.sin(tilt);
		const y2 = y * ct - z1 * st;
		const z2 = y * st + z1 * ct;
		const R = Math.min(w, h) * 0.42;
		return [w / 2 + x1 * R, h / 2 - y2 * R, z2];
	};

	let screen: { sx: number; sy: number; z: number }[] = [];

	function draw(): void {
		if (!ctx || !w) return;
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		ctx.clearRect(0, 0, w, h);
		const R = Math.min(w, h) * 0.42;
		const cx = w / 2;
		const cy = h / 2;

		// atmosphere
		const g = ctx.createRadialGradient(cx, cy, R * 0.6, cx, cy, R * 1.35);
		g.addColorStop(0, "rgba(124,92,255,0.10)");
		g.addColorStop(0.55, "rgba(124,92,255,0.05)");
		g.addColorStop(1, "rgba(124,92,255,0)");
		ctx.fillStyle = g;
		ctx.fillRect(0, 0, w, h);
		const body = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.45, R * 0.1, cx, cy, R);
		body.addColorStop(0, "rgba(255,255,255,0.045)");
		body.addColorStop(1, "rgba(255,255,255,0.008)");
		ctx.fillStyle = body;
		ctx.beginPath();
		ctx.arc(cx, cy, R, 0, Math.PI * 2);
		ctx.fill();
		ctx.strokeStyle = "rgba(255,255,255,0.10)";
		ctx.lineWidth = 1;
		ctx.stroke();

		// graticule, front half only
		ctx.lineWidth = 1;
		for (const ring of rings) {
			ctx.beginPath();
			let pen = false;
			for (const [x, y, z] of ring) {
				const [sx, sy, sz] = project(x, y, z);
				if (sz > 0) {
					if (pen) ctx.lineTo(sx, sy);
					else ctx.moveTo(sx, sy);
					pen = true;
				} else pen = false;
			}
			ctx.strokeStyle = "rgba(255,255,255,0.05)";
			ctx.stroke();
		}

		// nodes, back to front
		screen = pts.map((p) => {
			const [sx, sy, z] = project(p.x, p.y, p.z);
			return { sx, sy, z };
		});
		const order = screen.map((_, i) => i).sort((a, b) => screen[a].z - screen[b].z);
		for (const i of order) {
			const s = screen[i];
			const n = nodes[i];
			if (!n) continue;
			const front = s.z > 0;
			const depth = (s.z + 1) / 2;
			const size = (front ? 1.5 : 1) + depth * 1.6;
			if (n.l) {
				const hue = pts[i].hue < 0 ? -pts[i].hue : pts[i].hue;
				const r = Math.round(124 + (255 - 124) * hue * 0.8);
				const gg = Math.round(92 + (122 - 92) * hue);
				const b = Math.round(255 - (255 - 217) * hue);
				const a = front ? 0.5 + depth * 0.5 : 0.12 + depth * 0.12;
				ctx.fillStyle = `rgba(${r},${gg},${b},${a.toFixed(3)})`;
			} else {
				ctx.fillStyle = front ? `rgba(150,150,162,${(0.25 + depth * 0.35).toFixed(3)})` : "rgba(150,150,162,0.07)";
			}
			ctx.beginPath();
			ctx.arc(s.sx, s.sy, size, 0, Math.PI * 2);
			ctx.fill();
		}

		// pulses on random linked nodes
		const now = performance.now();
		for (const p of pulses) {
			const s = screen[p.i];
			if (!s || s.z <= 0) continue;
			const k = (now - p.t) / 1600;
			if (k > 1) continue;
			ctx.strokeStyle = `rgba(185,168,255,${(0.7 * (1 - k)).toFixed(3)})`;
			ctx.lineWidth = 1;
			ctx.beginPath();
			ctx.arc(s.sx, s.sy, 3 + k * 16, 0, Math.PI * 2);
			ctx.stroke();
		}

		if (hover >= 0 && screen[hover]) {
			const s = screen[hover];
			ctx.strokeStyle = "rgba(245,245,247,0.95)";
			ctx.lineWidth = 1.5;
			ctx.beginPath();
			ctx.arc(s.sx, s.sy, 7, 0, Math.PI * 2);
			ctx.stroke();
		}
	}

	const pick = (): void => {
		if (!pointer || drag) {
			hover = -1;
			tip.hidden = true;
			return;
		}
		let best = -1;
		let bd = 14 * 14;
		screen.forEach((s, i) => {
			if (s.z <= 0.05) return;
			const d = (s.sx - pointer!.x) ** 2 + (s.sy - pointer!.y) ** 2;
			if (d < bd) {
				bd = d;
				best = i;
			}
		});
		hover = best;
		const n = nodes[best];
		if (!n) {
			tip.hidden = true;
			return;
		}
		const s = screen[best];
		tip.hidden = false;
		tip.querySelector("b")!.textContent = n.n;
		tip.querySelector("span")!.textContent = `${n.l ? labels.linked : labels.waiting} · ${labels.score} ${n.s.toFixed(2)}`;
		const off = canvas.getBoundingClientRect();
		const host = (tip.offsetParent as HTMLElement | null)?.getBoundingClientRect() ?? off;
		tip.style.left = `${s.sx + off.left - host.left}px`;
		tip.style.top = `${s.sy + off.top - host.top}px`;
	};

	const frame = (now: number): void => {
		raf = 0;
		if (!visible || document.hidden) return;
		const dt = Math.min(0.05, (now - last) / 1000);
		last = now;
		if (!drag) {
			const base = hover >= 0 ? 0.015 : 0.09;
			vel += (base - vel) * (1 - Math.exp(-dt * 2));
			yaw += vel * dt;
		}
		if (Math.random() < dt * 2.4 && nodes.length) {
			const i = (Math.random() * nodes.length) | 0;
			if (nodes[i]?.l) pulses.push({ i, t: now });
			while (pulses.length > 12) pulses.shift();
		}
		draw();
		pick();
		raf = requestAnimationFrame(frame);
	};
	const start = (): void => {
		if (raf || reduce) return;
		last = performance.now();
		raf = requestAnimationFrame(frame);
	};

	canvas.addEventListener("pointermove", (e) => {
		const r = canvas.getBoundingClientRect();
		pointer = { x: e.clientX - r.left, y: e.clientY - r.top };
		if (drag) {
			const dyaw = ((pointer.x - drag.x) / Math.max(1, w)) * 3.2;
			yaw = drag.yaw + dyaw;
		}
		if (reduce || !raf) {
			draw();
			pick();
		}
	});
	canvas.addEventListener("pointerleave", () => {
		pointer = null;
		drag = null;
		pick();
		draw();
	});
	canvas.addEventListener("pointerdown", (e) => {
		if (e.pointerType === "touch") return;
		drag = { x: e.clientX - canvas.getBoundingClientRect().left, yaw };
		canvas.setPointerCapture(e.pointerId);
	});
	canvas.addEventListener("pointerup", () => {
		drag = null;
	});

	new ResizeObserver(resize).observe(canvas);
	new IntersectionObserver(([e]) => {
		visible = e.isIntersecting;
		if (visible) start();
	}).observe(canvas);
	document.addEventListener("visibilitychange", () => {
		if (!document.hidden && visible) start();
	});

	return {
		setNodes(next: FabNode[]) {
			// linked nodes first so they spread evenly across the lattice
			nodes = [...next].sort((a, b) => b.l - a.l || a.n.localeCompare(b.n));
			// interleave so linked and waiting mix over the sphere
			const on = nodes.filter((n) => n.l);
			const off = nodes.filter((n) => !n.l);
			const mixed: FabNode[] = [];
			const ratio = off.length / Math.max(1, nodes.length);
			let a = 0;
			let b = 0;
			for (let i = 0; i < nodes.length; i++) {
				const wantOff = b < off.length && (a >= on.length || (b + 1) / (i + 1) <= ratio + 1e-9);
				mixed.push(wantOff ? off[b++] : on[a++]);
			}
			nodes = mixed;
			lattice(nodes.length);
			draw();
		},
	};
}
