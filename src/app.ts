import Fastify from "fastify";
import cors from "@fastify/cors";
import routes from "./routes/index";
import fastifyCookie from "@fastify/cookie";




export const buildApp = () => {
  const app = Fastify({ logger: true });

  app.register(fastifyCookie, {
    secret: process.env.COOKIE_SECRET!,
    hook: 'onRequest',
  });

  // register plugins
  app.register(cors, {
    origin: (origin, cb) => {
      if (!origin) return cb(null, true); // allow non-browser requests
      const allowed = [
        "http://localhost:3000",
        "https://digidecks.net"
      ].some(o => origin === o) || /\.digidecks\.net$/.test(origin);
      cb(null, allowed);
    },
    credentials: true, // allow cookies to be sent
  });

  // register routes
  app.register(routes, { prefix: "/api" });

  return app;
}
