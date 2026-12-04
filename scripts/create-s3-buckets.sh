#!/bin/bash
# Create S3 buckets for Matproof
# Run this script after configuring AWS CLI with the matproof user credentials

echo "Creating S3 buckets in eu-central-1 (Frankfurt)..."

# Main file bucket
aws s3api create-bucket \
    --bucket matproof-prod-files \
    --region eu-central-1 \
    --create-bucket-configuration LocationConstraint=eu-central-1

# Organization assets bucket
aws s3api create-bucket \
    --bucket matproof-prod-assets \
    --region eu-central-1 \
    --create-bucket-configuration LocationConstraint=eu-central-1

# Questionnaire uploads bucket
aws s3api create-bucket \
    --bucket matproof-prod-questionnaires \
    --region eu-central-1 \
    --create-bucket-configuration LocationConstraint=eu-central-1

# Knowledge base bucket
aws s3api create-bucket \
    --bucket matproof-prod-knowledge \
    --region eu-central-1 \
    --create-bucket-configuration LocationConstraint=eu-central-1

echo "Setting bucket policies for public read (optional)..."

# Optional: Enable versioning
aws s3api put-bucket-versioning \
    --bucket matproof-prod-files \
    --versioning-configuration Status=Enabled

aws s3api put-bucket-versioning \
    --bucket matproof-prod-assets \
    --versioning-configuration Status=Enabled

echo "✅ All buckets created successfully!"
echo ""
echo "Buckets created:"
echo "  - matproof-prod-files"
echo "  - matproof-prod-assets"
echo "  - matproof-prod-questionnaires"
echo "  - matproof-prod-knowledge"
