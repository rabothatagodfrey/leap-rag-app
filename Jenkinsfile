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
    }

    post {
        success {
            echo 'Leap passed: it installs, checks and builds.'
        }
        failure {
            echo 'Leap failed: open the red stage and read its log.'
        }
    }
}
