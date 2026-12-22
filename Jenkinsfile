pipeline {
    agent any

    tools {
        nodejs 'node22'
    }

    environment {
        CI = 'true'
        NEXT_TELEMETRY_DISABLED = '1'
    }

    options {
        timeout(time: 20, unit: 'MINUTES')
        disableConcurrentBuilds()
        buildDiscarder(logRotator(numToKeepStr: '10'))
    }

    stages {
        stage('Install') {
            steps {
                dir('api') {
                    sh 'npx -y pnpm@12.30.1 install --frozen-lockfile'
                }
                dir('web') {
                    sh 'npx -y pnpm@12.30.1 install --frozen-lockfile'
                }
            }
        }

        stage('Check code') {
            steps {
                dir('api') {
                    sh 'npm run typecheck'
                }
                dir('web') {
                    sh 'npm run lint'
                }
            }
        }

        stage('Build') {
            steps {
                dir('api') {
                    sh 'npm run build'
                }
                dir('web') {
                    sh 'npm run build'
                }
            }
        }

        // Only runs if every stage above passed, and only for main
        stage('Deploy') {
            when {
                expression { env.GIT_BRANCH == 'origin/main' }
            }
            environment {
                VERCEL_TOKEN = credentials('vercel-token')
                VERCEL_ORG_ID = credentials('vercel-org-id')
                VERCEL_PROJECT_ID = credentials('vercel-project-id')
            }
            steps {
                sh 'npx -y vercel@69.7.0 deploy --prod --yes'
            }
        }

        //smoke test stage to verify that the deployed app is working
        stage('Smoke Test') {
            when {
                expression { env.GIT_BRANCH == 'origin/main' }
            }
            steps {
                sh 'curl -fsS --retry 5 --retry-delay 5 https://https://leap-rag-app.vercel.app/health'
                sh 'curl -fsS --retry 5 --retry-delay 5 https://leap-rag-app.vercel.app/health/db'
            }
        }
    }

    post {
        success {
            echo 'Leap passed every stage.'
        }
        failure {
            echo 'Leap failed: open the red stage and read its log.'
        }
    }
}
