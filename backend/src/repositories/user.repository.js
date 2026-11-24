export class UserRepository {
  constructor(db) {
    this.db = db;
  }
  findEmail(email) {
    return this.db.users.findUnique({ where: { email } });
  }
  create(data) {
    return this.db.users.create({ data });
  }
}
