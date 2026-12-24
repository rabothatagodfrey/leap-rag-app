@Library('jenkins-shared-library') _

nodeVercelPipeline(
    apps: [
        [
            dir: 'api',
            install: 'npx -y pnpm@12.30.1 install --frozen-lockfile',
            checks: ['npm run lint', 'npm run typecheck'],
            test: 'npm run test:ci',
            build: 'npm run build'
        ],
        [
            dir: 'web',
            install: 'npx -y pnpm@12.30.1 install --frozen-lockfile',
            checks: ['npm run lint'],
            test: 'npm run test:ci',
            build: 'npm run build'
        ]
    ],
    vercelProjectId: 'vercel-project-id',
    smokeUrls: [
        'https://leap-rag-app.vercel.app/health',
        'https://leap-rag-app.vercel.app/health/db'
    ]
)