import express from "express";
import { AdminActivityRepository } from "./repositories/admin-activity.repository.js";
import { AdminActivityService } from "./services/admin-activity.service.js";
import { adminActivityControllers } from "./controllers/admin-activity.controller.js";
import { adminActivityRoutes } from "./routes/admin-activity.routes.js";
import { NotificationRepository } from "./repositories/notification.repository.js";
import { NotificationService } from "./services/notification.service.js";
import { notificationControllers } from "./controllers/notification.controller.js";
import { notificationRoutes } from "./routes/notification.routes.js";
import { AdminWebhookRepository } from "./repositories/admin-webhook.repository.js";
import { AdminWebhookService } from "./services/admin-webhook.service.js";
import { adminWebhookControllers } from "./controllers/admin-webhook.controller.js";
import { adminWebhookRoutes } from "./routes/admin-webhook.routes.js";
import { AdminDashboardRepository } from "./repositories/admin-dashboard.repository.js";
import { AdminDashboardService } from "./services/admin-dashboard.service.js";
import { adminDashboardControllers } from "./controllers/admin-dashboard.controller.js";
import { adminDashboardRoutes } from "./routes/admin-dashboard.routes.js";

import { AdminCouponRepository } from "./repositories/admin-coupon.repository.js";
import { AdminCouponService } from "./services/admin-coupon.service.js";
import { adminCouponControllers } from "./controllers/admin-coupon.controller.js";
import { adminCouponRoutes } from "./routes/admin-coupon.routes.js";

import { AdminProductRepository } from "./repositories/admin-product.repository.js";
import { AdminProductService } from "./services/admin-product.service.js";
import { adminProductControllers } from "./controllers/admin-product.controller.js";
import { adminProductRoutes } from "./routes/admin-product.routes.js";
import session from "express-session";
import connectPg from "connect-pg-simple";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import swaggerUi from "swagger-ui-express";
import YAML from "yaml";
import { readFileSync } from "node:fs";
import path from "node:path";

import { projectRoot } from "./config/database.js";

import {
  AppError,
  ok,
  requestId,
  errorHandler,
} from "./middleware/errors.js";

import { csrfGuard } from "./middleware/security.js";

import { CatalogRepository } from "./repositories/catalog.repository.js";
import { UserRepository } from "./repositories/user.repository.js";
import { CartRepository } from "./repositories/cart.repository.js";
import { OrderRepository } from "./repositories/order.repository.js";
import { PaymentRepository } from "./repositories/payment.repository.js";
import { MayaWebhookRepository } from "./repositories/maya-webhook.repository.js";
import { AdminOrderRepository } from "./repositories/admin-order.repository.js";
import { AiCatalogRepository } from "./repositories/ai-catalog.repository.js";

import { AuthService } from "./services/auth.service.js";
import { CatalogService } from "./services/catalog.service.js";
import { PricingService } from "./services/pricing.service.js";
import { CartService } from "./services/cart.service.js";
import { InventoryService } from "./services/inventory.service.js";
import { ReservationService } from "./services/reservation.service.js";
import { CheckoutService } from "./services/checkout.service.js";
import { OrderService } from "./services/order.service.js";
import { PaymentService } from "./services/payment.service.js";
import { MayaWebhookService } from "./services/maya-webhook.service.js";
import { AdminOrderService } from "./services/admin-order.service.js";
import { RiceAssistantService } from "./services/rice-assistant.service.js";

import { controllers } from "./controllers/controllers.js";
import { orderControllers } from "./controllers/order.controller.js";
import { paymentControllers } from "./controllers/payment.controller.js";
import { mayaWebhookControllers } from "./controllers/maya-webhook.controller.js";
import { adminOrderControllers } from "./controllers/admin-order.controller.js";
import { aiControllers } from "./controllers/ai.controller.js";

import { apiRoutes } from "./routes/api.routes.js";
import { orderRoutes } from "./routes/order.routes.js";
import { paymentRoutes } from "./routes/payment.routes.js";
import { mayaWebhookRoutes } from "./routes/maya-webhook.routes.js";
import { adminOrderRoutes } from "./routes/admin-order.routes.js";
import { aiRoutes } from "./routes/ai.routes.js";

import { CheckoutQuoteToken } from "./utils/checkout-token.js";
import { verifyMayaWebhook } from "./utils/maya-webhook-signature.js";

export function createApp(
  db,
  {
    secret,
    origin = "http://localhost:3001",
    production = false,
    limits = true,
    mayaProvider = null,
    aiProvider = null,
    mayaWebhookVerifier = verifyMayaWebhook,
  } = {},
) {
  if (!secret || secret.length < 32) {
    throw new Error(
      "A session secret of at least 32 characters is required.",
    );
  }

  const app = express();

  app.disable("x-powered-by");

  if (production) {
    app.set("trust proxy", 1);
  }

  app.use(
    requestId,
    helmet({
      contentSecurityPolicy: production ? undefined : false,
    }),
  );

  app.get("/health", (req, res) =>
    ok(res, {
      status: "ok",
      apiVersion: "v1",
    }),
  );

  const catalogRepo = new CatalogRepository(db.prisma);

  const catalog = new CatalogService(catalogRepo);

  const pricing = new PricingService(
    catalogRepo,
    db.prisma,
  );

  const auth = new AuthService(
    new UserRepository(db.prisma),
  );

  const cart = new CartService(
    new CartRepository(db.prisma),
    pricing,
    db.prisma,
  );

  const inventory = new InventoryService(db.prisma);

  const orderRepo = new OrderRepository(db.prisma);

  const reservations = new ReservationService(orderRepo);

  const checkout = new CheckoutService(
    orderRepo,
    pricing,
    reservations,
    new CheckoutQuoteToken(secret),
  );

  const orders = new OrderService(
    orderRepo,
    reservations,
    Boolean(mayaProvider),
  );

  const payments = new PaymentService(
    new PaymentRepository(db.prisma),
    mayaProvider,
    reservations,
    origin,
  );

  const webhooks = new MayaWebhookService(
    new MayaWebhookRepository(db.prisma),
    payments,
    mayaWebhookVerifier,
  );

  const adminOrders = new AdminOrderService(
    new AdminOrderRepository(db.prisma),
  );

  const riceAssistant = new RiceAssistantService(
    new AiCatalogRepository(db.prisma),
    aiProvider,
  );

  app.locals.reservations = reservations;
  app.locals.payments = payments;
  app.locals.webhooks = webhooks;
  app.locals.riceAssistant = riceAssistant;

  const limiter = (limit, windowMs) =>
    limits
      ? rateLimit({
          limit,
          windowMs,
          standardHeaders: "draft-7",
          legacyHeaders: false,

          handler: (req, res, next) =>
            next(
              new AppError(
                429,
                "RATE_LIMITED",
                "Too many requests. Please try again later.",
              ),
            ),
        })
      : (req, res, next) => next();

  // Signed Maya callbacks are handled before browser CSRF checks.
  app.use(
    "/api/v1/payments/maya/webhook",
    mayaWebhookRoutes(
      mayaWebhookControllers(webhooks),
      limiter(120, 60000),
    ),
  );

  const PgStore = connectPg(session);

  const store = new PgStore({
    pool: db.pool,
    tableName: "sessions",
    createTableIfMissing: false,
    pruneSessionInterval: false,
  });

  app.locals.sessionStore = store;

  app.use(
    "/api/v1",
    express.json({ limit: "32kb" }),

    session({
      name: "bigashub.sid",
      secret,
      store,
      resave: false,
      saveUninitialized: false,

      cookie: {
        httpOnly: true,
        secure: production,
        sameSite: "lax",
        maxAge: 2 * 60 * 60 * 1000,
      },
    }),

        (req, res, next) => {
      if (req.aborted || res.destroyed || req.socket?.destroyed) {
        return;
      }

      res.set("Cache-Control", "no-store");
      next();
    },

    csrfGuard(origin),
  );

  app.use("/api/v1", limiter(300, 60000));

  const activity = new AdminActivityService(new AdminActivityRepository(db.prisma));
const c = controllers({ auth, catalog, catalogRepo, cart, inventory, activity });

  app.use(
    "/api/v1",
    apiRoutes(c, {
      authLimiter: limiter(12, 15 * 60000),

      quoteController: async (req, res) =>
        ok(
          res,
          await pricing.quote(
            req.validated.body,
            req.session.user?.id,
          ),
        ),
    }),
  );

  app.use(
    "/api/v1",
    orderRoutes(
      orderControllers({
        checkout,
        orders,
      }),
    ),
  );

  app.use(
    "/api/v1",
    paymentRoutes(
      paymentControllers(payments),
      limiter(5, 60000),
      limiter(12, 60000),
    ),
  );

  app.use(
    "/api/v1/admin/orders",
    adminOrderRoutes(
      adminOrderControllers(adminOrders),
    ),
  );

  app.use(
    "/api/v1/ai",
    aiRoutes(
      aiControllers(riceAssistant),
      limiter(6, 60000),
    ),
  );

    app.use(
    "/api/v1/admin/products",
    adminProductRoutes(
      adminProductControllers(
        new AdminProductService(
          new AdminProductRepository(db.prisma),
        ),
      ),
    ),
  );

    app.use(
    "/api/v1/admin/coupons",
    adminCouponRoutes(
      adminCouponControllers(
        new AdminCouponService(
          new AdminCouponRepository(db.prisma),
        ),
      ),
    ),
  );

  app.use(
    "/api/v1/admin/dashboard",
    adminDashboardRoutes(
      adminDashboardControllers(
        new AdminDashboardService(
          new AdminDashboardRepository(db.prisma),
        ),
      ),
    ),
  );

  app.use(
    "/api/v1/admin/webhook-events",
    adminWebhookRoutes(
      adminWebhookControllers(
        new AdminWebhookService(
          new AdminWebhookRepository(db.prisma),
        ),
      ),
    ),
  );

  app.use(
    "/api/v1/notifications",
    notificationRoutes(
      notificationControllers(
        new NotificationService(
          new NotificationRepository(db.prisma),
        ),
      ),
    ),
  );

  app.use("/api/v1/admin/activity", adminActivityRoutes(adminActivityControllers(activity)));
app.use("/api", () => {
    throw new AppError(
      404,
      "NOT_FOUND",
      "This API endpoint is unavailable.",
    );
  });

  const spec = YAML.parse(
    readFileSync(
      path.join(projectRoot, "backend/openapi.yaml"),
      "utf8",
    ),
  );

  app.use(
    "/api-docs",
    swaggerUi.serve,
    swaggerUi.setup(spec, {
      customSiteTitle: "BigasHub API",
    }),
  );

  app.use(errorHandler);

  return app;
}