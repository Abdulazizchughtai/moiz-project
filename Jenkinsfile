pipeline {
  agent any
  environment {
    IMAGE_NAME = 'campusflow-portal'
    NOTIFICATION_EMAIL = credentials('campusflow-notification-email')
  }
  stages {
    stage('Install') { steps { sh 'npm ci' } }
    stage('Build') { steps { sh 'npm run build' } }
    stage('Docker image') { steps { sh 'docker build -t $IMAGE_NAME:$BUILD_NUMBER .' } }
  }
  post {
    success { echo "Build ${BUILD_NUMBER} passed. Configure email-ext to notify ${NOTIFICATION_EMAIL}." }
    failure { echo "Build ${BUILD_NUMBER} failed. Configure email-ext to notify ${NOTIFICATION_EMAIL}." }
  }
}
