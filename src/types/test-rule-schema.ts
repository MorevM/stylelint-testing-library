import type { Config } from 'stylelint';
import type { AcceptedTestCase, CreateTestUtilsSchema, RejectedTestCase } from '#types';

/**
 * A test schema.
 */
export type TestRuleSchema = {
	/**
	 * Name of the rule being tested. \
	 * Usually exported from the plugin.
	 *
	 * Optional if defined in `createTestRuleConfig`.
	 */
	ruleName?: string;

	/**
	 * Maps to Stylelint's `plugins` configuration property.
	 *
	 * Path to the file that exports the plugin object relative to the root,
	 * or the exported content itself.
	 *
	 * Optional if the option was already passed into `createTestUtils()`.
	 *
	 * @see https://stylelint.io/user-guide/configure#plugins
	 */
	plugins?: Config['plugins'];

	/**
	 * Testing group description.
	 */
	description?: string;

	/**
	 * Config to pass to the rule.
	 */
	config: unknown;

	/**
	 * Replaces the inherited language options for this group.
	 */
	languageOptions?: CreateTestUtilsSchema['languageOptions'];

	/**
	 * Whether to compute edit information for rule warnings.
	 *
	 * @see https://stylelint.io/user-guide/options/#computeeditinfo
	 *
	 * @default false
	 */
	computeEditInfo?: boolean;

	/**
	 * Whether to verify that autofix produces a stable result in one pass.
	 *
	 * @default false
	 */
	checkIdempotence?: boolean;

	/**
	 * Maps to Stylelint's `codeFilename` option.
	 *
	 * @see https://stylelint.io/user-guide/usage/options#codefilename
	 */
	codeFilename?: string;

	/**
	 * Replaces the inherited reference files for this group.
	 */
	referenceFiles?: CreateTestUtilsSchema['referenceFiles'];

	/**
	 * Maps to Stylelint's `customSyntax` option.
	 *
	 * @see https://stylelint.io/user-guide/usage/options#customsyntax
	 */
	customSyntax?: Config['customSyntax'];

	/**
	 * Whether to run only the test case.
	 *
	 * @default false
	 */
	only?: boolean;

	/**
	 * Whether to skip the test case.
	 *
	 * @default false
	 */
	skip?: boolean;

	/**
	 * Whether to always strip indentation of code blocks within test groups.
	 *
	 * @default false
	 */
	autoStripIndent?: boolean;

	/**
	 * Controls the fallback value of `context.newline`
	 * when the input source contains no linebreaks.
	 *
	 * @see https://github.com/stylelint/stylelint/issues/9281
	 *
	 * @default 'system'
	 */
	contextNewlineFallback?: 'system' | 'lf' | 'crlf';

	/**
	 * Extra rules to apply.
	 *
	 * @default {}
	 */
	extraRules?: Record<string, any>;

	/**
	 * Names of the rules whose warnings this group checks. Provide at least one rule name.
	 * Omit this option or pass `undefined` to check warnings from all rules.
	 */
	warningsFrom?: string[] | undefined;
} & ({
	/**
	 * Accepted test cases.
	 */
	accept: AcceptedTestCase[];

	/**
	 * Rejected test cases.
	 */
	reject?: RejectedTestCase[];
} | {
	/**
	 * Accepted test cases.
	 */
	accept?: AcceptedTestCase[];

	/**
	 * Rejected test cases.
	 */
	reject: RejectedTestCase[];
});
