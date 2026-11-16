// AI-assisted: see AI-ATTRIBUTION.md
import { AuthToken, User } from "tweeter-shared";
import { UserService } from "../src/service/UserService";

describe("UserService dummy backend", () => {
  const service = new UserService();
  const token = new AuthToken("dummy", 123);

  it("returns Allen Anderson and an authentication token for login", async () => {
    const [user, authToken] = await service.login("@new", "password");
    expect(user).toBeInstanceOf(User);
    expect(user.alias).toBe("@allen");
    expect(user.name).toBe("Allen Anderson");
    expect(authToken).toBeInstanceOf(AuthToken);
    expect(authToken.token.length).toBeGreaterThan(0);
    expect(Number.isFinite(authToken.timestamp)).toBe(true);
  });

  it("returns the dummy session for registration", async () => {
    const [user, authToken] = await service.register({ alias: "@new", password: "password",
      firstName: "New", lastName: "User", imageStringBase64: "AQID", imageFileExtension: "png" });
    expect(user.alias).toBe("@allen");
    expect(user.name).toBe("Allen Anderson");
    expect(authToken.token.length).toBeGreaterThan(0);
    expect(Number.isFinite(authToken.timestamp)).toBe(true);
  });

  it("finds known users and returns null for missing users", async () => {
    expect((await service.getUser(token, "@amy"))?.name).toBe("Amy Ames");
    expect(await service.getUser(token, "@missing")).toBeNull();
  });

  it("completes logout", async () => {
    await expect(service.logout(token)).resolves.toBeUndefined();
  });
});
