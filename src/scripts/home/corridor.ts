/**
 * The lithography corridor: a fab's yellow-light bay rendered by exact
 * ray-plane casting (floor, ceiling, walls, the airlock at the end), so every
 * edge is analytic and nothing is noisy. Amber is light here, never paint:
 * filtered strips in the ceiling, pools on the raised floor, haze in depth.
 * `progress` (0..1) dollies the camera toward the airlock and parts its doors;
 * at 1 the white bay beyond floods the frame.
 */
export interface Corridor {
	setProgress(p: number): void;
	destroy(): void;
}

const VS = `#version 300 es
in vec2 a;
void main() { gl_Position = vec4(a, 0.0, 1.0); }`;

const FS = `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform float uP;      // dolly + door progress
uniform vec2 uPtr;     // pointer, -1..1, eased
uniform float uIdle;   // 1 = gentle idle drift
out vec4 o;

const float W = 2.2;   // half width
const float H = 3.1;   // height
const float D = 22.0;  // distance to the airlock
const vec3 AMBER = vec3(1.0, 0.62, 0.12);
const vec3 CREAM = vec3(1.0, 0.92, 0.76);

float grid(float x, float period, float w) {
	float f = abs(fract(x / period + 0.5) - 0.5) * period;
	float aa = fwidth(x) * 1.2;
	return 1.0 - smoothstep(w - aa, w + aa, f);
}
float dots(vec2 p, float period, float r) {
	vec2 q = (fract(p / period) - 0.5) * period;
	float aa = fwidth(p.x) * 1.2;
	float d = length(q);
	// fade the perforation out where it would alias
	float vis = 1.0 - smoothstep(period * 0.25, period * 0.6, fwidth(p.x));
	return (1.0 - smoothstep(r - aa, r + aa, d)) * vis;
}
// light strips across the ceiling every 2.4m: a smooth periodic pool
float strips(float z, float sharp) {
	float c = 0.5 + 0.5 * cos(6.2831853 * (z + 1.2) / 2.4);
	return pow(c, sharp);
}

void main() {
	vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
	float open = smoothstep(0.52, 0.92, uP);
	float camZ = -uP * (D - 4.2) + uIdle * sin(uTime * 0.11) * 0.25;
	vec3 ro = vec3(0.35 + uPtr.x * 0.28, 1.55 + uPtr.y * 0.12, camZ);
	float yaw = -0.08 - uPtr.x * 0.05 + (1.0 - uP) * 0.04;
	float pitch = 0.035 + uPtr.y * 0.03;
	vec3 fw = normalize(vec3(sin(yaw), sin(pitch), -cos(yaw)));
	vec3 rt = normalize(cross(fw, vec3(0.0, 1.0, 0.0)));
	vec3 up = cross(rt, fw);
	vec3 rd = normalize(fw * 1.25 + rt * uv.x + up * uv.y);

	float t = 1e4;
	int id = 0;
	float tf = rd.y < 0.0 ? -ro.y / rd.y : 1e4;
	if (tf < t) { t = tf; id = 1; }
	float tc = rd.y > 0.0 ? (H - ro.y) / rd.y : 1e4;
	if (tc < t) { t = tc; id = 2; }
	float tw = rd.x > 0.0 ? (W - ro.x) / rd.x : (-W - ro.x) / rd.x;
	if (tw < t) { t = tw; id = rd.x > 0.0 ? 3 : 4; }
	float td = rd.z < 0.0 ? (-D - ro.z) / rd.z : 1e4;
	if (td < t) { t = td; id = 5; }
	vec3 p = ro + rd * t;

	vec3 col;
	float lightZ = strips(p.z, 3.0);
	if (id == 1) {
		// raised floor: 0.6m perforated tiles, glossy pools under the strips
		float seam = max(grid(p.x, 0.6, 0.008), grid(p.z, 0.6, 0.008));
		float perf = dots(p.xz, 0.075, 0.016);
		vec3 base = vec3(0.05, 0.034, 0.016);
		float pool = strips(p.z, 2.0) * (1.0 - smoothstep(0.0, W, abs(p.x)) * 0.6);
		float refl = strips(p.z, mix(80.0, 10.0, smoothstep(2.0, 18.0, t)));
		col = base * (0.5 + 1.2 * pool) + AMBER * 0.16 * pool;
		col *= 1.0 - seam * 0.5 - perf * 0.35;
		col += mix(AMBER, CREAM, 0.35) * refl * 0.75 * (1.0 - smoothstep(0.5, W, abs(p.x)) * 0.8);
	} else if (id == 2) {
		// ceiling: fan filter units, with a lit strip every 2.4m
		float frame = max(grid(p.x, 1.2, 0.025), grid(p.z, 1.2, 0.025));
		float perf = dots(p.xz, 0.06, 0.013);
		float lit = 1.0 - smoothstep(0.1, 0.16, abs(fract((p.z + 1.2) / 2.4 + 0.5) - 0.5) * 2.4);
		lit *= 1.0 - smoothstep(W - 0.35, W - 0.25, abs(p.x));
		col = vec3(0.045, 0.03, 0.015) * (0.4 + 0.9 * lightZ) + AMBER * 0.05 * lightZ;
		col *= 1.0 - frame * 0.6 - perf * 0.3;
		// portrait screens put the strips behind the copy: keep them quieter there
		col += CREAM * lit * mix(3.2, 1.3, step(uRes.x, uRes.y));
	} else if (id == 3 || id == 4) {
		// stainless wall panels; a long window into a lit bay on the right
		float seamV = grid(p.z, 1.2, 0.01);
		float seamH = max(grid(p.y - 1.0, 100.0, 0.008), grid(p.y - 2.45, 100.0, 0.008));
		float fall = mix(0.25, 1.0, smoothstep(0.0, H, p.y));
		col = vec3(0.06, 0.042, 0.022) * (0.3 + 1.3 * lightZ * fall) + AMBER * 0.1 * lightZ * fall;
		col *= 1.0 - (seamV + seamH) * 0.55;
		if (id == 3 && p.y > 1.05 && p.y < 2.35 && p.z < -3.0 && p.z > -D + 2.5) {
			float mull = grid(p.z, 3.6, 0.03);
			vec2 q = vec2(p.z * 0.6, p.y);
			// tools in the bay beyond the glass: soft silhouettes against amber light
			float tool = step(0.42, fract(sin(floor(q.x) * 12.9898) * 43758.5453)) *
				(1.0 - smoothstep(1.55, 1.6, p.y + 0.3 * fract(sin(floor(q.x) * 7.1) * 911.0)));
			vec3 bay = AMBER * (0.1 + 0.16 * strips(p.z * 0.7, 2.0)) * (0.4 + 0.6 * smoothstep(1.05, 2.35, p.y));
			bay = mix(bay, vec3(0.012, 0.008, 0.004), tool * 0.92);
			col = mix(bay, vec3(0.02, 0.015, 0.01), mull);
			// glass: a faint reflection of the ceiling strips
			col += CREAM * 0.05 * strips(p.z, 20.0);
		}
	} else {
		// the airlock: steel bulkhead, a framed glass door pair, the white bay behind
		float fx = abs(p.x);
		bool inFrame = fx < 1.05 && p.y < 2.35;
		col = vec3(0.05, 0.035, 0.018) * (1.0 - grid(p.x, 1.2, 0.01) * 0.5);
		if (inFrame) {
			float gap = 0.003 + open * 1.05;
			float frameEdge = max(1.0 - smoothstep(0.0, 0.04, 1.05 - fx), 1.0 - smoothstep(0.0, 0.04, 2.35 - p.y));
			if (fx < gap) {
				col = CREAM * 4.0;
			} else {
				// frosted glass leaves: the white beyond, diffused
				float through = 0.35 + 0.3 * smoothstep(1.05, 0.0, fx);
				col = mix(vec3(0.06, 0.045, 0.025), CREAM * 1.4, through * (0.18 + 0.82 * open));
				col += CREAM * 1.4 * exp(-(fx - gap) * 34.0);
				col *= 1.0 - frameEdge * 0.7;
			}
		}
		// interlock lamps over the door
		vec2 lp = vec2(fx - 0.38, p.y - 2.55);
		float lamp = 1.0 - smoothstep(0.035, 0.045, length(lp));
		vec3 lampCol = mix(AMBER * 3.0, vec3(0.2, 1.6, 0.7), step(0.5, open));
		col = mix(col, lampCol, lamp);
	}

	// amber haze in depth
	float fog = 1.0 - exp(-t * 0.06);
	col = mix(col, vec3(0.13, 0.068, 0.014), fog * 0.85);

	// bloom from the airlock seam, measured in screen space
	vec3 dc = vec3(0.0, 1.2, -D) - ro;
	float dz = dot(dc, fw);
	vec2 sc = vec2(dot(dc, rt), dot(dc, up)) / max(dz, 0.01) * 1.25;
	vec2 dv = uv - sc;
	float doorH = 1.2 / max(dz, 0.01) * 1.25;
	float sx = doorH * (0.06 + open * 0.9);
	float sy = doorH * (0.9 + open * 0.6);
	float bloom = exp(-(dv.x * dv.x) / (sx * sx) - (dv.y * dv.y) / (sy * sy));
	col += CREAM * bloom * (0.12 + 1.4 * open);

	// pass through: the white bay floods the frame
	float white = smoothstep(0.86, 1.0, uP);
	col = mix(col, vec3(4.0), white);

	// filmic tone, vignette
	col = col * (2.51 * col + 0.03) / (col * (2.43 * col + 0.59) + 0.14);
	float vig = 1.0 - 0.45 * dot(uv * vec2(0.8, 1.0), uv * vec2(0.8, 1.0));
	col *= mix(vig, 1.0, white);
	o = vec4(pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.2)), 1.0);
}`;

export function corridor(
	canvas: HTMLCanvasElement,
	opts: { still?: boolean; pointerTarget?: HTMLElement; progress?: number } = {},
): Corridor | null {
	const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance" });
	if (!gl) return null;
	const sh = (type: number, src: string): WebGLShader | null => {
		const s = gl.createShader(type);
		if (!s) return null;
		gl.shaderSource(s, src);
		gl.compileShader(s);
		if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
			console.warn("[corridor]", gl.getShaderInfoLog(s));
			return null;
		}
		return s;
	};
	const vs = sh(gl.VERTEX_SHADER, VS);
	const fs = sh(gl.FRAGMENT_SHADER, FS);
	if (!vs || !fs) return null;
	const prog = gl.createProgram()!;
	gl.attachShader(prog, vs);
	gl.attachShader(prog, fs);
	gl.linkProgram(prog);
	if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
	gl.useProgram(prog);
	const buf = gl.createBuffer();
	gl.bindBuffer(gl.ARRAY_BUFFER, buf);
	gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
	const loc = gl.getAttribLocation(prog, "a");
	gl.enableVertexAttribArray(loc);
	gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
	const u = (n: string) => gl.getUniformLocation(prog, n);
	const uRes = u("uRes");
	const uTime = u("uTime");
	const uP = u("uP");
	const uPtr = u("uPtr");
	const uIdle = u("uIdle");

	// adaptive resolution: start sharp, step down if frames run long
	let scale = Math.min(devicePixelRatio || 1, 2);
	const resize = (): void => {
		canvas.width = Math.max(2, Math.round(canvas.clientWidth * scale));
		canvas.height = Math.max(2, Math.round(canvas.clientHeight * scale));
		gl.viewport(0, 0, canvas.width, canvas.height);
		gl.uniform2f(uRes, canvas.width, canvas.height);
	};
	resize();
	const ro = new ResizeObserver(resize);
	ro.observe(canvas);

	const ptr = { x: 0, y: 0, tx: 0, ty: 0 };
	const target = opts.pointerTarget ?? canvas;
	const onMove = (e: PointerEvent): void => {
		if (e.pointerType === "touch") return;
		const r = target.getBoundingClientRect();
		ptr.tx = ((e.clientX - r.left) / r.width) * 2 - 1;
		ptr.ty = -(((e.clientY - r.top) / r.height) * 2 - 1);
	};
	const onLeave = (): void => {
		ptr.tx = 0;
		ptr.ty = 0;
	};
	target.addEventListener("pointermove", onMove, { passive: true });
	target.addEventListener("pointerleave", onLeave);

	let progress = opts.progress ?? 0;
	let shown = progress;
	let raf = 0;
	let visible = true;
	let last = performance.now();
	let slow = 0;
	const t0 = performance.now();
	const frame = (now: number): void => {
		raf = 0;
		const dt = Math.min(0.1, (now - last) / 1000);
		last = now;
		// frame-time governor: a few slow frames in a row costs one step of resolution
		if (!opts.still) {
			slow = dt > 0.034 ? slow + 1 : Math.max(0, slow - 1);
			if (slow > 8 && scale > 0.6) {
				scale = Math.max(0.6, scale * 0.8);
				slow = 0;
				resize();
			}
		}
		const k = Math.min(1, dt * 6);
		ptr.x += (ptr.tx - ptr.x) * k;
		ptr.y += (ptr.ty - ptr.y) * k;
		shown += (progress - shown) * Math.min(1, dt * 10);
		gl.uniform1f(uTime, (now - t0) / 1000);
		gl.uniform1f(uP, shown);
		gl.uniform2f(uPtr, ptr.x, ptr.y);
		gl.uniform1f(uIdle, opts.still ? 0 : 1);
		gl.drawArrays(gl.TRIANGLES, 0, 3);
		if (!opts.still && visible && !document.hidden) raf = requestAnimationFrame(frame);
	};
	const kick = (): void => {
		if (!raf && (visible || opts.still)) {
			last = performance.now();
			raf = requestAnimationFrame(frame);
		}
	};
	const io = new IntersectionObserver(([e]) => {
		visible = e.isIntersecting;
		if (visible) kick();
	});
	io.observe(canvas);
	document.addEventListener("visibilitychange", kick);
	kick();

	return {
		setProgress(p: number) {
			progress = p;
			if (opts.still) shown = p;
			kick();
		},
		destroy() {
			cancelAnimationFrame(raf);
			ro.disconnect();
			io.disconnect();
			document.removeEventListener("visibilitychange", kick);
			target.removeEventListener("pointermove", onMove);
			target.removeEventListener("pointerleave", onLeave);
		},
	};
}
