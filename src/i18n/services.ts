/**
 * Every user-facing string on the companies page, in both languages. The page
 * component renders one structure from whichever table it is handed, so the
 * English and French pages cannot drift apart in layout or behaviour.
 */
const en = {
	meta: {
		title: "Private AI for Companies",
		description:
			"Confidential AI for companies: TEE-attested inference, private agents, team tooling and private web search. OpenAI-compatible, open-weight models, from an EU company. Nothing stored, nothing trained on.",
	},
	hero: {
		h1: ["Private AI", "for your company."],
		sub: "Your teams want AI, and your data can't go to labs that log prompts and train on them. LibertAI runs open-weight models behind an <b>OpenAI-compatible</b> API, confidential by design and <b>attested in hardware</b>.",
		contact: "Contact us",
		offer: "See what we offer",
		avail: ["Nothing stored", "Nothing trained on", "EU company"],
	},
	/** the route a company takes from first call to production, played in the hero */
	tv: {
		title: "Pilot to production",
		aria: "Example route from first call to production",
		ops: [
			{ t: "First call", d: "Reply within 48 hours", chk: "Use case and constraints on file", v: "", stamp: "Scoped" },
			{ t: "Pilot", d: "One team, one scoped use case", chk: "Launch measurement matches Aleph", v: "", stamp: "Attested" },
			{ t: "Security review", d: "Your team runs its checks", chk: "Prompts, responses and IPs retained", v: "0 B", stamp: "No retention" },
			{ t: "Migration", d: "One line of config", chk: "OpenAI SDK and tools still work", v: "+1 −1", stamp: "Ported" },
			{ t: "Production", d: "Custom agreement", chk: "EU contract and EU invoice", v: "FR · EU", stamp: "Released" },
		],
		wait: "In process",
		done: "Released to production",
		cleared: "Steps cleared",
		measure: "Launch measurement",
		replay: "Run again",
		cap: "Example route. The measurement is read live from Aleph.",
	},
	offer: {
		h2: "One private stack, from API to agents.",
		lead: "Use one piece or all four. The same guarantees hold across the stack: nothing stored, nothing trained on, no profile built on your teams.",
		items: [
			{
				k: "inference",
				name: "Confidential inference API",
				ep: "api.libertai.io/v1",
				tag: "OpenAI-compatible",
				t: "Send sensitive data. Keep it yours.",
				d: "The leading open-weight models behind a drop-in, OpenAI-compatible endpoint. Requests are processed and forgotten. Sensitive workloads run in Trusted Execution Environments on Aleph Cloud, with remote attestation your security team can verify.",
				cta: "Explore the API",
				href: "/api",
				ext: false,
			},
			{
				k: "agents",
				name: "Private agents",
				ep: "liberclaw.ai",
				tag: "Always-on",
				t: "Agents that work on your data without exposing it.",
				d: "LiberClaw runs always-on agents with persistent memory, powered by LibertAI's private inference. Hand them internal documents, tickets or code: the models never store or train on what they read.",
				cta: "Visit LiberClaw",
				href: "https://liberclaw.ai",
				ext: true,
			},
			{
				k: "tools",
				name: "Private tooling for teams",
				ep: "chat · code.libertai.io",
				tag: "Private endpoint",
				t: "Chat and code, on a private endpoint.",
				d: "Give every team a private assistant at chat.libertai.io, and give developers LibertAI Code, a coding agent wired to a private endpoint. Same daily workflow, without pasting your codebase into someone else's training set.",
				cta: "Try LibertAI Code",
				href: "https://code.libertai.io",
				ext: true,
			},
			{
				k: "search",
				name: "Private web search API",
				ep: "api.libertai.io/v1/search",
				tag: "Consensus-ranked",
				t: "Ground your models in the live web, privately.",
				d: "Google, Bing and DuckDuckGo queried in parallel, deduplicated and ranked by consensus. No profiling, no search history tied to you. From $0.002 per query, on the same credits as inference.",
				cta: "Explore Search",
				href: "/search",
				ext: false,
			},
		],
	},
	audit: {
		h2: "Trust your security team can audit.",
		lead: "The four questions every review asks, each with our answer and the place to check it.",
		items: [
			{
				t: "The EU AI Act is enforced.",
				d: "AI Act obligations have been enforced since August 2026, and data control now comes up in every audit. GDPR compliance is the baseline of every review. Our answer is short: processed, never stored, never trained on.",
				link: { label: "Our GDPR compliance page", href: "/gdpr" },
			},
			{
				t: "An EU company, an EU invoice.",
				d: "LibertAI is operated by Intelligence Artificielle Générale SAS, in France. You contract with an EU entity and receive an EU invoice.",
			},
			{
				t: "No vendor lock-in.",
				d: "Open-weight models behind an OpenAI-compatible API. Switching in is one line of config, and so is switching out. Your prompts and code stay portable.",
			},
			{
				t: "Verify it in hardware.",
				d: "Sensitive workloads run in Trusted Execution Environments on Aleph Cloud. Remote attestation lets your security team check the enclave in hardware instead of reading a policy.",
			},
		],
		packet: {
			title: "Evidence packet",
			live: "Read live from Aleph",
			measure: "Launch measurement · SEV-SNP",
			published: "Published on Aleph",
			host: "Confidential host",
			operator: "Operator",
			operatorV: "Intelligence Artificielle Générale SAS · France",
			endpoint: "Endpoint",
			endpointV: "api.libertai.io/v1 · OpenAI-compatible",
			verify: "Verification guide",
			explorer: "Aleph explorer",
			trust: "Trust model",
		},
	},
	terms: {
		h2: "Start small. Scale on your terms.",
		items: [
			{
				icon: "door",
				t: "Pilot first",
				v: "",
				d: "One team, one scoped use case. We help you set it up, you measure the results, then decide.",
			},
			{
				icon: "terminal",
				t: "Migration support",
				v: "",
				d: "Your stack already speaks OpenAI. Switch the base URL in one line; we help map models and check your tools still work.",
			},
			{
				icon: "chip",
				t: "Startup credits",
				v: "$10,000",
				d: "Early-stage teams can apply for up to $10,000 in inference credits, reviewed case by case.",
			},
			{
				icon: "seal",
				t: "Custom agreements",
				v: "",
				d: "Committed volume gets higher rate limits, direct support and invoicing that fits your procurement, tailored on request.",
			},
		],
		note: "Self-serve stays open, with per-token pricing and no KYC. Company agreements on request.",
		pricing: "See public pricing",
		pricingHref: "/#pricing",
	},
	final: {
		h2: ["Put private AI", "to work."],
		lead: "Pilot, migration, agents or a tailored agreement: it starts with one email.",
		cta: "Contact us to get our help",
		api: "Explore the API",
		note: "We answer within 48 hours. Tell us about your use cases and constraints.",
	},
};

export type ServicesT = typeof en;

const fr: ServicesT = {
	meta: {
		title: "IA privée pour les entreprises",
		description:
			"IA confidentielle pour les entreprises : inférence attestée en TEE, agents privés, outils pour les équipes et recherche web privée. OpenAI-compatible, modèles à poids ouverts, par une entreprise européenne. Aucune conservation, aucun entraînement sur vos données.",
	},
	hero: {
		h1: ["Une IA privée", "pour votre entreprise."],
		sub: "Vos équipes veulent de l'IA, et vos données ne peuvent pas partir chez des laboratoires qui journalisent les prompts et s'entraînent dessus. LibertAI exécute des modèles à poids ouverts derrière une API <b>OpenAI-compatible</b>, confidentielle par conception et <b>attestée au niveau matériel</b>.",
		contact: "Nous contacter",
		offer: "Voir notre offre",
		avail: ["Aucune conservation", "Aucun entraînement", "Entreprise européenne"],
	},
	tv: {
		title: "Du pilote à la production",
		aria: "Parcours d'exemple, du premier échange à la production",
		ops: [
			{ t: "Premier échange", d: "Réponse sous 48 heures", chk: "Cas d'usage et contraintes consignés", v: "", stamp: "Cadré" },
			{ t: "Pilote", d: "Une équipe, un cas d'usage délimité", chk: "La mesure de lancement correspond à Aleph", v: "", stamp: "Attesté" },
			{ t: "Revue sécurité", d: "Votre équipe fait ses contrôles", chk: "Prompts, réponses et IP conservés", v: "0 o", stamp: "Rien conservé" },
			{ t: "Migration", d: "Une ligne de configuration", chk: "SDK OpenAI et outils fonctionnels", v: "+1 −1", stamp: "Migré" },
			{ t: "Production", d: "Contrat sur mesure", chk: "Contrat et facture européens", v: "FR · UE", stamp: "Validé" },
		],
		wait: "En cours",
		done: "Validé pour la production",
		cleared: "Étapes validées",
		measure: "Mesure de lancement",
		replay: "Rejouer",
		cap: "Parcours d'exemple. La mesure est lue en direct sur Aleph.",
	},
	offer: {
		h2: "Une stack privée, de l'API aux agents.",
		lead: "Utilisez une brique ou les quatre. Les mêmes garanties valent pour toute la stack : aucune conservation, aucun entraînement sur vos données, aucun profil constitué sur vos équipes.",
		items: [
			{
				k: "inference",
				name: "API d'inférence confidentielle",
				ep: "api.libertai.io/v1",
				tag: "OpenAI-compatible",
				t: "Envoyez des données sensibles. Elles restent à vous.",
				d: "Les principaux modèles à poids ouverts derrière un endpoint OpenAI-compatible, en remplacement direct. Les requêtes sont traitées puis oubliées. Les charges sensibles s'exécutent dans des environnements d'exécution de confiance (TEE) sur Aleph Cloud, avec une attestation à distance que votre équipe sécurité peut vérifier.",
				cta: "Découvrir l'API",
				href: "/fr/api",
				ext: false,
			},
			{
				k: "agents",
				name: "Agents privés",
				ep: "liberclaw.ai",
				tag: "Toujours actifs",
				t: "Des agents qui travaillent sur vos données sans les exposer.",
				d: "LiberClaw fait tourner des agents permanents dotés d'une mémoire persistante, propulsés par l'inférence privée de LibertAI. Confiez-leur documents internes, tickets ou code : les modèles ne conservent jamais ce qu'ils lisent et ne s'entraînent jamais dessus.",
				cta: "Découvrir LiberClaw",
				href: "https://liberclaw.ai",
				ext: true,
			},
			{
				k: "tools",
				name: "Outils privés pour les équipes",
				ep: "chat · code.libertai.io",
				tag: "Endpoint privé",
				t: "Chat et code, sur un endpoint privé.",
				d: "Donnez à chaque équipe un assistant privé sur chat.libertai.io, et à vos développeurs LibertAI Code, un agent de code branché sur un endpoint privé. Le même flux de travail au quotidien, sans verser votre code dans le jeu d'entraînement d'un tiers.",
				cta: "Essayer LibertAI Code",
				href: "https://code.libertai.io",
				ext: true,
			},
			{
				k: "search",
				name: "API de recherche web privée",
				ep: "api.libertai.io/v1/search",
				tag: "Classement par consensus",
				t: "Ancrez vos modèles dans le web en direct, en toute confidentialité.",
				d: "Google, Bing et DuckDuckGo interrogés en parallèle, résultats dédoublonnés et classés par consensus. Aucun profilage, aucun historique de recherche lié à votre identité. Dès 0,002 $ la requête, sur les mêmes crédits que l'inférence.",
				cta: "Découvrir la recherche",
				href: "/fr/search",
				ext: false,
			},
		],
	},
	audit: {
		h2: "Une confiance que votre équipe sécurité peut auditer.",
		lead: "Les quatre questions que pose chaque revue, chacune avec notre réponse et l'endroit où la vérifier.",
		items: [
			{
				t: "L'AI Act européen s'applique.",
				d: "Depuis août 2026, les obligations de l'AI Act s'appliquent et la maîtrise des données entre dans chaque audit. La conformité RGPD est le socle de chaque revue. Notre réponse est courte : traitées, jamais conservées, jamais utilisées pour l'entraînement.",
				link: { label: "Notre page de conformité RGPD", href: "/rgpd" },
			},
			{
				t: "Une entreprise européenne, une facture européenne.",
				d: "LibertAI est exploité par Intelligence Artificielle Générale SAS, en France. Vous contractez avec une entité européenne et recevez une facture européenne.",
			},
			{
				t: "Aucun verrouillage fournisseur.",
				d: "Des modèles à poids ouverts derrière une API OpenAI-compatible. Migrer vers LibertAI tient en une ligne de configuration, en repartir aussi. Vos prompts et votre code restent portables.",
			},
			{
				t: "Vérifiez au niveau matériel.",
				d: "Les charges sensibles s'exécutent dans des environnements d'exécution de confiance (TEE) sur Aleph Cloud. L'attestation à distance permet à votre équipe sécurité de vérifier l'enclave au niveau matériel, plutôt que de lire une politique.",
			},
		],
		packet: {
			title: "Dossier de preuves",
			live: "Lu en direct sur Aleph",
			measure: "Mesure de lancement · SEV-SNP",
			published: "Publiée sur Aleph",
			host: "Hôte confidentiel",
			operator: "Exploitant",
			operatorV: "Intelligence Artificielle Générale SAS · France",
			endpoint: "Endpoint",
			endpointV: "api.libertai.io/v1 · OpenAI-compatible",
			verify: "Guide de vérification",
			explorer: "Explorateur Aleph",
			trust: "Modèle de confiance",
		},
	},
	terms: {
		h2: "Commencez petit. Passez à l'échelle à votre rythme.",
		items: [
			{
				icon: "door",
				t: "D'abord un pilote",
				v: "",
				d: "Une équipe, un cas d'usage délimité. Nous vous aidons à le mettre en place, vous mesurez les résultats, puis vous décidez.",
			},
			{
				icon: "terminal",
				t: "Accompagnement à la migration",
				v: "",
				d: "Votre stack parle déjà OpenAI. Changez la base URL en une ligne ; nous vous aidons à faire correspondre les modèles et à vérifier que vos outils fonctionnent toujours.",
			},
			{
				icon: "chip",
				t: "Crédits startups",
				v: "10 000 $",
				d: "Les équipes en phase d'amorçage peuvent demander jusqu'à 10 000 $ de crédits d'inférence, attribués au cas par cas.",
			},
			{
				icon: "seal",
				t: "Contrats sur mesure",
				v: "",
				d: "Un volume engagé ouvre des limites de débit plus élevées, un support direct et une facturation adaptée à vos processus d'achat, sur mesure et sur demande.",
			},
		],
		note: "Le libre-service reste ouvert, avec une tarification au jeton et sans KYC. Contrats entreprise sur demande.",
		pricing: "Voir les tarifs publics",
		pricingHref: "/fr/#pricing",
	},
	final: {
		h2: ["Mettez l'IA privée", "au travail."],
		lead: "Pilote, migration, agents ou contrat sur mesure : tout commence par un e-mail.",
		cta: "Contactez-nous pour être accompagnés",
		api: "Découvrir l'API",
		note: "Réponse sous 48 heures. Parlez-nous de vos cas d'usage et de vos contraintes.",
	},
};

export const services = { en, fr };
