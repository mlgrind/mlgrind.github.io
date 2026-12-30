// End-of-chapter quizzes. A wrong answer sends `cardId` to the learner's
// flash-card reviews, so every question must match what its card teaches.
// Text fields support `inline code` only. Questions with `prints: true` ask
// what `code` prints; quizzes.test.ts runs that code and checks the answer.

export const RAISES = 'It raises an error';

export interface QuizQuestion {
  id: string;
  prompt: string;
  code?: string;
  prints?: boolean;
  options: string[];
  /** Index of the correct option. */
  answer: number;
  explanation: string;
  cardId: string;
}

export const quizzes: Record<string, QuizQuestion[]> = {
  'numpy-fundamentals': [
    {
      id: 'qz-numpy-axis',
      prompt: 'What does this print?',
      code: `X = np.ones((32, 10))
print(X.mean(axis=0).shape)`,
      prints: true,
      options: ['(32,)', '(1, 10)', '(10,)', '(32, 1)'],
      answer: 2,
      explanation:
        '`axis=0` is the axis that disappears, so averaging over the 32 rows leaves one mean per column. You would get `(1, 10)` with `keepdims=True`.',
      cardId: 'fc-numpy-axis-keepdims',
    },
    {
      id: 'qz-numpy-broadcast',
      prompt: 'What does this print?',
      code: `a = np.zeros((4, 1))
b = np.zeros(3)
print((a + b).shape)`,
      prints: true,
      options: ['(4, 3)', '(4, 1)', '(3, 4)', RAISES],
      answer: 0,
      explanation:
        'Shapes are compared from the right. `(3,)` is treated as `(1, 3)`, then both size-1 axes stretch, giving `(4, 3)`.',
      cardId: 'fc-numpy-broadcasting',
    },
    {
      id: 'qz-numpy-transpose',
      prompt: 'What does this print?',
      code: `x = np.arange(6).reshape(2, 3)
print(x.T[0].tolist(), x.reshape(3, 2)[0].tolist())`,
      prints: true,
      options: ['[0, 1] [0, 1]', '[0, 1] [0, 3]', '[0, 3] [0, 3]', '[0, 3] [0, 1]'],
      answer: 3,
      explanation:
        'Both results have shape `(3, 2)`, but `.T` swaps the axes, so its first row is the first column of `x`. `reshape` keeps the elements in order and only cuts them differently.',
      cardId: 'fc-numpy-reshape-transpose',
    },
    {
      id: 'qz-numpy-view',
      prompt: 'What does this print?',
      code: `a = np.arange(5)
b = a[1:4]
b[0] = 99
c = a[[0, 1]]
c[0] = -1
print(a.tolist())`,
      prints: true,
      options: ['[0, 1, 2, 3, 4]', '[0, 99, 2, 3, 4]', '[-1, 99, 2, 3, 4]', '[-1, 1, 2, 3, 4]'],
      answer: 1,
      explanation:
        'A slice is a view, so writing to `b` changes `a`. Indexing with a list makes a copy, so writing to `c` does not.',
      cardId: 'fc-numpy-view-copy',
    },
    {
      id: 'qz-numpy-dtype',
      prompt: 'What does this print?',
      code: `a = np.array([1, 2, 3])
a[0] = 0.7
print(a.tolist())`,
      prints: true,
      options: ['[0.7, 2.0, 3.0]', '[1, 2, 3]', '[0, 2, 3]', RAISES],
      answer: 2,
      explanation:
        'The array was created with an integer dtype, and assignment never changes the dtype. The 0.7 is silently truncated to 0.',
      cardId: 'fc-numpy-dtype-pitfalls',
    },
  ],
  'pytorch-basics': [
    {
      id: 'qz-pytorch-accumulate',
      prompt: 'What does this print?',
      code: `x = torch.tensor(2.0, requires_grad=True)
for _ in range(2):
    loss = x ** 2
    loss.backward()
print(x.grad.item())`,
      prints: true,
      options: ['4.0', '8.0', '2.0', RAISES],
      answer: 1,
      explanation:
        'Each backward pass computes `2x = 4` and adds it to `x.grad`. Without clearing the gradient in between, the total is 8.',
      cardId: 'fc-pytorch-autograd',
    },
    {
      id: 'qz-pytorch-detach',
      prompt: 'What does this print?',
      code: `x = torch.tensor(3.0, requires_grad=True)
y = x * 2
z = y.detach() * x
z.backward()
print(x.grad.item())`,
      prints: true,
      options: ['12.0', '2.0', '18.0', '6.0'],
      answer: 3,
      explanation:
        '`detach` makes `y` a constant 6 for autograd, so `z = 6x` and the gradient is 6. Without `detach`, `z = 2x²` and the gradient would be `4x = 12`.',
      cardId: 'fc-pytorch-detach',
    },
    {
      id: 'qz-pytorch-loss',
      prompt:
        'A classifier returns raw `logits` of shape `(8, 5)`, and `targets` holds 8 integer class labels. Which call computes the cross-entropy loss correctly?',
      options: [
        'F.cross_entropy(logits, targets)',
        'F.cross_entropy(F.softmax(logits, dim=1), targets)',
        'F.nll_loss(logits, targets)',
        'F.binary_cross_entropy(logits, targets)',
      ],
      answer: 0,
      explanation:
        '`cross_entropy` applies log-softmax itself, so it takes raw logits. Applying softmax first runs without an error but gives the wrong loss, which makes it a hard bug to spot.',
      cardId: 'fc-pytorch-loss',
    },
    {
      id: 'qz-pytorch-step',
      prompt: 'Which of these training loops updates the weights with the gradient of the current batch only?',
      options: [
        'Every batch: zero_grad, forward, loss, step, backward',
        'Every batch: forward, loss, backward, zero_grad, step',
        'Every batch: zero_grad, forward, loss, backward, step',
        'zero_grad once before the loop, then every batch: forward, loss, backward, step',
      ],
      answer: 2,
      explanation:
        'The gradient has to be cleared before `backward` and still be there at `step`. Clearing it only once lets gradients from earlier batches pile up.',
      cardId: 'fc-pytorch-training-loop',
    },
    {
      id: 'qz-pytorch-eval',
      prompt: 'You compute validation accuracy inside `torch.no_grad()` but forget `model.eval()`. What goes wrong?',
      options: [
        'Nothing: no_grad() also switches the model to evaluation mode',
        'Dropout stays on and BatchNorm still uses batch statistics',
        'Gradients are still computed, so it only wastes memory',
        'The optimizer updates the weights on validation data',
      ],
      answer: 1,
      explanation:
        '`no_grad` only stops gradient tracking. `eval` changes how layers such as dropout and BatchNorm behave, so you usually need both.',
      cardId: 'fc-pytorch-train-eval',
    },
  ],
};
