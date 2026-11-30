/**
 * The catalog bin map. A wafer prober steps die by die in a serpentine,
 * marking each tested die with its bin; pointing at a model in the legend
 * (or the flagship plate) lights that model's dies.
 */
export function wafer(svg: SVGSVGElement, reduce: boolean): void {
	const dies = [...svg.querySelectorAll<SVGRectElement>(".wf-die")];
	const probe = svg.querySelector<SVGGElement>("#wfProbe");
	if (!dies.length) return;

	// serpentine order: row by row, alternating direction like a prober
	const rows = new Map<number, SVGRectElement[]>();
	for (const d of dies) {
		const y = Math.round(Number(d.getAttribute("y")));
		if (!rows.has(y)) rows.set(y, []);
		rows.get(y)!.push(d);
	}
	const order: SVGRectElement[] = [];
	[...rows.keys()]
		.sort((a, b) => a - b)
		.forEach((y, i) => {
			const row = rows.get(y)!.sort((a, b) => Number(a.getAttribute("x")) - Number(b.getAttribute("x")));
			order.push(...(i % 2 ? row.reverse() : row));
		});

	const centre = (d: SVGRectElement): [number, number] => [
		Number(d.getAttribute("x")) + Number(d.getAttribute("width")) / 2,
		Number(d.getAttribute("y")) + Number(d.getAttribute("height")) / 2,
	];

	if (reduce) {
		dies.forEach((d) => d.classList.add("t"));
		if (probe) probe.style.display = "none";
	} else {
		let i = 0;
		let timer = 0;
		let visible = false;
		const tick = (): void => {
			timer = 0;
			if (!visible) return;
			if (i < order.length) {
				const d = order[i++];
				d.classList.add("t");
				const [x, y] = centre(d);
				probe?.setAttribute("transform", `translate(${x} ${y})`);
				timer = window.setTimeout(tick, 42);
			} else {
				timer = window.setTimeout(() => {
					dies.forEach((d) => d.classList.remove("t"));
					i = 0;
					tick();
				}, 2600);
			}
		};
		new IntersectionObserver(([e]) => {
			visible = e.isIntersecting;
			if (visible && !timer) tick();
		}).observe(svg);
	}

	const light = (bin: string | null): void => {
		svg.classList.toggle("focus", bin !== null);
		for (const d of dies) d.classList.toggle("hl", bin !== null && d.dataset.b === bin);
	};
	for (const el of document.querySelectorAll<HTMLElement>("[data-bin-hover]")) {
		const bin = el.dataset.binHover ?? null;
		el.addEventListener("pointerenter", () => light(bin));
		el.addEventListener("pointerleave", () => light(null));
		el.addEventListener("focus", () => light(bin));
		el.addEventListener("blur", () => light(null));
	}
}
