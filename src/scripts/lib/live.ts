/**
 * Runtime reads of the live network, shared by every script on a page so a
 * page fetches each source at most once. Each read times out rather than hang
 * an animation waiting on it, and resolves null when the source is unreachable.
 */
import { CORECHANNEL_URL, parseNodes, type NetworkSnapshot } from "../../lib/network.ts";
import { VPROGRAM_URL, parseAttestation, type Attestation } from "../../lib/attestation.ts";

const getJson = async (url: string, timeoutMs: number): Promise<unknown> => {
	const ctl = new AbortController();
	const timer = setTimeout(() => ctl.abort(), timeoutMs);
	try {
		const res = await fetch(url, { signal: ctl.signal });
		if (!res.ok) throw new Error(String(res.status));
		return await res.json();
	} finally {
		clearTimeout(timer);
	}
};

let net: Promise<NetworkSnapshot | null> | undefined;
export const fetchNetwork = (): Promise<NetworkSnapshot | null> =>
	(net ??= getJson(CORECHANNEL_URL, 6000)
		.then((j) => {
			const s = parseNodes(j as Parameters<typeof parseNodes>[0]);
			return s.total > 10 ? s : null;
		})
		.catch(() => null));

let att: Promise<Attestation | null> | undefined;
export const fetchAttestation = (): Promise<Attestation | null> =>
	(att ??= getJson(VPROGRAM_URL, 6000)
		.then((j) => parseAttestation(j as Parameters<typeof parseAttestation>[0]))
		.catch(() => null));
