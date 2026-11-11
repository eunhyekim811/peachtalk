// Linux agent requirements and first-run validation: infra/ci/README.md
pipeline {
    agent { label 'peachtalk-ci' }
    options {
        gitLabConnection('gitlab-peachtalk-status')
        copyArtifactPermission('peachtalk-ec2-ci')
        skipDefaultCheckout(true)
        disableConcurrentBuilds()
        skipStagesAfterUnstable()
        timeout(time: 30, unit: 'MINUTES')
        buildDiscarder(logRotator(numToKeepStr: '15', artifactNumToKeepStr: '5'))
    }
    parameters {
        booleanParam(name: 'BUILD_SERVICE_IMAGES', defaultValue: false,
            description: 'dev-ci only: optional service image build. Leave unchecked for ec2-ci artifact deployment.')
    }
    stages {
        stage('Checkout') {
            steps {
                deleteDir()
                script {
                    def checkoutResult = checkout scm
                    String actualSha = sh(returnStdout: true, script: 'git rev-parse HEAD').trim()
                    if (!(actualSha ==~ /[0-9a-f]{40}/) || checkoutResult.GIT_COMMIT != actualSha) {
                        error('SCM revision does not match the checked-out source; status reporting stopped.')
                    }
                    // Automatic event checkout is not enabled by this change.
                    if (env.gitlabAfter && env.gitlabAfter != actualSha) {
                        error('GitLab event SHA differs from checkout; do not report another revision.')
                    }
                    if (env.JOB_NAME == 'peachtalk-ec2-ci') {
                        def causes = currentBuild.getBuildCauses()
                        if (!causes || !causes.every { it._class == 'hudson.model.Cause$UserIdCause' }) {
                            error('ec2-ci deployment requires a manual user build; no webhook/upstream/Replay.')
                        }
                        if (params.BUILD_SERVICE_IMAGES) {
                            error('ec2-ci reuses dev-ci artifacts. BUILD_SERVICE_IMAGES must be false.')
                        }
                    }
                    env.GITLAB_STATUS_SHA = actualSha
                    // Serial builds + a job-specific context keep other jobs separate.
                    env.GITLAB_STATUS_CONTEXT = "jenkins/${env.JOB_NAME}"
                    updateGitlabCommitStatus name: env.GITLAB_STATUS_CONTEXT, state: 'running'
                }
                script {
                    if (env.JOB_NAME != 'peachtalk-ec2-ci') {
                    env.CI_PROJECT = sh(returnStdout: true, script: '''
                        printf '%s' "$JENKINS_URL:$JOB_NAME:$BUILD_NUMBER" | sha256sum | cut -c1-20
                    ''').trim()
                    env.CI_PROJECT = "peachtalk-ci-${env.CI_PROJECT}"
                    }
                }
                sh 'mkdir -p .ci-state; git rev-parse HEAD > .ci-state/source-sha.txt'
            }
        }
        stage('Validate environment and Compose') {
            when { expression { env.JOB_NAME != 'peachtalk-ec2-ci' } }
            steps { sh 'bash infra/ci/run.sh preflight' }
        }
        stage('Start isolated test database') {
            when { expression { env.JOB_NAME != 'peachtalk-ec2-ci' } }
            steps { sh 'bash infra/ci/run.sh start' }
        }
        stage('Backend tests') {
            when { expression { env.JOB_NAME != 'peachtalk-ec2-ci' } }
            steps { sh 'bash infra/ci/run.sh backend' }
        }
        stage('AI tests') {
            when { expression { env.JOB_NAME != 'peachtalk-ec2-ci' } }
            steps { sh 'bash infra/ci/run.sh ai' }
        }
        stage('Service image build') {
            when { expression { return env.JOB_NAME != 'peachtalk-ec2-ci' && params.BUILD_SERVICE_IMAGES } }
            steps { sh 'bash infra/ci/run.sh images' }
        }
        stage('Admin web checks and build') {
            when { expression { env.JOB_NAME != 'peachtalk-ec2-ci' } }
            steps { sh 'bash infra/ci/admin_web.sh build' }
        }
        stage('Fetch successful dev-ci artifacts') {
            when { expression { env.JOB_NAME == 'peachtalk-ec2-ci' } }
            steps {
                copyArtifacts projectName: 'peachtalk-dev-ci', selector: lastSuccessful(stable: true),
                    filter: '.ci-state/admin-manifest.json,.ci-state/admin-dist.tar.gz',
                    target: '.ci-state/incoming', fingerprintArtifacts: true,
                    includeBuildNumberInTargetPath: true, optional: false
                script {
                    env.ADMIN_SOURCE_BUILD = sh(returnStdout: true,
                        script: 'python3.11 infra/ci/deploy_admin.py source-build').trim()
                    currentBuild.description = "Admin artifact: dev-ci #${env.ADMIN_SOURCE_BUILD}, ${env.GITLAB_STATUS_SHA.take(12)}"
                    echo "Admin artifact source: peachtalk-dev-ci #${env.ADMIN_SOURCE_BUILD}"
                }
            }
        }
        stage('Verify and restore admin artifact') {
            when { expression { env.JOB_NAME == 'peachtalk-ec2-ci' } }
            steps { sh 'python3.11 infra/ci/deploy_admin.py restore' }
        }
        stage('Deploy and verify admin web') {
            when { expression { env.JOB_NAME == 'peachtalk-ec2-ci' } }
            steps {
                withCredentials([usernamePassword(credentialsId: 'gitlab-peachtalk-read',
                    usernameVariable: 'ADMIN_GIT_USER', passwordVariable: 'ADMIN_GIT_PASSWORD')]) {
                    withEnv(['ADMIN_DEPLOY_AUTHORIZATION=ec2-ci-success']) {
                        sh 'bash infra/ci/admin_web.sh deploy'
                    }
                }
            }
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
            script {
                if (env.JOB_NAME != 'peachtalk-ec2-ci') {
                    junit testResults: 'backend/api/target/surefire-reports/TEST-*.xml,.ci-state/ai-tests.xml', allowEmptyResults: true
                }
            }
            archiveArtifacts artifacts: '.ci-state/*.txt,.ci-state/*.xml,backend/api/target/surefire-reports/TEST-*.xml', allowEmptyArchive: true
        }
        cleanup {
            archiveArtifacts artifacts: '.ci-state/admin-*.json,.ci-state/admin-dist.tar.gz', allowEmptyArchive: true
            script {
                if (env.GITLAB_STATUS_SHA) {
                    String actualSha = sh(returnStdout: true, script: 'git rev-parse HEAD').trim()
                    if (actualSha != env.GITLAB_STATUS_SHA) {
                        error('Source changed during the build; final status reporting stopped.')
                    }
                    String result = currentBuild.currentResult
                    String state = result == 'SUCCESS' ? 'success' :
                        (result == 'ABORTED' ? 'canceled' : 'failed')
                    echo "GitLab status target: ${env.GITLAB_STATUS_SHA}; result: ${state}"
                    updateGitlabCommitStatus name: env.GITLAB_STATUS_CONTEXT, state: state
                } else {
                    echo 'Checkout was not verified; no GitLab final status was sent.'
                }
            }
        }
    }
}
