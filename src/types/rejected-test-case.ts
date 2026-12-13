import type { MergeExclusive, PartialOptional } from '@morev/utils';
import type { TestCase, Warning } from '#types';

/**
 * Expected output of all configured fixers, including those from `extraRules`.
 */
type FixedOutput = {
	/**
	 * Warnings in report order, with positions in the fixed stylesheet.
	 * Omit to skip explicit expectations or pass `[]` to require none.
	 */
	warnings?: Warning[];
} & MergeExclusive<{
	/**
	 * Exact output, including an empty string.
	 */
	code: string;

	/**
	 * Whether a second autofix must leave the first output unchanged.
	 *
	 * @default false
	 */
	checkIdempotence?: boolean;
}, {
	/**
	 * Require autofix to preserve the input passed to Stylelint.
	 */
	unchanged: true;
}>;

/**
 * A test case that should be rejected by `stylelint`.
 *
 * Use the `warnings` property, rather than `message`, `line`, and `column`,
 * if the test case is expected to produce more than one warning.
 */
export type RejectedTestCase = TestCase & PartialOptional<Warning, 'message'> & {
	/**
	 * A string is shorthand for `{ code }`. Omit to skip autofix checks.
	 */
	fixed?: string | FixedOutput | undefined;

	/**
	 * Warning objects containing expected `message`, `line` and `column` etc.
	 * Optional if `message` is used.
	 */
	warnings?: Warning[];

	/**
	 * Configuration warnings in the order reported for this CSS.
	 * Strings match the full warning text.
	 *
	 * @default []
	 */
	invalidOptionWarnings?: Array<string | RegExp>;
};
