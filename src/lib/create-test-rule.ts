import { inspect } from 'node:util';
import { capitalize, isEmpty, isNull, isPlainObject, isString, isUndefined, omit, stripIndent } from '@morev/utils';
import { applyModifiers, fetchErrorLine, getStylelintOptions, lintWithOptions, omitUndefinedValues } from '#utils';
import type { LintResult } from 'stylelint';
import type { AcceptedTestCase, RejectedTestCase, TestRule, TestRuleSchema, Warning } from '#types';
import type { InternalCreateTestRuleSchema, InternalSetupOptions, InternalTestRuleSchema } from '#types/internal';

const setupTestCases = (options: InternalSetupOptions) => {
	const {
		testUtilsSchema: {
			testCaseWithoutDescriptionAppearance = 'case-index',
		},
		testUtilsSchema,
		testRuleSchema,
		factorySchema,
		universal,
	} = options;

	const validCases = options.cases.filter(Boolean);
	if (!validCases.length) return;

	const testGroup = applyModifiers(universal.describe, options.testRuleSchema);

	testGroup(options.name, () => {
		validCases.forEach((sourceTestCase, index) => {
			const testCase = { ...sourceTestCase };
			const testFunction = applyModifiers(universal.it, testCase);

			testCase.autoStripIndent ??= testRuleSchema.autoStripIndent
				?? factorySchema.autoStripIndent
				?? testUtilsSchema.autoStripIndent;

			if (testCase.autoStripIndent) testCase.code = stripIndent(testCase.code);

			const description = (() => {
				if (testCase.description) return testCase.description;
				return testCaseWithoutDescriptionAppearance === 'case-index'
					? `${capitalize(options.name)} test case #${index + 1}`
					: inspect(testCase.code);
			})();

			testFunction(description, options.comparisons(testCase, index));
		});
	});
};

const getFixedExpectation = ({ fixed, code, autoStripIndent }: RejectedTestCase) => {
	if (isUndefined(fixed)) return;

	const output = isString(fixed) ? { code: fixed } : fixed;
	if (isPlainObject(output)) {
		if (isString(output.code) && !('unchanged' in output)) {
			return { ...output, code: autoStripIndent ? stripIndent(output.code) : output.code };
		}

		if (output.unchanged === true && !('code' in output)) {
			if ('checkIdempotence' in output) {
				throw new TypeError('Use `checkIdempotence` only with `fixed.code`.');
			}

			return { code, warnings: output.warnings };
		}
	}

	throw new TypeError('Specify exactly one of `code` or `unchanged: true` in `fixed`.');
};

const hasEditExpectations = (warnings: Array<Partial<Warning>> = []) =>
	warnings.some((warning) => !isUndefined(warning.fix));

const testRule = (schema: InternalTestRuleSchema) => {
	const {
		testUtilsSchema: {
			testGroupWithoutDescriptionAppearance,
		},
		testUtilsSchema,
		factorySchema,
		testRuleSchema,
		groupIndex,
		universal,
	} = schema;

	const testGroupLine = testGroupWithoutDescriptionAppearance === 'line-in-file'
		? fetchErrorLine('testRuleTemplate')
		: null;

	// Check if there are test cases to run.
	universal.assert.ok(
		!isEmpty(testRuleSchema.accept) || !isEmpty(testRuleSchema.reject),
		'There are no test cases',
	);

	const { warningsFrom } = testRuleSchema;
	universal.assert.ok(
		warningsFrom?.length !== 0,
		'warningsFrom must contain at least one rule name. Omit it to check all rules.',
	);

	const nameSuffix = (() => {
		if (testRuleSchema.description) return testRuleSchema.description;
		return testGroupWithoutDescriptionAppearance === 'config'
			? inspect(testRuleSchema.config)
			: (() => {
				if (testGroupWithoutDescriptionAppearance === 'line-in-file' && !isNull(testGroupLine)) {
					return `line ${testGroupLine} in the source file`;
				}
				return `group #${groupIndex}`;
			})();
	})();

	const actualRuleName = testRuleSchema.ruleName ?? factorySchema.ruleName;
	const shouldCheckIdempotence = testRuleSchema.checkIdempotence
		?? factorySchema.checkIdempotence
		?? testUtilsSchema.checkIdempotence
		?? false;

	const selectWarnings = (warnings: LintResult['warnings']) => {
		if (!warningsFrom) return warnings;
		return warnings.filter(({ rule }) => rule === 'CssSyntaxError' || warningsFrom.includes(rule));
	};

	const assertWarnings = (
		actualWarnings: LintResult['warnings'],
		expectedWarnings: Array<Partial<Warning>>,
		caseIndex: number,
		source: 'warnings' | 'fixed.warnings',
	) => {
		const location = source === 'fixed.warnings' ? ' in "fixed.warnings"' : '';
		const hasMissingMessage = expectedWarnings.some((warning) => isUndefined(warning.message));
		universal.assert.equal(
			hasMissingMessage,
			false,
			stripIndent(`
				Test case with index "${caseIndex}" does not have a "message" property${location}.
				Specify a "message" for each expected rule warning, or use "${source}: []" for none.
			`),
		);

		if (expectedWarnings.length !== actualWarnings.length) {
			universal.assert.deepEqual(
				actualWarnings.length ? actualWarnings : expectedWarnings,
				[],
				stripIndent(`
					Warnings count does not match${location}.
					Expected ${expectedWarnings.length} warning(s), but got ${actualWarnings.length}.
					Actual warnings are shown below.
				`),
			);
		}

		expectedWarnings.forEach((warning, index) => {
			const actual = actualWarnings[index];
			const message = `Warning with index "${index}" does not match${location}`;
			universal.assert.toMatchObject(
				actual,
				omitUndefinedValues({
					text: warning.message,
					line: warning.line,
					column: warning.column,
					endLine: warning.endLine,
					endColumn: warning.endColumn,
				}),
				message,
				{ index },
			);
			if (!isUndefined(warning.fix)) {
				universal.assert.deepEqual(actual.fix ?? null, warning.fix, message);
			}
		});
	};

	universal.describe(`${actualRuleName}: ${nameSuffix}`, () => {
		// `Accept` scenarios
		!isEmpty(testRuleSchema.accept) && setupTestCases({
			...schema,
			name: 'accept',
			cases: testRuleSchema.accept,
			comparisons: (testCase: AcceptedTestCase) => async () => {
				const stylelintOptions = getStylelintOptions(testCase, schema);
				const { result } = await lintWithOptions(stylelintOptions);

				const { warnings, parseErrors, invalidOptionWarnings } = result;

				universal.assert.ok(result, 'No lint result');
				universal.assert.deepEqual(parseErrors, [], 'Parse errors are not empty');
				universal.assert.deepEqual(selectWarnings(warnings), [], 'Warnings are not empty');
				universal.assert.deepEqual(
					invalidOptionWarnings,
					[],
					stripIndent(`
						Stylelint config errors are not empty.
						Please use \`testRuleConfig\` function to test configuration options.
					`),
				);
			},
		});

		// `Reject` scenarios
		!isEmpty(testRuleSchema.reject) && setupTestCases({
			...schema,
			name: 'reject',
			cases: testRuleSchema.reject,
			comparisons: (testCase: RejectedTestCase, caseIndex: number) => async () => {
				const fixed = getFixedExpectation(testCase);
				const expectedWarnings = testCase.warnings ?? [testCase];
				const stylelintOptions = getStylelintOptions(testCase, schema);
				if (hasEditExpectations(expectedWarnings)) stylelintOptions.computeEditInfo = true;

				const { result } = await lintWithOptions(stylelintOptions);
				universal.assert.ok(result, 'No lint result');

				const { warnings, parseErrors, invalidOptionWarnings } = result;
				const actualWarnings = selectWarnings(warnings);

				universal.assert.deepEqual(parseErrors, [], 'Parse errors are not empty');

				const expectedInvalidOptionWarnings = testCase.invalidOptionWarnings ?? [];
				if (invalidOptionWarnings.length !== expectedInvalidOptionWarnings.length) {
					universal.assert.deepEqual(
						invalidOptionWarnings.map(({ text }) => text),
						expectedInvalidOptionWarnings,
						'Invalid option warning count does not match',
					);
				}

				expectedInvalidOptionWarnings.forEach((expected, index) => {
					const { text } = invalidOptionWarnings[index];
					universal.assert.ok(
						isString(expected) ? text === expected : text.search(expected) !== -1,
						`Expected invalid option warning at index ${index} to match ${inspect(expected)}, got ${inspect(text)}`,
					);
				});

				assertWarnings(actualWarnings, expectedWarnings, caseIndex, 'warnings');

				if (isUndefined(fixed)) return;

				const autofixOptions = {
					...stylelintOptions,
					computeEditInfo: false,
					fix: true,
				};

				const {
					result: fixedResult,
					outputCss: fixedCode,
				} = await lintWithOptions(autofixOptions);

				universal.assert.deepEqual(fixedResult.parseErrors, [], 'Parse errors of the fixed code are not empty');
				universal.assert.equal(fixedCode, fixed.code, 'Fixed code does not match `fixed`');

				// Stylelint silences every problem whose fixer ran, even if it repaired nothing.
				// Lint the first output without fixing to expose any unresolved problems.
				const fixedOptions = { ...autofixOptions, code: fixedCode ?? '' };
				const { result: afterFixResult } = await lintWithOptions({
					...fixedOptions,
					computeEditInfo: hasEditExpectations(fixed.warnings),
					fix: false,
				});

				const hasChanged = fixedCode !== testCase.code;
				if (hasChanged && (fixed.checkIdempotence ?? shouldCheckIdempotence)) {
					const { outputCss } = await lintWithOptions(fixedOptions);
					universal.assert.equal(outputCss, fixedCode, 'Autofix is not idempotent. A second pass changed the code.');
				}

				// Fix-mode positions refer to the input. Earlier fixes can move a remaining warning.
				// Check positions and editor edits against `fixed.warnings` in the output instead.
				const comparableWarnings = (items: LintResult['warnings']) => {
					if (!hasChanged) return items;
					return items.map((item) => omit(item, 'line', 'column', 'endLine', 'endColumn', 'fix'));
				};

				const remainingWarnings = selectWarnings(afterFixResult.warnings);
				universal.assert.deepEqual(
					comparableWarnings(remainingWarnings),
					comparableWarnings(selectWarnings(fixedResult.warnings)),
					stripIndent(`
						Warnings after autofix differ from warnings reported for the fixed code.
						A fixer may have suppressed a warning without resolving it.
						If a violation cannot be fixed, call \`report()\` without a \`fix\` callback.
					`),
				);

				if (fixed.warnings) assertWarnings(remainingWarnings, fixed.warnings, caseIndex, 'fixed.warnings');
			},
		});
	});
};

/**
 * Creates a `testRule` function to test Stylelint rules.
 *
 * @param   schema   Options to setup Stylelint and rule name.
 *
 * @returns          A function to test the rule.
 */
export const createTestRule = (schema: InternalCreateTestRuleSchema): TestRule => {
	let index = 0;

	const bind = (testRuleSchema: TestRuleSchema) =>
		testRule({ ...schema, testRuleSchema, groupIndex: ++index });

	const testRuleTemplate = (testRuleSchema: TestRuleSchema) => bind(testRuleSchema);
	testRuleTemplate.skip = (testRuleSchema: TestRuleSchema) => bind({ ...testRuleSchema, skip: true });
	testRuleTemplate.only = (testRuleSchema: TestRuleSchema) => bind({ ...testRuleSchema, only: true });

	return testRuleTemplate;
};
