import { FastifyPluginAsync } from "fastify";
import healthRoute from "./health";
import authRoute from "./auth";

const routes: FastifyPluginAsync = async (app) => {
  app.register(healthRoute);
  app.register(authRoute, { prefix: "/auth" });
};

export default routes;
