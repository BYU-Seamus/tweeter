// AI-assisted: see AI-ATTRIBUTION.md on the docs branch.
import {
  AuthResponse, AuthToken, Endpoints, PagedStatusRequest, PagedUserRequest,
  RegisterRequest, Status, Type, User, UserDto,
} from "tweeter-shared";

const userDto: UserDto = {
  firstName: "Allen",
  lastName: "Anderson",
  alias: "@allen",
  imageUrl: "https://example.com/allen.png",
};
const user = new User("Allen", "Anderson", "@allen", userDto.imageUrl);
const token = new AuthToken("test-token", 0);
const status = new Status("Hello @amy https://byu.edu", user, 0);

function acrossJson<T>(value: T): T {
  return JSON.parse(JSON.stringify(value));
}

describe("Shared DTO and API contracts", () => {
  it("serializes public user fields without private backing fields", () => {
    expect(acrossJson(user.dto)).toEqual(userDto);
    expect(Object.keys(user.dto).sort()).toEqual([
      "alias", "firstName", "imageUrl", "lastName",
    ]);
  });

  it("reconstructs a user with domain behavior after a JSON round trip", () => {
    const restored = User.fromDto(acrossJson(userDto));
    expect(restored).toBeInstanceOf(User);
    expect(restored.name).toBe("Allen Anderson");
    expect(restored.equals(user)).toBe(true);
  });

  it("round trips an auth token without losing a zero timestamp", () => {
    expect(acrossJson(token.dto)).toEqual({ token: "test-token", timestamp: 0 });
    const restored = AuthToken.fromDto(acrossJson(token.dto));
    expect(restored).toBeInstanceOf(AuthToken);
    expect(restored.token).toBe("test-token");
    expect(restored.timestamp).toBe(0);
  });

  it("serializes a status using a nested user DTO and no derived segments", () => {
    expect(acrossJson(status.dto)).toEqual({
      post: "Hello @amy https://byu.edu", user: userDto, timestamp: 0,
    });
  });

  it("reconstructs the nested user and recomputes status segments", () => {
    const restored = Status.fromDto(acrossJson(status.dto));
    expect(restored).toBeInstanceOf(Status);
    expect(restored.user).toBeInstanceOf(User);
    expect(restored.user.name).toBe("Allen Anderson");
    expect(restored.equals(status)).toBe(true);
    expect(restored.segments.some(segment => segment.type === Type.alias && segment.text === "@amy")).toBe(true);
    expect(restored.segments.some(segment => segment.type === Type.url && segment.text === "https://byu.edu")).toBe(true);
  });

  it("keeps the existing browser-storage JSON format working", () => {
    expect(JSON.parse(user.toJson())).toEqual({
      _firstName: "Allen", _lastName: "Anderson", _alias: "@allen",
      _imageUrl: "https://example.com/allen.png",
    });
    expect(User.fromJson(user.toJson())?.equals(user)).toBe(true);
    expect(AuthToken.fromJson(token.toJson())?.token).toBe("test-token");
    expect(AuthToken.fromJson(token.toJson())?.timestamp).toBe(0);
    expect(Status.fromJson(status.toJson())?.equals(status)).toBe(true);
    expect(User.fromJson(null)).toBeNull();
  });

  it("supports null first-page cursors and DTO continuation cursors", () => {
    const first: PagedUserRequest = {
      authToken: token.dto, userAlias: "@allen", pageSize: 3, lastItem: null,
    };
    expect(acrossJson(first).lastItem).toBeNull();
    const next: PagedUserRequest = { ...first, lastItem: user.dto };
    expect(acrossJson(next).lastItem).toEqual(userDto);
    const story: PagedStatusRequest = { ...first, lastItem: status.dto };
    expect(acrossJson(story).lastItem?.user).toEqual(userDto);
  });

  it("models registration inputs and authenticated outputs as JSON data", () => {
    const request: RegisterRequest = {
      firstName: "New", lastName: "User", alias: "@new", password: "dummy",
      imageStringBase64: "aQ==", imageFileExtension: "png",
    };
    const response: AuthResponse = { success: true, user: userDto, authToken: token.dto };
    expect(acrossJson(request).imageStringBase64).toBe("aQ==");
    expect(acrossJson(response)).toEqual({
      success: true, user: userDto, authToken: { token: "test-token", timestamp: 0 },
    });
  });

  it("defines distinct paths for all 14 milestone operations", () => {
    const paths = Object.values(Endpoints);
    expect(paths).toHaveLength(14);
    expect(new Set(paths).size).toBe(14);
    expect(paths.every(path => path.startsWith("/"))).toBe(true);
  });
});
