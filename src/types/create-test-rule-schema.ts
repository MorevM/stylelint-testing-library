import type { Config } from 'stylelint';
import type { CreateTestUtilsSchema } from '#types';

/**
 * Options of `createTestRule` utility function.
 */
export type CreateTestRuleSchema = {
	/**
	 * Name of the rule being tested.
	 */
	ruleName: string;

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
	 * Extra rules to apply.
	 */
	extraRules?: Record<string, any>;

	/**
	 * Replaces the project language options for this rule.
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
	 * Replaces the project reference files for this rule.
	 */
	referenceFiles?: CreateTestUtilsSchema['referenceFiles'];

	/**
	 * Maps to Stylelint's `customSyntax` option.
	 *
	 * @see https://stylelint.io/user-guide/usage/options#customsyntax
	 */
	customSyntax?: Config['customSyntax'];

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
};
