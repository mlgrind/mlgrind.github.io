import type { Language, TestCase } from "../types";

export function functionNameOf(starterCode: string): string {
  const matches = [...starterCode.matchAll(/def\s+(\w+)\s*\(/g)];
  return matches.length ? matches[matches.length - 1][1] : "solution";
}

// Seed shared by every test run, so random inputs are reproducible.
export const TEST_SEED = 0;

// One harness is used by the worker and the reference-solution tests. Code and
// test inputs are JSON-encoded data, never interpolated as Python source.
//
// language 'pytorch' expects `import torch` to work already: the worker
// installs public/py/torch_shim.py first, the native tests install the shim
// (or use real PyTorch). `torch` is then available to test expressions.
export function testProgram(
  code: string,
  tests: TestCase[],
  functionName: string,
  language: Language = "numpy",
): string {
  return `
import ast as _ast, json as _json, math as _math, random as _random
import functools as _functools, types as _types
import numpy as _np

def _plain(value):
    # Torch tensors (real or shim) become NumPy values; 0-d ones become scalars.
    if not isinstance(value, _np.ndarray) and hasattr(value, 'detach') and hasattr(value, 'numpy'):
        return _plain(_np.asarray(value.detach().numpy()))
    if isinstance(value, _np.ndarray):
        return _plain(value.tolist())
    if isinstance(value, _np.generic):
        return value.item()
    if isinstance(value, dict):
        return {k: _plain(v) for k, v in value.items()}
    if isinstance(value, list):
        return [_plain(v) for v in value]
    if isinstance(value, tuple):
        # Plain tuple, also for subclasses such as torch.Size and named tuples.
        return tuple(_plain(v) for v in value)
    return value

def _equal(actual, expected):
    if isinstance(actual, bool) or isinstance(expected, bool):
        return type(actual) is type(expected) and actual == expected
    if isinstance(actual, (int, float)) and isinstance(expected, (int, float)):
        return _math.isclose(actual, expected, rel_tol=1e-5, abs_tol=1e-6)
    if isinstance(actual, dict) and isinstance(expected, dict):
        return actual.keys() == expected.keys() and all(_equal(actual[k], expected[k]) for k in actual)
    if isinstance(actual, (list, tuple)) and isinstance(expected, (list, tuple)):
        return len(actual) == len(expected) and all(_equal(a, b) for a, b in zip(actual, expected))
    return type(actual) is type(expected) and actual == expected

# Plain-language hints for the mistakes beginners make most. They only add a
# line above the raw result; they never affect whether a test passes.
def _kind(value):
    if hasattr(value, 'detach'):
        return 'a tensor'
    names = {'ndarray': 'a NumPy array', 'tuple': 'a tuple', 'list': 'a list', 'str': 'a string'}
    if isinstance(value, (bool, int, float, _np.generic)):
        return 'a single number'
    return names.get(type(value).__name__)

def _load_hint(error):
    message = str(error)
    if isinstance(error, SyntaxError):
        if 'illegal target for annotation' in message:
            return f"Line {error.lineno}: a line like 'name': value only works inside curly braces. To return named values, write return {{'name': value, ...}}."
        if 'expected an indented block' in message:
            return 'The function has no code yet. Write something under it, or put pass there for now.'
        return f'Python could not read your code, so no tests ran. Check line {error.lineno} and the line above it.'
    return 'Your code stopped with an error before any test could run.'

def _test_hint(error, tree, calls, fn_name):
    hint = _specific_hint(error, tree, calls, fn_name)
    if hint is None and "'NoneType'" in str(error):
        return 'Something here was None. A common cause is a function or method with no return statement.'
    return hint

def _specific_hint(error, tree, calls, fn_name):
    for name, value in calls:
        if value is None:
            return f'{name}() returned nothing. Does it end with a return statement?'
    if isinstance(error, (NameError, KeyError)) and fn_name in (getattr(error, 'name', None), *error.args):
        return f'The tests call {fn_name}(). Keep that function name in your code.'
    if 'as a data type' in str(error) and isinstance(error, TypeError):
        return 'NumPy read the second number as a dtype. Pass the shape as one tuple, such as np.zeros((3, 4)).'
    if not calls or tree is None:
        return None
    name, value = calls[-1]
    keys = [n.slice.value for n in _ast.walk(tree) if isinstance(n, _ast.Subscript) and isinstance(n.slice, _ast.Constant) and isinstance(n.slice.value, str)]
    if not keys:
        return None
    if isinstance(value, dict):
        if isinstance(error, KeyError) and error.args and error.args[0] in keys and error.args[0] not in value:
            have = ', '.join(repr(k) for k in list(value)[:8]) or 'none yet'
            return f'The dictionary from {name}() has no {error.args[0]!r} key. Its keys: {have}.'
        for key in keys:
            # Some answers are legitimately None, so only when the test crashed on it.
            if error is not None and key in value and value[key] is None:
                return f'{key!r} is still None in the dictionary from {name}(). Replace it with your value.'
        return None
    kind = _kind(value)
    if error is not None and kind:
        return f'{name}() should return a dictionary with named keys such as {keys[0]!r}, but it returned {kind}.'
    return None

def _run_submission(payload):
    torch = None
    if payload['language'] == 'pytorch':
        import torch
    def seed():
        _np.random.seed(payload['seed'])
        _random.seed(payload['seed'])
        if torch is not None:
            torch.manual_seed(payload['seed'])
    ns = {'np': _np, 'numpy': _np, '__name__': '__main__'}
    if torch is not None:
        ns['torch'] = torch
    # Bare-argument tests turn lists into arrays of the track's framework.
    as_array = torch.tensor if torch is not None else _np.array
    results = []
    seed()
    try:
        exec(compile(payload['code'], '<solution>', 'exec'), ns)
    except Exception as error:
        hint = _load_hint(error)
        return [{**test, 'passed': False, 'actual': f'{type(error).__name__}: {error}', 'hint': hint} for test in payload['tests']]
    # Tests call the submission's functions through wrappers that note what each
    # returned, for the hints. The submission itself still calls the originals.
    calls = []
    def watch(name, fn):
        @_functools.wraps(fn)
        def call(*args, **kwargs):
            value = fn(*args, **kwargs)
            calls.append((name, value))
            return value
        return call
    watched = {k: watch(k, v) for k, v in ns.items() if isinstance(v, _types.FunctionType) and v.__code__.co_filename == '<solution>'}
    def hint_for(error, tree):
        try:
            return _test_hint(error, tree, calls, payload['functionName'])
        except Exception:
            return None
    for test in payload['tests']:
        seed()
        calls.clear()
        tree = None
        test_ns = {**ns, **watched}
        try:
            expression = test['input'].strip()
            tree = _ast.parse(expression, mode='eval').body
            # Lists, tuples and numeric literals describe function arguments;
            # calls, indexing, comparisons and lambdas are complete expressions.
            arguments = isinstance(tree, (_ast.List, _ast.Tuple, _ast.Constant)) or (isinstance(tree, _ast.UnaryOp) and isinstance(tree.op, (_ast.UAdd, _ast.USub)))
            value = eval(compile(expression, '<test>', 'eval'), test_ns)
            if arguments:
                fn = test_ns[payload['functionName']]
                if isinstance(value, tuple):
                    actual = fn(*[as_array(v) if isinstance(v, list) else v for v in value])
                elif isinstance(value, list):
                    actual = fn(as_array(value))
                else:
                    actual = fn(value)
            else:
                actual = value
            actual = _plain(actual)
            try:
                expected = _ast.literal_eval(test['expected'])
                passed = _equal(actual, expected)
            except (ValueError, SyntaxError):
                passed = str(actual).strip() == test['expected'].strip()
            results.append({**test, 'passed': bool(passed), 'actual': str(actual), 'hint': None if passed else hint_for(None, tree)})
        except Exception as error:
            results.append({**test, 'passed': False, 'actual': f'{type(error).__name__}: {error}', 'hint': hint_for(error, tree)})
    return results

_json.dumps(_run_submission(_json.loads(${JSON.stringify(JSON.stringify({ code, tests, functionName, language, seed: TEST_SEED }))})))
`;
}
