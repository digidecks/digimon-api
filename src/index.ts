import 'dotenv/config';

import { buildApp } from "./app";
import awsLambdaFastify from "@fastify/aws-lambda";

const DEFAULT_PORT = 3000;
const HOST = "0.0.0.0";

const app = buildApp()

app.get("/", async () => {
  return { message: "Hello from Fastify 🚀" };
});

const start = async () => {
  let port = DEFAULT_PORT;

  while (true) {
    try {
      await app.listen({ port, host: HOST });
      console.log(`Backend running at http://localhost:${port}`);
      break; // success, stop loop
    } catch (err: any) {
      if (err.code === "EADDRINUSE") {
        console.warn(`Port ${port} in use, trying ${port + 1}...`);
        port++;
      } else {
        app.log.error(err);
        process.exit(1);
      }
    }
  }
};

// If running locally, start server
if (process.env.AWS_LAMBDA_FUNCTION_NAME === undefined) {
  start();
}

export const handler = awsLambdaFastify(app);

