By default, [`testRule`](/api/test-rule#fixed) runs autofix once for cases with a `fixed` expectation. \
Set `checkIdempotence: true` to run autofix again whenever the first pass changes the CSS.
The test fails if the second pass changes it again.

This check is **disabled** by default for backward compatibility. \
We **strongly recommend** enabling it for the entire project in `createTestUtils`.

```ts
const { createTestRule } = createTestUtils({
  checkIdempotence: true,
});
```
