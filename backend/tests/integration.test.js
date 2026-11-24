import { before, after, test } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { createDatabase } from "../src/config/database.js";
import { createApp } from "../src/app.js";
import { seed, seedId, demoPassword } from "../src/seed.js";

let db, app;
before(async () => {
  db = await createDatabase({ memory: true, port: 54331, migrate: true });
  await seed(db.prisma);
  app = createApp(db, {
    secret: "a-test-only-secret-".repeat(4),
    limits: false,
  });
});
after(async () => {
  await db?.close();
});
async function token(agent) {
  return (await agent.get("/api/v1/auth/csrf").expect(200)).body.data.csrfToken;
}
async function login(email) {
  const agent = request.agent(app),
    csrf = await token(agent);
  await agent
    .post("/api/v1/auth/login")
    .set("X-CSRF-Token", csrf)
    .send({ email, password: demoPassword })
    .expect(200);
  return agent;
}

test("seeded catalog supports real database filtering and bounded pagination", async () => {
  const r = await request(app)
    .get("/api/v1/products?limit=3&sort=price_asc")
    .expect(200);
  assert.equal(r.body.meta.total, 20);
  assert.equal(r.body.data.length, 3);
  assert(
    r.body.data[0].basePriceCentavosPerKg <=
      r.body.data[1].basePriceCentavosPerKg,
  );
  const f = await request(app)
    .get("/api/v1/products?search=Dinorado&inStock=true")
    .expect(200);
  assert.equal(f.body.meta.total, 1);
  assert.equal(f.body.data[0].availableGrams, 300000);
  assert.equal(
    (await request(app).get("/api/v1/categories").expect(200)).body.meta.total,
    5,
  );
  await request(app).get("/api/v1/products?limit=10000").expect(422);
});
test("authentication hashes passwords, rotates session and rejects role injection", async () => {
  const agent = request.agent(app),
    csrf = await token(agent);
  await agent
    .post("/api/v1/auth/register")
    .set("X-CSRF-Token", csrf)
    .send({
      email: "new@example.test",
      displayName: "New customer",
      password: demoPassword,
      role: "admin",
    })
    .expect(422);
  const r = await agent
    .post("/api/v1/auth/register")
    .set("X-CSRF-Token", csrf)
    .send({
      email: "new@example.test",
      displayName: "New customer",
      password: demoPassword,
    })
    .expect(201);
  assert.equal(r.body.data.user.role, "customer");
  const stored = await db.prisma.users.findUnique({
    where: { email: "new@example.test" },
  });
  assert.notEqual(stored.password_hash, demoPassword);
  assert(stored.password_hash.startsWith("$2"));
  await agent.post("/api/v1/auth/logout").set("X-CSRF-Token", csrf).expect(403);
  await agent
    .post("/api/v1/auth/logout")
    .set("X-CSRF-Token", await token(agent))
    .expect(204);
  await agent.get("/api/v1/auth/me").expect(401);
});
test("wrong credentials return generic 401; writes require CSRF and same origin", async () => {
  const agent = request.agent(app),
    csrf = await token(agent);
  await agent
    .post("/api/v1/auth/login")
    .send({ email: "cy@bigasan.test", password: demoPassword })
    .expect(403);
  await agent
    .post("/api/v1/auth/login")
    .set("X-CSRF-Token", csrf)
    .set("Origin", "https://unlisted.example.test")
    .send({ email: "cy@bigasan.test", password: demoPassword })
    .expect(403);
  const r = await agent
    .post("/api/v1/auth/login")
    .set("X-CSRF-Token", csrf)
    .send({ email: "cy@bigasan.test", password: "wrong" })
    .expect(401);
  assert.equal(r.body.error.code, "INVALID_CREDENTIALS");
  assert(!JSON.stringify(r.body).includes("password_hash"));
});
test("weight-based pricing combines kilo packs and sacks; rejects tampered monetary fields", async () => {
  const agent = request.agent(app),
    csrf = await token(agent),
    small = seedId("Dinorado Select-1000"),
    sack = seedId("Dinorado Select-25000");
  const input = {
    items: [
      { packOptionId: small, quantity: 5 },
      { packOptionId: sack, quantity: 1 },
    ],
  };
  const r = await agent
    .post("/api/v1/quotes")
    .set("X-CSRF-Token", csrf)
    .send(input)
    .expect(200);
  assert.equal(r.body.data.totals.totalWeightGrams, 30000);
  assert.equal(r.body.data.totals.subtotalCentavos, 174000);
  assert.equal(r.body.data.totals.bulkDiscountCentavos, 3480);
  assert.equal(r.body.data.totals.totalCentavos, 175520);
  assert.equal(r.body.data.stockReserved, false);
  await agent
    .post("/api/v1/quotes")
    .set("X-CSRF-Token", csrf)
    .send({ ...input, totalCentavos: 1 })
    .expect(422);
  const split = await agent
    .post("/api/v1/quotes")
    .set("X-CSRF-Token", csrf)
    .send({
      items: [
        { packOptionId: small, quantity: 2 },
        { packOptionId: small, quantity: 3 },
        { packOptionId: sack, quantity: 1 },
      ],
    })
    .expect(200);
  assert.deepEqual(split.body.data.totals, r.body.data.totals);
});
test("out-of-stock, retail pricing and coupon failures use explicit API errors", async () => {
  const agent = await login("cy@bigasan.test"),
    csrf = await token(agent),
    pack = seedId("Dinorado Select-1000");
  const small = await agent
    .post("/api/v1/quotes")
    .set("X-CSRF-Token", csrf)
    .send({ items: [{ packOptionId: pack, quantity: 1 }] })
    .expect(200);
  assert.equal(small.body.data.totals.bulkDiscountCentavos, 0);
  const no = await agent
    .post("/api/v1/quotes")
    .set("X-CSRF-Token", csrf)
    .send({ items: [{ packOptionId: pack, quantity: 301 }] })
    .expect(409);
  assert.equal(no.body.error.code, "OUT_OF_STOCK");
  const coupon = await agent
    .post("/api/v1/quotes")
    .set("X-CSRF-Token", csrf)
    .send({
      items: [{ packOptionId: pack, quantity: 1 }],
      couponCode: "WELCOME5",
    })
    .expect(422);
  assert.equal(coupon.body.error.code, "COUPON_MIN_SPEND");
});
test("cart persists across sessions for one account and is isolated from another", async () => {
  const a = await login("cy@bigasan.test"),
    csrf = await token(a);
  const added = await a
    .post("/api/v1/cart/items")
    .set("X-CSRF-Token", csrf)
    .send({ packOptionId: seedId("Dinorado Select-1000"), quantity: 2 })
    .expect(201);
  assert.equal(added.body.data.items[0].quantity, 2);
  const b = await login("cy@bigasan.test"),
    saved = await b.get("/api/v1/cart").expect(200);
  assert.equal(saved.body.data.items[0].quantity, 2);
  const c = await login("customer@bigasan.test"),
    own = await c.get("/api/v1/cart").expect(200);
  assert.equal(own.body.data.items.length, 0);
  const id = saved.body.data.items[0].id;
  await c
    .patch("/api/v1/cart/items/" + id)
    .set("X-CSRF-Token", await token(c))
    .send({ quantity: 1 })
    .expect(404);
  await b
    .patch("/api/v1/cart/items/" + id)
    .set("X-CSRF-Token", await token(b))
    .send({ quantity: 3 })
    .expect(200);
  await b
    .delete("/api/v1/cart/items/" + id)
    .set("X-CSRF-Token", await token(b))
    .expect(204);
});
test("admin inventory enforces roles and records safe adjustments atomically", async () => {
  await request(app).get("/api/v1/admin/inventory").expect(401);
  const customer = await login("cy@bigasan.test");
  await customer.get("/api/v1/admin/inventory").expect(403);
  const admin = await login("admin@bigasan.test"),
    csrf = await token(admin),
    product = seedId("Dinorado Select");
  await admin
    .post("/api/v1/admin/stock-adjustments")
    .set("X-CSRF-Token", csrf)
    .send({
      productId: product,
      deltaGrams: -301000,
      reason: "Impossible adjustment",
    })
    .expect(409);
  const r = await admin
    .post("/api/v1/admin/stock-adjustments")
    .set("X-CSRF-Token", csrf)
    .send({
      productId: product,
      deltaGrams: 1000,
      reason: "New stock received",
    })
    .expect(201);
  assert.equal(r.body.data.afterGrams, 301000);
  const rows = await db.prisma.stock_movements.findMany({
    where: { product_id: product },
  });
  assert.equal(rows.length, 1);
  assert.equal(rows[0].reason, "New stock received");
});
test("private responses are not cacheable; undocumented operations do not fake success", async () => {
  const agent = await login("cy@bigasan.test"),
    r = await agent.get("/api/v1/cart").expect(200);
  assert.equal(r.headers["cache-control"], "no-store");
  await agent
    .post("/api/v1/checkout")
    .set("X-CSRF-Token", await token(agent))
    .send({})
    .expect(404);
  const publicResponse = await request(app).get("/api/v1/products").expect(200);
  assert(publicResponse.headers["cache-control"].startsWith("public"));
});
