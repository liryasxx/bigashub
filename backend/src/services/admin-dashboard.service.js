import { AppError } from "../middleware/errors.js";

function integer(value) {
  const result = Number(value);

  if (
    !/^\d+$/.test(String(value)) ||
    !Number.isSafeInteger(result)
  ) {
    throw new AppError(
      500,
      "REPORT_VALUE_INVALID",
      "A report total is outside the supported range.",
    );
  }

  return result;
}

const numbers = (row) =>
  Object.fromEntries(
    Object.entries(row).map(([key, value]) => [
      key,
      integer(value),
    ]),
  );

export class AdminDashboardService {
  constructor(repo, clock = () => new Date()) {
    this.repo = repo;
    this.clock = clock;
  }

  async overview(actorId, { period = "month" }) {
    if ((await this.repo.admin(actorId))?.role !== "admin") {
      throw new AppError(
        403,
        "FORBIDDEN",
        "Administrator access is required.",
      );
    }

    const row = await this.repo.report(
      period,
      this.clock().toISOString(),
    );

    const summary = numbers(row.summary);

    return {
      period,
      timeZone: "Asia/Manila",
      start: row.start,
      through: row.through,

      summary: {
        ...summary,
        averageOrderCentavos: summary.paidOrders
          ? Math.round(
              summary.salesCentavos / summary.paidOrders,
            )
          : 0,
      },

      attention: numbers(row.attention),

      topProducts: row.topProducts.map((product) => ({
        ...product,
        weightGrams: integer(product.weightGrams),
        packCount: integer(product.packCount),
      })),

      lowStockThresholdGrams: 25000,
      lowStockTotal: integer(row.lowStockTotal),

      lowStock: row.lowStock.map((product) => ({
        ...product,
        availableGrams: integer(product.availableGrams),
      })),

      daily: row.daily.map((day) => ({
        ...day,
        salesCentavos: integer(day.salesCentavos),
        paidOrders: integer(day.paidOrders),
      })),
    };
  }
}