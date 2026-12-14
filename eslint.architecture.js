/**
 * The structure described in docs/backend-principles.md and docs/frontend-principles.md, as rules
 * that fail `npm run lint`. Each message says what to do instead.
 */

// Two rules do the same job, because ESLint keeps only the last setting of a rule for each file.
// One guards the layers, the other keeps features apart, and some files need both.
const layer = (files, ...patterns) => ({
  files,
  rules: { '@typescript-eslint/no-restricted-imports': ['error', { patterns }] },
});
const feature = (files, group, message) => ({
  files,
  rules: { 'no-restricted-imports': ['error', { patterns: [{ group, message }] }] },
});

const backend = [
  layer(
    ['backend/src/**/*.service.ts'],
    {
      group: ['express', 'pg', '**/db/**', '**/*.routes.js'],
      message: 'A service holds business rules only. HTTP belongs in routes, SQL in a repository.',
    },
    {
      group: ['**/*.repository.js'],
      allowTypeImports: true,
      message: 'Import only the type. The repository itself is passed in from app.ts.',
    },
  ),
  layer(['backend/src/**/*.routes.ts'], {
    group: ['pg', '**/db/**', '**/*.repository.js'],
    message: 'Routes call a service. They never reach the database directly.',
  }),
  layer(['backend/src/**/*.repository.ts'], {
    group: ['express', '**/*.service.js', '**/*.routes.js'],
    message: 'A repository only stores and fetches data. Rules belong in the service.',
  }),
  feature(
    ['backend/src/orders/**'],
    ['**/auth/**'],
    'Features do not import each other. Connect them in app.ts, or move shared code to lib/.',
  ),
  feature(
    ['backend/src/auth/**'],
    ['**/orders/**'],
    'Features do not import each other. Connect them in app.ts, or move shared code to lib/.',
  ),
  {
    files: ['backend/src/{auth,lib,orders}/**', 'backend/src/app.ts'],
    ignores: ['**/*.repository.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: "CallExpression[callee.property.name='query']",
          message: 'Database queries belong in a *.repository.ts file.',
        },
      ],
      'no-console': 'error', // Inside a request, use req.log.
    },
  },
];

const frontend = [
  {
    files: ['frontend/src/**'],
    ignores: ['frontend/src/api/http.ts'],
    rules: {
      'no-restricted-globals': [
        'error',
        {
          name: 'fetch',
          message: 'Use request() from api/http.ts, which adds the token and readable errors.',
        },
      ],
    },
  },
  layer(['frontend/src/{components,views}/**'], {
    group: ['**/api/orders', '**/api/auth'],
    message: 'Components call a store action. Only stores talk to the API.',
  }),
  layer(['frontend/src/{api,stores,utils}/**'], {
    group: ['**/components/**', '**/views/**'],
    message: 'Data code must not depend on what is on screen.',
  }),
];

export default [...backend, ...frontend];
