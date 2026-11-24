import bcrypt from "bcryptjs";
import { AppError } from "../middleware/errors.js";
export const userDto = (u) => ({
  id: u.id,
  email: u.email,
  displayName: u.display_name,
  role: u.role,
});
export class AuthService {
  constructor(repo) {
    this.repo = repo;
    this.dummy = bcrypt.hash("not-a-real-account", 12);
  }
  async register(input) {
    if (Buffer.byteLength(input.password) > 72)
      throw new AppError(
        422,
        "VALIDATION_FAILED",
        "Use a password of at most 72 UTF-8 bytes.",
      );
    if (await this.repo.findEmail(input.email))
      throw new AppError(
        409,
        "ALREADY_EXISTS",
        "That email is already registered.",
      );
    const user = await this.repo.create({
      email: input.email,
      display_name: input.displayName,
      password_hash: await bcrypt.hash(input.password, 12),
      role: "customer",
    });
    return userDto(user);
  }
  async login(input) {
    const user = await this.repo.findEmail(input.email);
    const good = await bcrypt.compare(
      input.password,
      user?.password_hash || (await this.dummy),
    );
    if (!user || !good)
      throw new AppError(
        401,
        "INVALID_CREDENTIALS",
        "The email or password is incorrect.",
      );
    return userDto(user);
  }
}
