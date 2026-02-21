variable "region" {
  description = "AWS region to deploy resources in"
  type        = string
  default     = "us-east-2"
}

variable "digimon_api_role_arn" {
  description = "IAM Role ARN from central IAM repo for this service"
  type        = string
}

variable "db_name" {
  description = "Postgres database name"
  type        = string
  default     = "digimon_api_db"
}

variable "db_username" {
  description = "Database username"
  type        = string
  default     = "digimon_api_admin"
}

variable "db_password" {
  description = "Database password"
  type        = string
  sensitive   = true
}

variable "db_instance_class" {
  description = "RDS instance class"
  type        = string
  default     = "db.t3.micro"
}

variable "lambda_s3_bucket" {
  description = "S3 bucket containing zipped Lambda code"
  type        = string
}

variable "lambda_s3_key" {
  description = "S3 key/path for Lambda zip"
  type        = string
}

variable "lambda_handler" {
  description = "Lambda handler function"
  type        = string
  default     = "dist/main.handler"
}

variable "lambda_runtime" {
  description = "Lambda runtime"
  type        = string
  default     = "nodejs20.x"
}
