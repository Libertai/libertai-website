/**
 * Public usage figures. Empty on purpose: the site shows no usage number until
 * the founders publish one. Add real, current figures here and the network
 * section renders them as a readout row; leave the array empty to hide it.
 *
 * Example entry: { value: "1.2B", label: { en: "tokens served in September", fr: "jetons servis en septembre" } }
 */
export interface UsageFigure {
	value: string;
	label: { en: string; fr: string };
}

export const USAGE: UsageFigure[] = [];
