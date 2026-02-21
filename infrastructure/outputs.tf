output "lambda_arn" {
  value       = aws_lambda_function.auth_service.arn
  description = "ARN of the Auth Service Lambda"
}

output "db_endpoint" {
  value       = aws_db_instance.auth_db.address
  description = "Auth DB endpoint"
}
