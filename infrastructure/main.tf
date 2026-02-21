provider "aws" {
  region = var.region
}

# RDS Postgres
resource "aws_db_instance" "digimon_backend_db" {
  allocated_storage    = 20
  engine               = "postgres"
  engine_version       = "15.4"
  instance_class       = var.db_instance_class
  username             = var.db_username
  password             = var.db_password
  db_name              = var.db_name
  skip_final_snapshot  = true
  publicly_accessible  = false
}

# Lambda Function
resource "aws_lambda_function" "digimon_backend_service" {
  function_name = "digimon-backend-service"
  s3_bucket     = var.lambda_s3_bucket
  s3_key        = var.lambda_s3_key
  handler       = var.lambda_handler
  runtime       = var.lambda_runtime
  role          = local.lambda_role_arn

  environment {
    variables = {
      DATABASE_URL = "postgresql://${var.db_username}:${var.db_password}@${aws_db_instance.digimon_backend_db.address}:${aws_db_instance.digimon_backend_db.port}/${var.db_name}"
    }
  }
}
