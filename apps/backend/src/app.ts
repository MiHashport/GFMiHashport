import Fastify from "fastify";
import { healthRoutes } from "./routes/health.js";
import { webhookRoutes } from "./routes/webhook.js";
import { env } from "./config/env.js";

export function buildApp() {
  const isDev = env.nodeEnv === "development";
  const defaultLogLevel = isDev ? "debug" : "info";
  const logLevel = process.env.LOG_LEVEL ?? defaultLogLevel;

  const app = Fastify({
    logger: {
      level: logLevel,
      transport: isDev
        ? {
            target: "pino-pretty",
            options: {
              translateTime: "HH:MM:ss Z",
              ignore: "pid,hostname",
            },
          }
        : undefined,
      redact: {
        paths: [
          "req.headers.authorization",
          "req.headers['x-wa-token']",
          "req.headers['x-hub-signature-256']",
          "req.headers.cookie",
          "req.headers['set-cookie']",
          "req.query['hub.verify_token']",
          "req.query.token",
          "req.query.secret",
          "req.query.key",
          "*.signerSecretKey",
          "*.walletEncryptionKey",
          "*.whatsappAccessToken",
          "*.whatsappAppSecret",
          "*.whatsappVerifyToken",
          "*.secret",
          "*.token",
          "*.key",
          "*.password",
          "*.privateKey",
          "*.secretKey",
          "signerSecretKey",
          "walletEncryptionKey",
          "whatsappAccessToken",
          "whatsappAppSecret",
          "whatsappVerifyToken",
          "secret",
          "token",
          "key",
          "password",
          "privateKey",
          "secretKey",
        ],
        censor: "[REDACTED]",
      },
    },
  });

  app.register(healthRoutes);
  app.register(webhookRoutes, { prefix: "/webhooks" });

  app.setErrorHandler((error, request, reply) => {
    request.log.error(error);

    const err = error as {
      statusCode?: number;
      validation?: unknown;
      name?: string;
      message: string;
    };
    let statusCode = err.statusCode ?? 500;
    if (err.validation || err.name === "ZodError") {
      statusCode = 400;
    }

    let message = err.message;
    if (statusCode === 500 && env.nodeEnv === "production") {
      message = "Internal Server Error";
    }

    return reply.status(statusCode).send({ error: message });
  });

  app.setNotFoundHandler((request, reply) => {
    return reply.status(404).send({ error: "Not Found" });
  });

  return app;
}
