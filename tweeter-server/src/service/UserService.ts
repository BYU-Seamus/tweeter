// AI-assisted: see AI-ATTRIBUTION.md
import { compare, hash } from "bcryptjs";
import { User, AuthToken, Dto, RegisterRequest } from "tweeter-shared";
import { DAOFactory } from "../dao/DAOFactory";
import { ConflictError } from "../dao/Errors";
import { AuthorizationService } from "./AuthorizationService";
import { registrationImage, validateCredentials } from "./AccountInput";
import { ServiceError } from "./ServiceError";

const PASSWORD_COST = 12;
// A valid dummy hash equalizes bcrypt work for unknown aliases and wrong passwords.
const UNKNOWN_PASSWORD_HASH = "$2b$12$R9h/cIPz0gi.URNNX3kh2OPST9/PgBkqquzi.Ss7KIUgO2t0jWMUW";

export class UserService {
  constructor(private readonly factory: DAOFactory, private readonly authorization: AuthorizationService) {}

  public async login(alias: string, password: string): Promise<[User, AuthToken]> {
    validateCredentials(alias, password);
    const record = await this.factory.users().get(alias);
    const matches = await compare(password, record?.passwordHash ?? UNKNOWN_PASSWORD_HASH);
    if (!record || !matches) throw new ServiceError(401, "Invalid alias or password.");
    return [Dto.toUser(record.profile), await this.authorization.issue(record.profile.alias)];
  }

  public async register(request: RegisterRequest): Promise<[User, AuthToken]> {
    const image = registrationImage(request);
    const passwordHash = await hash(request.password, PASSWORD_COST);
    const uploaded = await this.factory.profileImages().put(image);
    const profile = { alias: request.alias, firstName: request.firstName,
      lastName: request.lastName, imageUrl: uploaded.url };
    try {
      await this.factory.users().create({ profile, passwordHash, followerCount: 0, followeeCount: 0, audienceHistoryReady: true });
    } catch (error) {
      // A transport error can occur after a successful write. Never delete a photo
      // referenced by a committed account, or if its write outcome is still unknown.
      let safeToDelete = false;
      if (error instanceof ConflictError) {
        // SDK retries can report a conflict after the original request committed.
        try { safeToDelete = (await this.factory.users().get(request.alias))?.profile.imageUrl !== uploaded.url; }
        catch { /* Preserve the object when reconciliation is unavailable. */ }
      }
      if (safeToDelete) {
        try { await this.factory.profileImages().delete(uploaded.key); }
        catch { /* Preserve the original failure; cleanup may need reconciliation. */ }
      }
      if (error instanceof ConflictError) throw new ServiceError(409, "Alias is already registered. Please choose another alias or log in.");
      throw error;
    }
    let authToken: AuthToken;
    try { authToken = await this.authorization.issue(profile.alias); }
    catch { throw new ServiceError(500, "Account created, but sign-in failed. Please log in."); }
    return [Dto.toUser(profile), authToken];
  }

  public async logout(authToken: AuthToken): Promise<void> {
    await this.authorization.logout(authToken);
  }

  public async getUser(authToken: AuthToken, alias: string): Promise<User | null> {
    await this.authorization.authorize(authToken);
    const record = await this.factory.users().get(alias);
    return record ? Dto.toUser(record.profile) : null;
  }
}
