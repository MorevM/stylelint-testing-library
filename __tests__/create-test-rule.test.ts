import { afterEach, assert, describe, expect, it, vi } from 'vitest';
import stylelint from 'stylelint';
import { createTestUtils } from '#';
import { messages, plugin, ruleName } from './fixtures/plugin-foo';
import type { CreateTestUtilsSchema, RejectedTestCase, Warning } from '#types';

const createTestingVariables = (options?: Omit<CreateTestUtilsSchema, 'testFunctions'>) => {
	const describeMock = vi.fn();
	const itMock = vi.fn();

	const { createTestRule } = createTestUtils({
		testFunctions: {
			/* @ts-expect-error -- Trust me */
			it: itMock,
			/* @ts-expect-error -- Trust me */
			describe: describeMock,
			assert,
			expect,
		},
		...options,
	});

	return { createTestRule, describeMock, itMock };
};

// Unlike `createTestingVariables`, this one runs the `describe` callback, so the
// comparisons registered through `it` can be picked up and awaited by hand.
const createRunnableTestingVariables = (options?: Omit<CreateTestUtilsSchema, 'testFunctions'>) => {
	const itMock = vi.fn();

	const { createTestRule } = createTestUtils({
		testFunctions: {
			/* @ts-expect-error -- Trust me */
			it: itMock,
			/* @ts-expect-error -- Trust me */
			describe: (_description: string, callback: () => void) => callback(),
			assert,
			expect,
		},
		...options,
	});

	const runFirstCase = async () => {
		const [, comparison] = itMock.mock.calls[0] as unknown as [string, () => Promise<void>];

		return comparison();
	};

	return { createTestRule, runFirstCase };
};

const runWithFixed = (fixed: RejectedTestCase['fixed']) => {
	const { createTestRule, runFirstCase } = createRunnableTestingVariables();
	const testRule = createTestRule({ ruleName, plugins: [plugin] });

	testRule({
		config: ['.a'],
		reject: [{ code: '#a {}', message: messages.rejected('#a'), fixed }],
	});

	return runFirstCase();
};

const runPartialFix = (warnings: Warning[]) => {
	const { createTestRule, runFirstCase } = createRunnableTestingVariables();
	const testRule = createTestRule({ ruleName, plugins: [plugin] });

	testRule({
		config: ['.long', { withoutFixer: '#b' }],
		reject: [{
			code: '#a {} #b {}',
			warnings: [{ message: messages.rejected('#a') }, { message: messages.rejected('#b') }],
			fixed: { code: '.long {} #b {}', warnings },
		}],
	});

	return runFirstCase();
};

describe('create-test-rule', () => {
	afterEach(() => { vi.resetAllMocks(); });

	it('Throws if there are no test cases', () => {
		const { createTestRule } = createTestingVariables();
		const testRule = createTestRule({ ruleName,	plugins: [plugin] });

		expect(() => testRule({ config: true, accept: [], reject: [] })).toThrow('There are no test cases');
	});

	it('Reads `ruleName` from the factory', () => {
		const { createTestRule, describeMock } = createTestingVariables();
		const testRule = createTestRule({ ruleName,	plugins: [plugin] });

		testRule({
			config: true,
			accept: [{ code: '' }],
		});

		expect(describeMock).toHaveBeenCalledWith('plugin/foo: group #1', expect.any(Function));
	});

	it('Reads `ruleName` from `testRule`, it takes precedence over the factory `ruleName` if specified', () => {
		const { createTestRule, describeMock } = createTestingVariables({});
		const testRule = createTestRule({ ruleName,	plugins: [plugin] });

		testRule({
			ruleName: 'plugin/bar',
			config: true,
			accept: [{ code: '' }],
		});

		expect(describeMock).toHaveBeenCalledWith('plugin/bar: group #1', expect.any(Function));
	});

	it('Respects `testGroupWithoutDescriptionAppearance === \'group-index\'` (default) option', () => {
		const { createTestRule, describeMock } = createTestingVariables({});
		const testRule = createTestRule({ ruleName,	plugins: [plugin] });

		testRule({
			config: true,
			accept: [{ code: '' }],
		});

		expect(describeMock).toHaveBeenCalledWith('plugin/foo: group #1', expect.any(Function));
	});

	it('Respects `testGroupWithoutDescriptionAppearance === \'config\'` option', () => {
		const { createTestRule, describeMock } = createTestingVariables({ testGroupWithoutDescriptionAppearance: 'config' });
		const testRule = createTestRule({ ruleName,	plugins: [plugin] });

		testRule({
			config: true,
			accept: [{ code: '' }],
		});

		expect(describeMock).toHaveBeenCalledWith('plugin/foo: true', expect.any(Function));
	});

	it('Respects `testGroupWithoutDescriptionAppearance === \'line-in-file\'` option', () => {
		const { createTestRule, describeMock } = createTestingVariables({ testGroupWithoutDescriptionAppearance: 'line-in-file' });
		const testRule = createTestRule({ ruleName,	plugins: [plugin] });

		testRule({
			config: true,
			reject: [{ code: '' }],
		});

		expect(describeMock).toHaveBeenCalledWith('plugin/foo: line 143 in the source file', expect.any(Function));
	});

	it('Rejects an empty `warningsFrom` when defining a group', () => {
		const { createTestRule } = createTestingVariables();
		const testRule = createTestRule({ ruleName, plugins: [plugin] });

		expect(() => testRule({
			config: true,
			warningsFrom: [],
			accept: [{ code: '' }],
		})).toThrow('warningsFrom must contain at least one rule name. Omit it to check all rules.');
	});

	it('Increments group index on consecutive calls', () => {
		const { createTestRule, describeMock } = createTestingVariables({});
		const testRule = createTestRule({ ruleName,	plugins: [plugin] });

		testRule({
			config: true,
			accept: [{ code: '' }],
		});

		expect(describeMock).toHaveBeenLastCalledWith('plugin/foo: group #1', expect.any(Function));

		testRule({
			config: true,
			accept: [{ code: '' }],
		});

		expect(describeMock).toHaveBeenLastCalledWith('plugin/foo: group #2', expect.any(Function));
	});

	it('Strips indentation from the input and string `fixed` without mutating the case', async () => {
		const { createTestRule, runFirstCase } = createRunnableTestingVariables();
		const testRule = createTestRule({ ruleName, plugins: [plugin] });
		const testCase = Object.freeze({
			code: `
				#a {
					color: red;
				}
			`,
			fixed: `
				.a {
					color: red;
				}
			`,
			message: messages.rejected('#a'),
			line: 1, column: 1,
		});

		testRule({ autoStripIndent: true, config: ['.a'], reject: [testCase] });

		await expect(runFirstCase()).resolves.not.toThrow();
	});

	it('Strips indentation from `fixed.code` without mutating the expectation', async () => {
		const { createTestRule, runFirstCase } = createRunnableTestingVariables();
		const testRule = createTestRule({ ruleName, plugins: [plugin] });

		testRule({
			autoStripIndent: true,
			config: ['.a'],
			reject: [{
				code: `
					#a {}
				`,
				message: messages.rejected('#a'),
				fixed: Object.freeze({
					code: `
						.a {}
					`,
					warnings: [],
				}),
			}],
		});

		await expect(runFirstCase()).resolves.not.toThrow();
	});

	describe('Autofix output', () => {
		it('Rejects `fixed.warnings` without an output expectation', async () => {
			// @ts-expect-error -- Deliberately omit both output expectations to test runtime validation.
			await expect(runWithFixed({ warnings: [] })).rejects.toThrow('Specify exactly one');
		});

		it('Rejects `code` and `unchanged` together even when the expected code is empty', async () => {
			// @ts-expect-error -- Deliberately pass conflicting expectations to test runtime validation.
			await expect(runWithFixed({ code: '', unchanged: true })).rejects.toThrow('Specify exactly one');
		});

		it('Checks an empty `fixed` string', async () => {
			await expect(runWithFixed('')).rejects.toThrow('Fixed code does not match `fixed`');
		});

		it('Checks an empty `fixed.code` string', async () => {
			await expect(runWithFixed({ code: '' })).rejects.toThrow('Fixed code does not match `fixed`');
		});

		it('Fails when autofix changes input expected to remain unchanged', async () => {
			await expect(runWithFixed({ unchanged: true })).rejects.toThrow('Fixed code does not match `fixed`');
		});
	});

	it('Checks remaining warnings on unchanged input after stripping indentation', async () => {
		const lintSpy = vi.spyOn(stylelint, 'lint');
		const { createTestRule, runFirstCase } = createRunnableTestingVariables({ autoStripIndent: true });
		const testRule = createTestRule({ ruleName: 'color-hex-length' });
		const message = 'Expected "#fff" to be "#ffffff" (color-hex-length)';

		testRule({
			config: ['long', { disableFix: true }],
			reject: [{
				code: `
					a {
						color: #fff;
					}
				`,
				message,
				fixed: { unchanged: true, warnings: [{ message, line: 2, column: 9, fix: null }] },
			}],
		});

		await expect(runFirstCase()).resolves.not.toThrow();
		expect(lintSpy).toHaveBeenCalledTimes(3);
		expect(lintSpy).toHaveBeenNthCalledWith(2, expect.objectContaining({ computeEditInfo: false, fix: true }));
		expect(lintSpy).toHaveBeenNthCalledWith(3, expect.objectContaining({ computeEditInfo: true, fix: false }));
	});

	it('Fails a `reject` case whose fixer silences the problem without repairing it', async () => {
		const { createTestRule, runFirstCase } = createRunnableTestingVariables();
		const testRule = createTestRule({ ruleName, plugins: [plugin] });

		testRule({
			config: ['.a', { brokenFixer: true }],
			reject: [
				{
					code: '#a {}',
					fixed: '#a {}',
					message: messages.rejected('#a'),
				},
			],
		});

		await expect(runFirstCase()).rejects.toThrow(
			'A fixer may have suppressed a warning without resolving it.',
		);
	});

	it('Checks selected warnings at their new positions after a partial fix', async () => {
		const { createTestRule, runFirstCase } = createRunnableTestingVariables();
		const testRule = createTestRule({ ruleName, plugins: [plugin] });

		testRule({
			config: ['.long', { withoutFixer: '#b' }],
			extraRules: { 'block-no-empty': true },
			warningsFrom: [ruleName],
			reject: [{
				code: '#a {} #b {}',
				warnings: [
					{ message: messages.rejected('#a') },
					{ message: messages.rejected('#b'), column: 7, fix: null },
				],
				fixed: {
					code: '.long {} #b {}',
					warnings: [{ message: messages.rejected('#b'), line: 1, column: 10, endColumn: 12 }],
				},
			}],
		});

		await expect(runFirstCase()).resolves.not.toThrow();
	});

	describe('Remaining warnings', () => {
		it('Fails when a warning remains despite `fixed.warnings: []`', async () => {
			await expect(runPartialFix([])).rejects.toThrow('Warnings count does not match in "fixed.warnings"');
		});

		it('Rejects the original column when an earlier fix moved the warning', async () => {
			await expect(runPartialFix([
				{ message: messages.rejected('#b'), column: 7 },
			])).rejects.toThrow('does not match in "fixed.warnings"');
		});
	});

	describe('CSS-dependent invalid option warnings', () => {
		const code = '.foo {} .bar {}';
		const config = ['.replacement', { preserveSelectors: ['.foo', '.bar'] }];

		it('Matches configuration errors in order and checks the unchanged autofix output', async () => {
			const lintSpy = vi.spyOn(stylelint, 'lint');
			const { createTestRule, runFirstCase } = createRunnableTestingVariables();
			const testRule = createTestRule({ ruleName, plugins: [plugin] });

			testRule({
				config,
				reject: [{
					code,
					invalidOptionWarnings: ['Cannot replace preserved selector ".foo"', /preserved selector "\.bar"/],
					warnings: [],
					fixed: code,
				}],
			});

			await expect(runFirstCase()).resolves.not.toThrow();
			expect(lintSpy).toHaveBeenCalledTimes(3);
		});

		it('Fails when configuration errors are undeclared', async () => {
			const { createTestRule, runFirstCase } = createRunnableTestingVariables();
			const testRule = createTestRule({ ruleName, plugins: [plugin] });

			testRule({ config, reject: [{ code, warnings: [], fixed: code }] });

			await expect(runFirstCase()).rejects.toThrow('Invalid option warning count does not match');
		});
	});

	it('Infers `computeEditInfo` from an expected edit only for the initial lint', async () => {
		const lintSpy = vi.spyOn(stylelint, 'lint');
		const { createTestRule, runFirstCase } = createRunnableTestingVariables({ computeEditInfo: false });
		const testRule = createTestRule({ ruleName: 'color-hex-length' });

		testRule({
			config: 'long',
			reject: [
				{
					code: 'a { color: #fff }',
					fixed: 'a { color: #ffffff }',
					warnings: [
						{
							message: 'Expected "#fff" to be "#ffffff" (color-hex-length)',
							fix: {
								range: [14, 15],
								text: 'ffff',
							},
						},
					],
				},
			],
		});

		await expect(runFirstCase()).resolves.not.toThrow();
		expect(lintSpy).toHaveBeenNthCalledWith(1, expect.objectContaining({ computeEditInfo: true }));
		expect(lintSpy).toHaveBeenNthCalledWith(2, expect.objectContaining({ computeEditInfo: false, fix: true }));
		expect(lintSpy).toHaveBeenNthCalledWith(3, expect.objectContaining({ computeEditInfo: false, fix: false }));
	});

	it('Fails when warning fix information does not match', async () => {
		const { createTestRule, runFirstCase } = createRunnableTestingVariables();
		const testRule = createTestRule({ ruleName: 'color-hex-length' });

		testRule({
			config: 'long',
			computeEditInfo: true,
			reject: [
				{
					code: 'a { color: #fff }',
					warnings: [
						{
							message: 'Expected "#fff" to be "#ffffff" (color-hex-length)',
							fix: {
								range: [0, 1],
								text: 'invalid',
							},
						},
					],
				},
			],
		});

		await expect(runFirstCase()).rejects.toThrow('Warning with index "0" does not match');
	});

	it('Fails when a warning expected to have no edit provides one', async () => {
		const { createTestRule, runFirstCase } = createRunnableTestingVariables();
		const testRule = createTestRule({ ruleName: 'color-hex-length' });

		testRule({
			config: 'long',
			reject: [{
				code: 'a { color: #fff }',
				message: 'Expected "#fff" to be "#ffffff" (color-hex-length)',
				fix: null,
			}],
		});

		await expect(runFirstCase()).rejects.toThrow('Warning with index "0" does not match');
	});

	it('Returns `void`', () => {
		const { createTestRule } = createTestingVariables();
		const testRule = createTestRule({ ruleName, plugins: [plugin] });
		const result: void = testRule({
			config: true,
			accept: [{ code: '' }],
		});

		expect(result).toBeUndefined();
	});

	// TODO: More tests for all custom features
});
