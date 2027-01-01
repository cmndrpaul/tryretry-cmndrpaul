/** Prints the result of a test class without times, so that everybody sees the same. */
export const runner = { 'runner.py': `import unittest

def run(case):
    """Runs one test class and says what failed."""
    tests = unittest.defaultTestLoader.loadTestsFromTestCase(case)
    result = unittest.TestResult()
    tests.run(result)
    bad = result.failures + result.errors
    for test, trace in bad:
        name = test.id().split(".", 2)[-1]
        why = [x for x in trace.splitlines() if "Error" in x][-1]
        print(f"FAILED {name}: {why}")
    if result.testsRun == 0:
        print("No tests found")
    elif not bad:
        print("All tests passed")
` }
/** Runs the learner's test class against broken versions of the function it tests, and against the right one. */
export const broken = (name: string, cls: string, versions: string[], real = 'real') => `import unittest
def caught(version):
    global ${name}
    ${name} = version
    result = unittest.TestResult()
    unittest.defaultTestLoader.loadTestsFromTestCase(${cls}).run(result)
    if result.testsRun == 0:
        return "no tests"
    return "caught" if result.failures or result.errors else "passed"
print(caught(${real}))
${versions.map((v) => `print(caught(${v}))`).join('\n')}`
