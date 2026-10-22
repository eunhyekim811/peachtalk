// Linux agent requirements and first-run validation: infra/ci/README.md
pipeline {
    agent { label 'peachtalk-ci' }
    options {
        skipDefaultCheckout(true)
        disableConcurrentBuilds()
        skipStagesAfterUnstable()
        timeout(time: 30, unit: 'MINUTES')
        buildDiscarder(logRotator(numToKeepStr: '15', artifactNumToKeepStr: '5'))
    }
    parameters {
        booleanParam(name: 'BUILD_SERVICE_IMAGES', defaultValue: false,
            description: 'Enable only after ticket 67 provides validated AI/BE Compose build definitions. No push or deployment.')
    }
    stages {
        stage('Checkout') {
            steps {
                deleteDir()
                checkout scm
                script {
                    env.CI_PROJECT = sh(returnStdout: true, script: '''
                        printf '%s' "$JENKINS_URL:$JOB_NAME:$BUILD_NUMBER" | sha256sum | cut -c1-20
                    ''').trim()
                    env.CI_PROJECT = "peachtalk-ci-${env.CI_PROJECT}"
                }
                sh 'mkdir -p .ci-state; git rev-parse HEAD > .ci-state/source-sha.txt'
            }
        }
        stage('Validate environment and Compose') {
            steps { sh 'bash infra/ci/run.sh preflight' }
        }
        stage('Start isolated test database') {
            steps { sh 'bash infra/ci/run.sh start' }
        }
        stage('Backend tests') {
            steps { sh 'bash infra/ci/run.sh backend' }
        }
        stage('AI tests') {
            steps { sh 'bash infra/ci/run.sh ai' }
        }
        stage('Service image build') {
            when { expression { return params.BUILD_SERVICE_IMAGES } }
            steps { sh 'bash infra/ci/run.sh images' }
        }
    }
    post {
        always {
            script {
                if (fileExists('infra/ci/run.sh') && env.CI_PROJECT) {
                    int cleanupStatus = sh(returnStatus: true, script: 'bash infra/ci/run.sh cleanup')
                    if (cleanupStatus != 0) {
                        echo 'CI resource cleanup failed; inspect this build project before the next run.'
                        currentBuild.result = 'FAILURE'
                    }
                }
            }
            junit testResults: 'backend/target/surefire-reports/TEST-*.xml,.ci-state/ai-tests.xml', allowEmptyResults: true
            archiveArtifacts artifacts: '.ci-state/*.txt,.ci-state/*.xml,backend/target/surefire-reports/TEST-*.xml', allowEmptyArchive: true
        }
    }
}
