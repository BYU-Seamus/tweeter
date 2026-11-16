// AI-assisted: see AI-ATTRIBUTION.md
import { AuthToken, Dto, Status, User } from "tweeter-shared";

describe("DTO serialization", () => {
  it("reconstructs statuses and nested users with their domain behavior", () => {
    const user = new User("A", "B", "@a", "image");
    const status = new Status("Hi @b https://byu.edu", user, 123);
    const restored = Dto.toStatus(JSON.parse(JSON.stringify(Dto.status(status))));
    expect(restored).toBeInstanceOf(Status);
    expect(restored.equals(status)).toBe(true);
    expect(restored.user).toBeInstanceOf(User);
    expect(restored.segments.length).toBeGreaterThan(1);
    expect(User.fromJson(user.toJson())?.equals(user)).toBe(true);
  });

  it("reconstructs token values after a JSON round trip", () => {
    const token = new AuthToken("abc", 123);
    const restored = Dto.toToken(JSON.parse(JSON.stringify(Dto.token(token))));
    expect(restored).toBeInstanceOf(AuthToken);
    expect(restored.token).toBe("abc");
    expect(restored.timestamp).toBe(123);
  });
});
