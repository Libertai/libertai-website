/**
 * The confidential deployment the site shows in its airlock sequence: the
 * Aleph V-PROGRAM message that publishes the SEV-SNP launch measurement
 * clients check before sending a token. Read at build time and again at
 * runtime; the fallback is the deployment documented at launch (2026-10-12),
 * so the page never shows a value that was not published on Aleph.
 */
export const VPROGRAM_HASH = "78c1ca196dc9c7f4b90bf3d25cd34d282ffcd6ce6b0d5d15be28be20da7cd974";
export const VPROGRAM_URL = `https://api2.aleph.im/api/v0/messages.json?hashes=${VPROGRAM_HASH}`;
export const EXPLORER_URL = `https://explorer.aleph.cloud/address/ETH/0x238224C744F4b90b4494516e074D2676ECfC6803/message/V-PROGRAM/${VPROGRAM_HASH}`;
export const VERIFYING_URL = "https://github.com/Libertai/confidential-inference/blob/main/VERIFYING.md";

export interface Attestation {
	model: string;
	/** SHA-384 launch digest for the CPU the deployment runs on today */
	measurement: string;
	vcpu: string;
	gpuArch: string;
	gpuMode: string;
	/** Ethereum block that confirmed the message, when known */
	ethHeight: number | null;
	itemHash: string;
}

export const FALLBACK: Attestation = {
	model: "qwen3.8-27b-tee",
	measurement:
		"7b064b8e895d5daf89f19671b46faaf852b7954aed022345a987cedc4aed858a96e3ecaddbd07d8ce7df98ffe8cb701f",
	vcpu: "EPYC-Genoa",
	gpuArch: "hopper",
	gpuMode: "cc",
	ethHeight: 26176771,
	itemHash: VPROGRAM_HASH,
};

interface VMessage {
	messages?: Array<{
		item_hash?: string;
		confirmations?: Array<{ chain?: string; height?: number }>;
		content?: {
			metadata?: { name?: string };
			gpu?: { arch?: string; mode?: string };
			verification?: {
				measurements?: Array<{ registers?: { launch?: string }; vcpu_type?: string }>;
			};
		};
	}>;
}

export const parseAttestation = (json: VMessage): Attestation | null => {
	const m = json.messages?.[0];
	const meas = m?.content?.verification?.measurements ?? [];
	// the deployment's current host is EPYC-Genoa; prefer it, else the first published
	const pick = meas.find((x) => x.vcpu_type === "EPYC-Genoa") ?? meas[0];
	const launch = pick?.registers?.launch;
	if (!m || !launch || !/^[0-9a-f]{96}$/.test(launch)) return null;
	return {
		model: m.content?.metadata?.name ?? FALLBACK.model,
		measurement: launch,
		vcpu: pick?.vcpu_type ?? FALLBACK.vcpu,
		gpuArch: m.content?.gpu?.arch ?? FALLBACK.gpuArch,
		gpuMode: m.content?.gpu?.mode ?? FALLBACK.gpuMode,
		ethHeight: m.confirmations?.find((c) => c.chain === "ETH")?.height ?? null,
		itemHash: m.item_hash ?? VPROGRAM_HASH,
	};
};

let pending: Promise<Attestation> | undefined;

export function loadAttestation(): Promise<Attestation> {
	pending ??= (async () => {
		const ctl = new AbortController();
		const timer = setTimeout(() => ctl.abort(), 15000);
		try {
			const res = await fetch(VPROGRAM_URL, { signal: ctl.signal });
			return parseAttestation((await res.json()) as VMessage) ?? FALLBACK;
		} catch {
			console.warn("[attestation] V-PROGRAM message unreachable; using the documented launch deployment");
			return FALLBACK;
		} finally {
			clearTimeout(timer);
		}
	})();
	return pending;
}
