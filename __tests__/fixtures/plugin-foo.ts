import { basename } from 'node:path';
import { isBoolean, isString, toArray } from '@morev/utils';
import stylelint from 'stylelint';
import type { Rule } from 'stylelint';

const {
	createPlugin,
	utils: { report, ruleMessages, validateOptions },
} = stylelint;

const ruleName = 'plugin/foo';

const messages = ruleMessages(ruleName, {
	rejected: (selector: string) => `No \`${selector}\` selector`,
	expectFilename: (expected: string, actual: string) => `Expect \`${actual}\` to be \`${expected}\``,
	expectNewline: (selector: string) => `Expect to start with a newline in the \`${selector}\` selector`,
});

const ruleFunction: Rule = (primary, secondaryOptions, context) => {
	return (root, result) => {
		const areOptionsValid = validateOptions(result, ruleName, {
			actual: primary,
			possible: [isString],
		}, {
			actual: secondaryOptions,
			possible: {
				filename: [isString],
				prependNewline: [isBoolean],
				brokenFixer: [isBoolean],
				stripPrefix: [isString],
				withoutFixer: [isString],
				preserveSelectors: [isString],
			},
			optional: true,
		});

		if (!areOptionsValid) return;

		// Stylelint can run several passes within a single lint() call.
		// These faulty fixers must leave the problem hidden until the next call.
		if ((secondaryOptions?.brokenFixer || secondaryOptions?.stripPrefix) && result.stylelint.fixersData[ruleName]) {
			return;
		}

		const expectedFilename = secondaryOptions?.filename;
		const actualFilename = basename(root.source?.input.file ?? '');

		if (expectedFilename && expectedFilename !== actualFilename) {
			report({
				result,
				ruleName,
				message: messages.expectFilename(expectedFilename, actualFilename),
				node: root,
			});

			return;
		}

		secondaryOptions?.prependNewline && root.walkRules((rule) => {
			if ((rule.raws.before ?? '').includes('\n')) return;

			report({
				result,
				ruleName,
				message: messages.expectNewline(rule.selector),
				node: rule,
				word: rule.selector,
				fix: () => {
					rule.raws.before = (context.newline ?? '\n') + (rule.raws.before ?? '');
				},
			});
		});

		const preservedSelectors = toArray(secondaryOptions?.preserveSelectors);
		root.walkRules((rule) => {
			const { selector } = rule;

			if (primary === selector) return;
			if (preservedSelectors.includes(selector)) {
				result.warn(`Cannot replace preserved selector "${selector}"`, { stylelintType: 'invalidOption' });
				return;
			}

			const fix = (() => {
				if (secondaryOptions?.withoutFixer === selector) return undefined;
				if (secondaryOptions?.brokenFixer) return () => {};

				// Repeated prefixes expose a fixer that needs multiple passes.
				if (secondaryOptions?.stripPrefix) {
					return () => (rule.selector = selector.replace(secondaryOptions.stripPrefix, ''));
				}

				return () => (rule.selector = primary);
			})();

			report({
				result,
				ruleName,
				message: messages.rejected(selector),
				node: rule,
				word: selector,
				fix,
			});
		});
	};
};

ruleFunction.ruleName = ruleName;
ruleFunction.messages = messages;
ruleFunction.meta = { fixable: true, url: '' };

const plugin = createPlugin(ruleName, ruleFunction);

export { messages, plugin, ruleName };
