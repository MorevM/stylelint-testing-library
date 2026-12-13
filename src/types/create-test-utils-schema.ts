import type { Config } from 'stylelint';
import type { TestFunctions } from '#types';

/**
 * Options of `createTestUtils` utility function.
 */
export type CreateTestUtilsSchema = {
	/**
	 * Functions of your test platform to run tests. \
	 * `jest`, `vitest`, `node:test` are supported.
	 *
	 * It is recommended to pass as much as possible for better visual output.
	 */
	testFunctions?: TestFunctions;

	/**
	 * Maps to Stylelint's `plugins` configuration property.
	 *
	 * Path to the file that exports the plugin object relative to the root,
	 * or the exported content itself.
	 *
	 * @see https://stylelint.io/user-guide/configure#plugins
	 */
	plugins?: Config['plugins'];

	/**
	 * Extra rules to apply.
	 *
	 * @default {}
	 */
	extraRules?: Record<string, any>;

	/**
	 * Default CSS grammar for rule tests. Available since Stylelint 16.15.
	 */
	languageOptions?: Config[Extract<'languageOptions', keyof Config>] | undefined;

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
	 * External stylesheets that supply definitions for rule tests.
	 * Available since Stylelint 17.9 and stable since Stylelint 18.
	 */
	referenceFiles?: Config extends { referenceFiles?: infer Files } ? Files | undefined : undefined;

	/**
	 * Maps to Stylelint's `customSyntax` option.
	 *
	 * @see https://stylelint.io/user-guide/usage/options#customsyntax
	 */
	customSyntax?: Config['customSyntax'];

	/**
	 * How to display names of test groups (in the console)
	 * if they do not have descriptions.
	 *
	 * @default 'group-index'
	 */
	testGroupWithoutDescriptionAppearance?: 'group-index' | 'line-in-file' | 'config';

	/**
	 * How to display names of test cases (in the console)
	 * if they do not have descriptions.
	 *
	 * @default 'case-index'
	 */
	testCaseWithoutDescriptionAppearance?: 'case-index' | 'code';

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
