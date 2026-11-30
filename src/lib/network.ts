/**
 * Build-time snapshot of the Aleph Cloud compute network (CRNs), from the
 * corechannel aggregate. The page re-reads it at runtime; the snapshot is what
 * a visitor without JavaScript, or with a slow network, sees first.
 *
 * Unlike prices, a missing snapshot does not fail the build: the network view
 * hides its counts until the runtime read lands.
 */
export const CORECHANNEL_URL =
	"https://api2.aleph.im/api/v0/aggregates/0xa1B3bb7d2332383D96b7796B908fB7f7F3c2Be10.json?keys=corechannel";

export interface FabNode {
	/** node name as its operator registered it */
	n: string;
	/** 1 when linked to a core channel node, 0 while waiting */
	l: 0 | 1;
	/** Aleph performance score, 0..1, two decimals */
	s: number;
}

export interface NetworkSnapshot {
	total: number;
	linked: number;
	nodes: FabNode[];
}

interface Corechannel {
	data?: { corechannel?: { resource_nodes?: Array<{ name?: string; status?: string; score?: number }> } };
}

export const parseNodes = (json: Corechannel): NetworkSnapshot => {
	const nodes: FabNode[] = (json.data?.corechannel?.resource_nodes ?? [])
		.filter((r) => r && typeof r.name === "string")
		.map((r) => ({
			n: (r.name ?? "").trim().slice(0, 40) || "unnamed",
			l: r.status === "linked" ? 1 : 0,
			s: Math.round(Math.max(0, Math.min(1, r.score ?? 0)) * 100) / 100,
		}));
	return { total: nodes.length, linked: nodes.filter((x) => x.l).length, nodes };
};

let pending: Promise<NetworkSnapshot | null> | undefined;

export function loadNetwork(): Promise<NetworkSnapshot | null> {
	pending ??= (async () => {
		const ctl = new AbortController();
		const timer = setTimeout(() => ctl.abort(), 15000);
		try {
			const res = await fetch(CORECHANNEL_URL, { signal: ctl.signal });
			const snap = parseNodes((await res.json()) as Corechannel);
			return snap.total > 10 ? snap : null;
		} catch {
			console.warn("[network] corechannel aggregate unreachable; the network view will hydrate at runtime");
			return null;
		} finally {
			clearTimeout(timer);
		}
	})();
	return pending;
}
