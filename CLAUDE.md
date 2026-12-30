# ML Coding Lab - Claude Project Guide

This file contains context and instructions for Claude to work on this project effectively.

## Project Overview

This is a LeetCode/HelloInterview-style web application for learning ML by building. Users can:
- Read problem descriptions and theory introductions
- Write Python code in a Monaco editor
- Execute code in-browser via Pyodide (WebAssembly), in a Web Worker with a 30s timeout and Stop
- Solve every problem in **NumPy** or **PyTorch** (NumPy-backed torch shim, see `docs/TORCH_TRACK.md`); PyTorch Basics opens in PyTorch by default
- Run tests and see pass/fail results
- Edit test cases to experiment with different inputs/expected values
- Track progress across sections
- Use a Python scratchpad to experiment with code (NumPy pre-loaded)
- Submit feedback via in-app form (sends email via Formspree)
- Sign in with Google to sync progress across devices (Firebase Auth + Firestore)

**Live site:** https://mlgrind.dev/
**Repository:** https://github.com/mlgrind/mlgrind.github.io

## Tech Stack

| Technology | Purpose | Version |
|------------|---------|---------|
| React | UI framework | 18.x |
| TypeScript | Type safety | 5.6 |
| Vite | Build tool | 5.x |
| Tailwind CSS | Styling | 3.x |
| Monaco Editor | Code editor | 4.6 |
| Pyodide | In-browser Python | 0.26 |
| React Router | Routing | 6.x |
| Vitest | Testing | 2.x |
| react-markdown | Markdown rendering | 9.x |
| remark-gfm | GitHub Flavored Markdown (tables, etc.) | - |
| react-helmet-async | Dynamic SEO meta tags | 2.x |
| Firebase | Auth + Firestore cloud sync | 11.x |

## Project Structure

```
src/
├── components/           # Reusable UI components
│   ├── Layout/
│   │   ├── Header.tsx   # Top navigation with progress
│   │   ├── Footer.tsx   # Copyright notice and legal links
│   │   ├── Sidebar.tsx  # Section navigation
│   │   └── Layout.tsx   # Main layout wrapper
│   ├── CodeEditor/
│   │   └── CodeEditor.tsx   # Monaco editor wrapper
│   ├── Console/
│   │   └── Console.tsx      # Tests/Output tabs with editable test cases
│   ├── ProblemView/
│   │   ├── ProblemDescription.tsx  # Markdown renderer
│   │   ├── Examples.tsx            # Input/output examples
│   │   └── Hints.tsx               # Progressive hints + solution
│   ├── TestRunner/
│   │   └── TestResults.tsx  # Pass/fail display
│   ├── Progress/
│   │   └── ProgressBar.tsx  # Progress indicator
│   ├── Auth/
│   │   └── UserMenu.tsx     # Google sign-in button / avatar dropdown
│   ├── FeedbackModal/
│   │   └── FeedbackModal.tsx  # Feedback form modal (Formspree)
│   └── SEO/
│       └── SEO.tsx          # Dynamic meta tags component
├── context/
│   ├── AuthContext.tsx      # Firebase auth state (Google sign-in/out)
│   └── ProgressContext.tsx  # Global progress state (localStorage + Firestore sync)
├── lib/
│   ├── pythonProgram.ts     # Test harness (testProgram), shared by the worker and the tests
│   ├── firebase.ts          # Firebase app init, auth, Firestore exports
│   ├── firestoreSync.ts     # Firestore read/write for progress data
│   └── mergeProgress.ts     # Local + cloud progress merge algorithm
├── data/
│   ├── sections.ts          # Section definitions with intros (21 sections)
│   ├── curriculum.ts        # Groups the sections into the 6 parts shown in the sidebar and on the home page
│   └── problems/            # Problem definitions by section (150 problems)
│       ├── pytorch/         # PyTorch tracks, one file per section (Record<problemId, LanguageVariant>)
│       ├── index.ts         # Exports all problems (attaches PyTorch tracks as problem.pytorch)
│       ├── numpy-fundamentals.ts   # Part 1: Foundations
│       ├── python-basics.ts
│       ├── einsum.ts
│       ├── pytorch-basics.ts
│       ├── data-preprocessing.ts   # Part 2: Data
│       ├── supervised-learning.ts  # Part 3: Classical ML
│       ├── unsupervised-learning.ts
│       ├── model-evaluation.ts
│       ├── deep-learning.ts        # Part 4: Deep Learning
│       ├── neural-networks.ts
│       ├── optimization.ts
│       ├── cnn.ts
│       ├── sequence-models.ts
│       ├── transformers.ts
│       ├── llm-generation.ts
│       ├── llm-internals.ts
│       ├── representation-learning.ts
│       ├── generative-models.ts
│       ├── reinforcement-learning.ts
│       ├── post-training.ts
│       ├── e2e-implementations.ts  # Part 5: Capstone
│       └── pytorch-pending/        # Staged PyTorch tracks, not imported yet (see its README)
├── hooks/
│   ├── usePyodide.ts    # Python execution hook
│   └── useProgress.ts   # Progress tracking (if needed separately)
├── pages/
│   ├── HomePage.tsx     # Landing page with section cards
│   ├── SectionPage.tsx  # Section intro + problem list
│   ├── ProblemPage.tsx  # Main coding interface (split-pane)
│   ├── ScratchpadPage.tsx  # Python playground for experimentation
│   ├── TermsPage.tsx    # Terms of Service
│   └── PrivacyPage.tsx  # Privacy Policy
├── types/
│   └── index.ts         # TypeScript interfaces
└── __tests__/           # Test files
```

## Key Files to Understand

### Data Layer
- **`src/data/sections.ts`** - Defines the 21 learning sections organized in 5 parts (Foundations → Data → Classical ML → Deep Learning → Capstone)
- **`src/data/problems/*.ts`** - Problem definitions with descriptions, starter code, test cases, hints, solutions (150 problems total)

### Authentication & Sync
- **`src/lib/firebase.ts`** - Initializes Firebase app from `VITE_FIREBASE_*` env vars. Exports `auth`, `db` (Firestore), `googleProvider`, and `isConfigured` boolean. Gracefully no-ops when env vars are missing.
- **`src/context/AuthContext.tsx`** - React Context wrapping Firebase Auth. Provides `user`, `loading`, `signInWithGoogle` (popup-based), `signOut`, and `useAuth()` hook.
- **`src/lib/firestoreSync.ts`** - `loadProgressFromFirestore(uid)` and `saveProgressToFirestore(uid, progress, userInfo)`. Document path: `users/{uid}`.
- **`src/lib/mergeProgress.ts`** - Per-problem merge: `completed` > `in_progress` > `not_started`. On tie, keeps the more recent `lastAttempt`. PyTorch fields merge separately: `codes.pytorch` follows the more recent `lastAttempt`, `solvedIn` is the union.

### State Management
- **`src/context/ProgressContext.tsx`** - React Context for tracking problem completion, saved code. Stored in localStorage under key `ml-interview-progress`. NumPy code is saved as `code` (backward compatible), PyTorch code as `codes.pytorch`, and `solvedIn` lists the tracks a problem was solved in. When signed in, also syncs to Firestore with debounced writes (2s). Merges local + cloud progress on login.

### Chapter Quizzes
- **`src/data/quizzes.ts`** - 5 questions per section, shown under the problem list by `src/components/Quiz/Quiz.tsx` (NumPy Fundamentals and PyTorch Basics so far). A wrong answer makes the question's flash card due now (`flagCard`). Questions with `prints: true` are executed by `quizzes.test.ts`, which checks the marked answer. Best scores stay in localStorage (`ml-grind-quiz-best-{sectionId}`)

### Python Execution
- **`public/python-worker.js`** - Classic Web Worker that loads Pyodide + NumPy. For PyTorch runs it fetches and installs `public/py/torch_shim.py` on first use only
- **`src/hooks/usePyodide.ts`** - Starts the worker, 30s timeout and Stop (both restart the worker), `runCode`, `runTests(code, tests, functionName, language)`, captures stdout/stderr
- **`src/lib/pythonProgram.ts`** - `testProgram(code, tests, functionName, language)`: the harness used by the worker, `src/__tests__/solutions.test.ts` and `tests/runtime.test.ts`. Fresh namespace per run, `np.random`/`random`/`torch` seeded with 0 before the submission and each test, tensors converted via `.detach().numpy()`, `ast.literal_eval` + tolerant comparison of expected values
- **`public/py/torch_shim.py`** - NumPy-backed `torch` subset with autograd; `install()` registers it as `torch`. Tests: `scripts/test_torch_shim.py`

### Main UI
- **`src/pages/ProblemPage.tsx`** - The main coding interface with split panes (problem description | code editor + console)
- **`src/pages/ScratchpadPage.tsx`** - Python playground for freeform experimentation (accessible via header button, code auto-saves to localStorage key `ml-interview-scratchpad`)
- **`src/components/Console/Console.tsx`** - Console with Tests/Output tabs; users can edit visible test cases to experiment with different inputs

## Current Sections & Problems

Sections are organized in a logical learning progression:

### Part 1: Foundations
| Section | File | Problems |
|---------|------|----------|
| **NumPy Fundamentals** | `numpy-fundamentals.ts` | Array Creation, Indexing, Broadcasting, Aggregations, Reshape/Transpose, Outlier Cleaning and Top-k (hard) |
| **Python Basics for ML** | `python-basics.ts` | Array Sum, Matrix Multiply, Broadcast Add |
| **Einstein Summation** | `einsum.ts` | Basics, Matrix Ops, Batch Ops, Advanced (Multi-Head), Equivalences |
| **PyTorch Basics** | `pytorch-basics.ts` | Tensor Creation, Operations, Autograd Concepts, NN Modules, Loss Functions, ..., Training Loop, Minibatches (DataLoader) |

### Part 2: Data
| Section | File | Problems |
|---------|------|----------|
| **Data Preprocessing** | `data-preprocessing.ts` | Normalize Features, Handle Missing Data, One-Hot Encode, Stratified Split |

### Part 3: Classical ML
| Section | File | Problems |
|---------|------|----------|
| **Supervised Learning** | `supervised-learning.ts` | Linear Regression (GD), Logistic Regression, Logistic (Full), Binary Cross-Entropy, Decision Tree Split, ..., k-NN, Gaussian Naive Bayes, Ridge & Lasso, Gradient Boosting |
| **Unsupervised Learning** | `unsupervised-learning.ts` | K-Means Clustering, PCA Implementation, GMM (EM), DBSCAN |
| **Model Evaluation** | `model-evaluation.ts` | Precision/Recall/F1, Cross-Validation, Confusion Matrix, ROC/AUC, Calibration (ECE) |

### Part 4: Deep Learning
| Section | File | Problems |
|---------|------|----------|
| **Deep Learning Basics** | `deep-learning.ts` | Perceptron, Neural Network Forward, Backpropagation |
| **Neural Networks** | `neural-networks.ts` | Cross-Entropy Loss, MLP Forward, Backprop Gradients, Weight Init, Batch Norm, Dropout |
| **Optimization & Training** | `optimization.ts` | Gradient Clipping (global norm), Dynamic Loss Scaling |
| **CNNs** | `cnn.ts` | Conv Output Size, 2D Convolution, Max Pooling, Flatten Layer, ..., ResNet Residual Block |
| **Sequence Models** | `sequence-models.ts` | Vanilla RNN (forward + BPTT), LSTM Cell, GRU Cell |
| **Transformers** | `transformers.ts` | Scaled Dot-Product Attention, Multi-Head Attention, Positional Encoding, Layer Norm, Causal Mask, ... |
| **LLM Generation & Decoding** | `llm-generation.ts` | Temperature, Top-k, Top-p, Repetition Penalty, KV Cache, Beam Search, Speculative Decoding |
| **LLM Internals** | `llm-internals.ts` | SwiGLU Block, Online Softmax, MoE Routing, Perplexity |
| **Representation Learning & Retrieval** | `representation-learning.ts` | CLIP InfoNCE Loss, Embedding Search, Retrieve & Rerank |
| **Generative Models** | `generative-models.ts` | KL Divergence, VAE Reparameterization, VAE Loss, Diffusion Noise Schedule, Diffusion Forward, DDPM Sampling Step, Classifier-Free Guidance, Flow Matching |
| **Reinforcement Learning** | `reinforcement-learning.ts` | Q-learning to PPO, plus RLHF reward model, DPO, KL penalty, PPO-RLHF |
| **Post-training & Efficiency** | `post-training.ts` | GRPO, Int8 Quantization |

### Part 5: Capstone
| Section | File | Problems |
|---------|------|----------|
| **E2E Implementations** | `e2e-implementations.ts` | 2-Layer MLP (full backprop), Transformer Encoder, VAE, Diffusion Model, CNN, Mini GPT, Tiny ViT |

## Commands

```bash
npm install      # Install dependencies
npm run dev      # Start dev server (http://localhost:5173)
npm run build    # Production build
npm test         # Run tests
npm run seo      # Regenerate sitemap.xml, llms.txt, llms-full.txt from the data
npm run deploy   # Build and deploy to GitHub Pages
```

## Firebase / Environment Setup

Firebase is used for Google Sign-In and cross-device progress sync. The app works without Firebase config (auth features are hidden when `isConfigured` is false).

### Environment Variables

Create `.env.local` (gitignored) with:

```
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=...
VITE_FIREBASE_PROJECT_ID=...
VITE_FIREBASE_STORAGE_BUCKET=...
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=...
```

These are public Firebase identifiers (not secrets). Security is enforced by Firestore rules.

### Firebase Console Requirements

- **Authentication**: Google sign-in provider enabled, `mlgrind.dev` and `mlgrind.github.io` in authorized domains
- **Firestore**: Production mode, `nam5` (US) location
- **Firestore Rules**: Users can only read/write their own `users/{uid}` document

### Provider Nesting Order (src/main.tsx)

```
HelmetProvider > BrowserRouter > AuthProvider > ProgressProvider > App
```

`AuthProvider` must wrap `ProgressProvider` because `ProgressContext` calls `useAuth()`.

## Common Tasks

### Adding a New Problem

1. Edit the appropriate file in `src/data/problems/[section].ts`
2. Add a problem object following this interface:

```typescript
{
  id: 'unique-problem-id',           // URL-safe ID
  title: 'Problem Title',
  section: 'section-id',             // Must match section.id
  difficulty: 'easy' | 'medium' | 'hard',
  description: `## Markdown description...`,
  examples: [
    { input: 'np.array([1,2,3])', output: '6', explanation: 'Sum of elements' }
  ],
  starterCode: `import numpy as np

def function_name(arr):
    # Your code here
    pass
`,
  testCases: [
    { id: '1', description: 'Test name', input: '[1,2,3]', expected: '6', hidden: false },
    { id: '2', description: 'Hidden test', input: '[4,5,6]', expected: '15', hidden: true }
  ],
  hints: ['Hint 1', 'Hint 2'],
  solution: `import numpy as np

def function_name(arr):
    return np.sum(arr)
`
}
```

3. Add the problem ID to the section's `problems` array in `src/data/sections.ts`
4. Include at least one **hidden** test that checks values (not just shapes), so hard-coding the visible answers doesn't pass
5. Add a PyTorch track in `src/data/problems/pytorch/[section].ts` (rules in `docs/TORCH_TRACK.md`: same function and semantics as the NumPy track, expression-based tests only). Every problem has one, and `solutions.test.ts` fails if a problem doesn't
6. Run `npm test`: `src/__tests__/solutions.test.ts` checks every NumPy and PyTorch solution against its own tests with the production harness, and that PyTorch starter code doesn't pass

### Problem Description Best Practices

**Don't put the answer in the description.** Say what to return, not the call that returns it ("the third column as a 1D array", not `arr[:, 2]`), and write formulas in maths notation. Exact code belongs in the later hints. `problems.test.ts` fails if half of a solution's lines appear in its description.

When writing problem descriptions, follow these guidelines to ensure clarity:

#### 1. Always Document Dictionary Return Formats

If a function returns a dictionary, **always** include an "Expected Return Format" section listing all required keys:

```markdown
### Expected Return Format
Return a dictionary with these keys:
- \`'key1'\`: Description of what this contains
- \`'key2'\`: Description of what this contains
- \`'key3'\`: Description of what this contains
```

**Bad example** (vague):
```typescript
examples: [{ output: "{'zeros': array([[0,0,0,0],...]), ...}" }]
```

**Good example** (explicit):
```typescript
description: `
### Expected Return Format
Return a dictionary with these keys:
- \`'zeros'\`: 3x4 array of zeros
- \`'ones'\`: 2x3 array of ones
- \`'arange'\`: array from 0 to 9
`,
examples: [{ output: "{'zeros': shape (3,4), 'ones': shape (2,3), ...}" }]
```

#### 2. Ensure Example Keys Match Solution Keys

The keys shown in examples must exactly match what the solution returns:

**Wrong** (example uses different keys than solution):
```typescript
// Example shows 'shape_4x6' but solution returns 'arr_2d'
examples: [{ output: "{'shape_4x6': (4,6), ...}" }]
solution: `return { 'arr_2d': arr.reshape(4, 6), ... }`
```

**Correct** (keys match):
```typescript
examples: [{ output: "{'arr_2d': shape (4,6), ...}" }]
solution: `return { 'arr_2d': arr.reshape(4, 6), ... }`
```

#### 3. Match Return Type in Docstring to Actual Return

Ensure the docstring's return description matches what the solution actually returns:

**Wrong** (docstring says matrix, but returns scalar):
```python
def initialize_weights(n_in, n_out):
    """
    Returns:
        W: Initialized weight matrix (n_in, n_out)  # Wrong!
    """
    ...
    return round(np.std(W), 4)  # Actually returns scalar
```

**Correct**:
```python
def initialize_weights(n_in, n_out):
    """
    Returns:
        std: Standard deviation of initialized weights (rounded to 4 decimals)
    """
    ...
    return round(np.std(W), 4)
```

#### 4. Organize Dictionary Keys by Category

For functions returning many keys, group them logically:

```markdown
### Expected Return Format
Return a dictionary with these keys:
- **Global**: \`'global_mean'\`, \`'global_std'\`, \`'global_min'\`, \`'global_max'\`, \`'global_sum'\`
- **Row-wise**: \`'row_mean'\`, \`'row_sum'\`
- **Column-wise**: \`'col_mean'\`, \`'col_sum'\`
- **Indices**: \`'argmax'\` (2D index tuple), \`'argmin'\` (2D index tuple)
```

#### 5. Document Cache/Tuple Return Formats

For functions that return tuples with cache values (common in forward pass implementations), **always** document what goes in the cache:

**Bad example** (vague):
```python
def batch_norm_forward(X, gamma, beta, eps=1e-5):
    """
    Returns:
        out: Normalized output
        cache: Values needed for backward pass  # What values?!
    """
```

**Good example** (explicit):
```markdown
### Return Format
Return \`(out, cache)\` where:
- \`out\`: Normalized and scaled output
- \`cache\`: Tuple \`(X, X_norm, mu, var, gamma, eps)\` for backward pass
```

```python
def batch_norm_forward(X, gamma, beta, eps=1e-5):
    """
    Returns:
        out: Normalized output (batch_size, features)
        cache: Tuple (X, X_norm, mu, var, gamma, eps) for backward pass
    """
```

This ensures users know exactly what to store and in what order, which is critical for implementing the backward pass correctly.

### Adding a New Section

**IMPORTANT CHECKLIST** - Follow ALL steps to avoid common mistakes:

1. **Create the problems file** `src/data/problems/new-section.ts`:
   - Define all problems with solutions
   - **VERIFY each solution against test cases** (see "Validating Test Cases" below)

2. **Add section to `src/data/sections.ts`**:
```typescript
{
  id: 'new-section-id',
  title: 'Section Title',
  description: 'Short description for cards',
  introduction: `# Markdown intro with theory...`,
  icon: '🔥',
  problems: ['problem-1', 'problem-2']
}
```

3. **Export from `src/data/problems/index.ts`**:
   - Add import: `import { newSectionProblems } from './new-section';`
   - Add to allProblems: `...newSectionProblems,`
   - Add to exports: `newSectionProblems,`

4. **Update test expectations** in `src/__tests__/problems.test.ts` (currently 21):
   - Update sections count: `expect(sections.length).toBe(N)` where N is new total

4b. **Add the section to a group** in `src/data/curriculum.ts` (`curriculumGroups`), in section order. `src/__tests__/curriculum.test.ts` fails if a section is in no group, in two, or out of order

5. **Verify markdown rendering**:
   - Run `npm run dev` and navigate to the new section
   - Check that tables, code blocks, and formatting render correctly

6. **Run full test suite**: `npm test` - all tests must pass

#### Section Introduction Markdown Requirements

The section introduction uses `ReactMarkdown` with `remarkGfm`. Ensure your markdown includes:

- **Code blocks**: Always specify language for syntax highlighting
  ```markdown
  \`\`\`python
  # Code here
  \`\`\`
  ```

- **Tables**: Use standard markdown table syntax (remarkGfm handles this)
  ```markdown
  | Column 1 | Column 2 |
  |----------|----------|
  | Value 1  | Value 2  |
  ```

- **Inline code**: Use single backticks: \`code\`

### Test Case Format & Guidelines

The harness in `src/lib/pythonProgram.ts` supports two types of test inputs (PyTorch tracks may use only the first):

#### 1. Expression-Based Tests (Recommended)

Use when you need to call the function and check properties of the result:

```typescript
// Check output shape
{ input: 'function_name(np.random.randn(4, 8)).shape', expected: '(4, 8)' }

// Check boolean condition with np.allclose
{ input: 'bool(np.allclose(function_name(np.ones((4,))), np.array([0.25, 0.25, 0.25, 0.25])))', expected: 'True' }

// Access dictionary keys from returned dict
{ input: 'create_arrays()["zeros"].shape', expected: '(3, 3)' }

// Access tuple elements
{ input: 'function_name(x, y)[0].shape', expected: '(4, 8)' }
```

**Detection**: The harness parses `input`: a list, tuple or number literal is treated as function arguments; anything else (calls, indexing, lambdas...) is evaluated as a complete expression.

#### 2. Argument-Based Tests (Simple Cases)

For simple functions where input is passed directly as arguments:

```typescript
// Single array argument
{ input: '[1, 2, 3]', expected: '6' }

// Multiple arguments as tuple
{ input: '([1, 2], [3, 4])', expected: '[[1, 2], [3, 4]]' }

// Dict argument
{ input: '{"key": "value"}', expected: 'result' }
```

#### Critical: Boolean Handling

**ALWAYS wrap boolean comparisons with `bool()`** to avoid NumPy boolean issues:

```typescript
// WRONG - np.allclose returns np.bool_ which stringifies to '1' or '0'
{ input: 'np.allclose(result, expected)', expected: 'True' }  // Will show '1' not 'True'

// CORRECT - wrap with bool()
{ input: 'bool(np.allclose(result, expected))', expected: 'True' }
```

This is because `np.bool_` is a NumPy type that Python's `isinstance(x, int)` catches (since `bool` is a subclass of `int`), causing `1`/`0` output instead of `True`/`False`.

#### Complex Test Setups with Lambda

For tests requiring setup code, use lambda with walrus operator:

```typescript
{
  input: '(lambda: (model := create_mlp([784, 128, 10]), model.forward(np.random.randn(1, 784)).shape)[-1])()',
  expected: '(1, 10)',
}
```

Or multi-step validation:

```typescript
{
  input: `(lambda: (
    x := np.random.randn(2, 4),
    out := function_name(x),
    bool(out.shape == (2, 4) and np.allclose(out.mean(axis=-1), 0, atol=1e-5))
  )[-1])()`,
  expected: 'True',
}
```

#### Common Patterns

| Pattern | Example |
|---------|---------|
| Shape check | `function(input).shape` → `'(4, 8)'` |
| Boolean check | `bool(np.allclose(...))` → `'True'` |
| Dict access | `function()["key"]` → `'value'` |
| Tuple access | `function()[0].shape` → `'(2, 2)'` |
| Rounded float | `round(function(x), 4)` → `'0.1234'` |
| List output | `function(x).tolist()` → `'[[1, 2], [3, 4]]'` |

#### Common Pitfalls to Avoid

1. **Undefined variables**: Never use bare variable names like `zeros_shape` - always call the function: `create_arrays()["zeros"].shape`

2. **NumPy booleans**: Always wrap with `bool()` when comparing with `np.allclose`, `np.all`, `np.any`

3. **Floating point precision**: Use `round(value, N)` or `np.allclose` for float comparisons

4. **Random inputs in expected values**: For random-dependent tests, check shapes/properties, not exact values

5. **Tuple vs List**: Python tuples use `()`, lists use `[]`. Be consistent with expected output format

#### Validating Test Cases

**CRITICAL**: Before adding new problems, you MUST verify solutions work:

**Option 0: Just run the test suite (automatic)**

`src/__tests__/solutions.test.ts` executes every problem's `solution` against its
own `testCases` using the same harness as the in-browser runner, and every
PyTorch track's solution under the torch shim. `npm test`
will fail with the exact problem id, expected value and actual value if a
solution and its tests disagree. This requires a local `python3` with numpy;
without one the suite skips. To check the PyTorch tracks against real PyTorch:
`npx tsx scripts/check-torch-tracks.ts --torch real --python /path/to/python-with-torch`.
`npm run test:runtime` runs the same checks in real Pyodide (needs network).

**Option 1: Manual Testing via Browser**
1. Run the dev server: `npm run dev`
2. Navigate to the problem
3. Click "Show Solution" and copy it to the editor
4. Click "Run Tests" - all tests should pass

**Option 2: Python Script Validation (Recommended for bulk additions)**
When adding multiple problems, create a Python test script to validate all solutions:

```python
import numpy as np

# Copy solution function
def my_function(...):
    # solution code
    pass

# Test against expected values
result = my_function(test_input)
assert str(result) == expected, f"Got {result}, expected {expected}"
```

Run with: `python3 test_script.py`

**Common Test Case Mistakes to Avoid**:

1. **Incorrect expected values**: Always COMPUTE the expected value, don't guess
   - Wrong: Assuming `1 + 0.9*3 = 3.7` (actually 3.7)
   - Right: Actually calculate: `1 + 0.9*3 = 3.7` ✓

2. **Rounding mismatches**: Match the rounding in solution and expected
   - Solution returns `round(x, 2)` → expected should match precision

3. **List vs string representation**: `[[1, 2], [3, 4]]` not `[[1,2],[3,4]]`
   - Python's default spacing matters for string comparison

4. **Off-by-one in formulas**: Double-check mathematical formulas
   - TD error: `r + γ*V(s') - V(s)` (not `r + γ*V(s) - V(s')`)

5. **Tolerance in floating-point tests**: Use `np.allclose` with appropriate `atol`

### Modifying the UI

- **Layout changes**: `src/components/Layout/`
- **Problem page layout**: `src/pages/ProblemPage.tsx` (uses react-split for panes)
- **Editor settings**: `src/components/CodeEditor/CodeEditor.tsx`
- **Vim keys**: `src/lib/vim.ts` (monaco-vim, loaded only when the toggle under the editor is on; stored as `ml-grind-vim-mode`)
- **Styling**: Tailwind classes, theme colors in `tailwind.config.js`

### Markdown Rendering

Problem descriptions use `react-markdown` with `remark-gfm` for GitHub Flavored Markdown support (tables, strikethrough, etc.).

**Key file**: `src/components/ProblemView/ProblemDescription.tsx`

#### Table Support

Tables require:
1. `remark-gfm` plugin (already installed)
2. Custom component renderers for `table`, `thead`, `tbody`, `tr`, `th`, `td`

Example table in problem description:
```markdown
| Einsum | NumPy |
|--------|-------|
| `'ij->'` | `np.sum(A)` |
```

#### Preventing Horizontal Scrolling

The left panel uses the `.problem-panel` CSS class (defined in `src/index.css`) to prevent horizontal overflow:

```css
.problem-panel {
  word-break: break-word;
  overflow-wrap: break-word;
}

.problem-panel pre {
  white-space: pre-wrap;
  word-break: break-all;
  overflow-x: hidden;
}

.problem-panel code {
  word-break: break-all;
}
```

**Key strategies used:**
1. `overflow-x-hidden` on the container
2. `min-w-0` on flex children (fixes flexbox overflow issues)
3. `break-words` / `break-all` on text elements
4. `whitespace-pre-wrap` on `<pre>` tags (allows wrapping while preserving whitespace)

**When adding new components to the problem panel**, ensure they:
- Don't use `whitespace-nowrap` on text that could be long
- Have proper overflow handling
- Use `break-words` or `break-all` for long strings

### Fixing Python Execution Issues

- Test evaluation (expression vs argument tests, comparison, tensor conversion, seeding): `src/lib/pythonProgram.ts`
- Plain-language hints on failed tests (`hint` on `TestResult`): `_load_hint` / `_test_hint` in `src/lib/pythonProgram.ts`, checked against every reference solution in `testHints.test.ts`
- Worker protocol, Pyodide loading, lazy torch shim install: `public/python-worker.js`
- Timeout, Stop, restart: `src/hooks/usePyodide.ts`
- torch API gaps or wrong gradients: `public/py/torch_shim.py`, then `scripts/test_torch_shim.py`
- Function name is extracted from starter code via regex (last `def`, `functionNameOf`)

## Deployment

The site deploys to GitHub Pages via the `gh-pages` npm package:

```bash
npm run deploy   # Builds and pushes to gh-pages branch
```

The `base` path in `vite.config.ts` is set to `/` for GitHub Pages (org site at `mlgrind.github.io`, served on the custom domain `mlgrind.dev` via `public/CNAME`).

## Known Limitations

1. **Pyodide loading time** - First load takes a few seconds to download WebAssembly
2. **Limited Python packages** - Only numpy is pre-loaded; sklearn requires additional loading
3. **PyTorch is a shim** - Real PyTorch has no WebAssembly build; the PyTorch track runs a NumPy-backed subset (unsupported APIs raise a clear `NotImplementedError`, seeded randomness matches NumPy, not real torch). The first PyTorch run downloads the shim (~300 KB)
4. **Execution timeout** - Runs stop after 30 seconds; the worker restarts, so the next run reloads Pyodide
5. **Firestore sync requires sign-in** - Anonymous users still use localStorage only

## Content References

The problem content was developed using these resources:
- [CS231n: Convolutional Neural Networks for Visual Recognition](https://cs231n.github.io/) - Stanford's deep learning course
- [CS231n Course Schedule](https://cs231n.stanford.edu/schedule.html) - Lecture topics and assignments
- [ML Interview Grind](https://twopug.com/interview-prep-ml-grind/) - Common ML interview topics

## Future Improvements to Consider

- Add more ML packages (sklearn, pandas)
- ~~Add user authentication for cloud sync~~ (Done - Firebase Auth + Firestore)
- Add problem difficulty filters
- Add search functionality
- Add code submission history
- Add discussion/comments section
- Add dark/light theme toggle (currently light theme only)
- Add RNN/LSTM section
- Add reinforcement learning basics
- Add more optimization algorithms (SGD variants, Adam details)
- Add GAN implementation section

## Testing

Tests are in `src/__tests__/`:
- `Console.test.tsx` - Console component (editable test cases, tabs, parsing)
- `ProgressContext.test.tsx` - Progress state management
- `problems.test.ts` - Problem data validation
- `solutions.test.ts` - Every NumPy and PyTorch reference solution passes its tests (native python3, torch shim)
- `mergeProgress.test.ts`, `progressCompatibility.test.ts` - Progress merging and old saved data
- `ProblemPage.test.tsx` - Editor persistence and the NumPy | PyTorch toggle
- `tests/runtime.test.ts` (`npm run test:runtime`) - Reference solutions and the torch shim tests in real Pyodide

Run with: `npm test`

## Architecture Decisions

1. **Pyodide over backend** - Eliminates need for server, enables offline use
2. **localStorage + Firestore for progress** - localStorage for all users, Firestore sync when signed in via Google
3. **Monaco Editor** - Feature-rich, familiar to developers
4. **Tailwind CSS** - Rapid styling, consistent design system
5. **React Context over Redux** - Simpler state management for this scale

## SEO & LLM Agent Crawling

The site is optimized for both traditional search engines and LLM-based crawlers.

### SEO Files (in `public/`)

| File | Purpose |
|------|---------|
| `robots.txt` | Crawler permissions, allows all major search engines and LLM bots (GPTBot, Claude-Web, etc.) |
| `sitemap.xml` | Complete URL index of all sections and problems |
| `llms.txt` | Summary for LLM agents - site structure, content overview, key URLs |
| `llms-full.txt` | Comprehensive documentation for LLM agents - all sections, problems, formulas |
| `.well-known/ai-plugin.json` | AI agent discovery file |
| `og-image.svg` | Social sharing preview image |

### Dynamic Meta Tags

The `src/components/SEO/SEO.tsx` component provides dynamic meta tags per page using `react-helmet-async`:

```tsx
import SEO from '../components/SEO/SEO';

// In a page component:
<SEO
  title="Page Title"           // Appended with " | ML Coding Lab"
  description="Page description for search results"
  canonical="/path/to/page"    // Canonical URL path
  keywords="optional, extra, keywords"
/>
```

Each page has customized meta tags:
- **HomePage**: Default site-wide tags
- **SectionPage**: Section title and description
- **ProblemPage**: Problem title, difficulty, and description excerpt
- **ScratchpadPage**: Python playground description
- **TermsPage**: Terms of Service
- **PrivacyPage**: Privacy Policy

### index.html Meta Tags

The `index.html` contains:
- Primary meta tags (title, description, keywords)
- Open Graph tags for Facebook/LinkedIn
- Twitter Card tags
- JSON-LD structured data (WebSite + Course schemas)
- Canonical URL

### Updating SEO Content

When adding new sections or problems:
1. Run `npm run seo` -- sitemap.xml, llms.txt and llms-full.txt are generated
   from `src/data/sections.ts` + `src/data/problems/`, so they never drift
2. Dynamic meta tags are automatic via the SEO component

**Canonical problem URL**: `/problem/{sectionId}/{problemId}`. The bare
`/problem/{problemId}` form is a legacy alias that redirects; do not publish it.

## Legal & Copyright

The project includes copyright protection for educational content.

### License Structure

| Content Type | License | File |
|--------------|---------|------|
| Source code | MIT License | `LICENSE` |
| Educational content | All Rights Reserved | `LICENSE` |

**Educational content** includes problem descriptions, solutions, explanations, test cases, and learning materials. This content may not be reproduced or redistributed without permission.

### Legal Pages

| Page | Route | Purpose |
|------|-------|---------|
| Terms of Service | `/terms` | Usage terms, IP rights, prohibited uses |
| Privacy Policy | `/privacy` | Data collection practices, local storage usage |

### Footer

The `Footer.tsx` component appears on all pages and includes:
- Dynamic copyright year
- Links to Terms and Privacy pages
- GitHub repository link
- License summary text

### Copyright Metadata

Copyright information is included in:
- `index.html` meta tags (`copyright`, `rights`)
- JSON-LD structured data (`copyrightYear`, `copyrightHolder`)
- Footer on every page
