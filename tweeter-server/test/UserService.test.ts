// AI-assisted: see AI-ATTRIBUTION.md
import { compare, hash } from "bcryptjs";
import { AuthToken, Dto, RegisterRequest, User } from "tweeter-shared";
import { anything, capture, deepEqual, instance, mock, verify, when } from "@typestrong/ts-mockito";
import { DAOFactory } from "../src/dao/DAOFactory";
import { UserDAO } from "../src/dao/UserDAO";
import { ProfileImageDAO, MAX_PROFILE_IMAGE_BYTES } from "../src/dao/ProfileImageDAO";
import { ConflictError, InvalidStorageInputError, StorageError } from "../src/dao/Errors";
import { UserRecord } from "../src/dao/Records";
import { AuthorizationService } from "../src/service/AuthorizationService";
import { UserService } from "../src/service/UserService";

describe("persistent UserService", () => {
  let users: UserDAO, images: ProfileImageDAO, authorization: AuthorizationService, service: UserService;
  let passwordHash: string;
  const token = new AuthToken("server-token", 1000);
  const profile = { alias: "@new", firstName: "New", lastName: "User", imageUrl: "https://images.test/new.png" };
  const registration: RegisterRequest = { ...profile, password: "correct password", imageStringBase64: "iVBORw0KGgo=", imageFileExtension: "PNG" };
  const record = (): UserRecord => ({ profile, passwordHash, followerCount: 0, followeeCount: 0 });
  beforeAll(async () => { passwordHash = await hash(registration.password, 12); });
  beforeEach(() => {
    const factory = mock<DAOFactory>();
    users = mock<UserDAO>(); images = mock<ProfileImageDAO>(); authorization = mock<AuthorizationService>();
    when(factory.users()).thenReturn(instance(users));
    when(factory.profileImages()).thenReturn(instance(images));
    when(images.put(anything())).thenResolve({ key: "image/own.png", url: profile.imageUrl });
    when(authorization.issue(profile.alias)).thenResolve(token);
    when(authorization.authorize(anything())).thenResolve(profile.alias);
    service = new UserService(instance(factory), instance(authorization));
  });

  it("registers the supplied profile, salted hash and zero counters, then issues a session", async () => {
    const [user, authToken] = await service.register(registration);
    expect(user).toBeInstanceOf(User);
    expect(Dto.user(user)).toEqual(profile);
    expect(authToken).toBe(token);
    const [created] = capture(users.create).last();
    expect(created).toMatchObject({ profile, followerCount: 0, followeeCount: 0 });
    expect(created.passwordHash).toMatch(/^\$2[ab]\$12\$/);
    expect(created.passwordHash).not.toBe(passwordHash);
    expect(await compare(registration.password, created.passwordHash)).toBe(true);
    expect(capture(images.put).last()[0]).toEqual({ bytes: Buffer.from(registration.imageStringBase64, "base64"), contentType: "image/png" });
    expect(JSON.stringify(Dto.user(user))).not.toContain("password");
    verify(authorization.issue(profile.alias)).once();
    verify(images.delete(anything())).never();
  });

  it("logs in with stored credentials and returns only the public profile", async () => {
    when(users.get(profile.alias)).thenResolve(record());
    const [user, authToken] = await service.login(profile.alias, registration.password);
    expect(Dto.user(user)).toEqual(profile);
    expect(authToken).toBe(token);
    expect(Object.keys(Dto.user(user)).sort()).toEqual(["alias", "firstName", "imageUrl", "lastName"]);
  });

  it.each([false, true])("uses the same credential error for missing users and wrong passwords (present: %s)", async present => {
    when(users.get(profile.alias)).thenResolve(present ? record() : null);
    await expect(service.login(profile.alias, "wrong")).rejects.toMatchObject({ statusCode: 401, message: "Invalid alias or password." });
    verify(authorization.issue(anything())).never();
  });

  it.each(["x".repeat(73), "é".repeat(37)])("rejects passwords exceeding bcrypt's byte limit", async password => {
    await expect(service.login(profile.alias, password)).rejects.toMatchObject({ statusCode: 400 });
    await expect(service.register({ ...registration, password })).rejects.toMatchObject({ statusCode: 400 });
    verify(users.get(anything())).never();
    verify(images.put(anything())).never();
  });

  it.each([
    { imageStringBase64: "%%%" }, { imageFileExtension: "svg" }, { imageFileExtension: "__proto__" },
    { firstName: " " }, { alias: "@bad/name" }, { imageStringBase64: "A".repeat(4 * Math.ceil(MAX_PROFILE_IMAGE_BYTES / 3) + 4) },
    { imageStringBase64: Buffer.alloc(MAX_PROFILE_IMAGE_BYTES + 1).toString("base64") }
  ])("rejects invalid registration input before upload", async fields => {
    await expect(service.register({ ...registration, ...fields })).rejects.toMatchObject({ statusCode: 400 });
    verify(images.put(anything())).never();
    verify(users.create(anything())).never();
  });

  it("does not create an account or session when upload fails", async () => {
    when(images.put(anything())).thenReject(new InvalidStorageInputError("Invalid image signature"));
    await expect(service.register(registration)).rejects.toThrow("Invalid image signature");
    verify(users.create(anything())).never();
    verify(authorization.issue(anything())).never();
  });

  it("cleans up only its own image on atomic alias conflict", async () => {
    when(users.create(anything())).thenReject(new ConflictError());
    await expect(service.register(registration)).rejects.toMatchObject({ statusCode: 409 });
    verify(images.delete("image/own.png")).once();
    verify(authorization.issue(anything())).never();
  });

  it("preserves the photo after a transport failure even if a read would currently be absent", async () => {
    when(users.create(anything())).thenReject(new StorageError("write failed"));
    when(users.get(profile.alias)).thenResolve(null);
    await expect(service.register(registration)).rejects.toThrow("write failed");
    verify(images.delete(anything())).never();
  });

  it.each(["committed", "unknown"])("preserves the photo after a retried %s account write reports conflict", async outcome => {
    when(users.create(anything())).thenReject(new ConflictError());
    if (outcome === "committed") when(users.get(profile.alias)).thenResolve(record());
    else when(users.get(profile.alias)).thenReject(new StorageError());
    await expect(service.register(registration)).rejects.toMatchObject({ statusCode: 409 });
    verify(images.delete(anything())).never();
    verify(authorization.issue(anything())).never();
  });

  it("retains the original failure if compensating cleanup also fails", async () => {
    when(users.create(anything())).thenReject(new ConflictError());
    when(images.delete(anything())).thenReject(new StorageError());
    await expect(service.register(registration)).rejects.toMatchObject({ statusCode: 409 });
  });

  it("preserves a committed account and photo when session issuance fails and explains login recovery", async () => {
    when(authorization.issue(anything())).thenReject(new StorageError());
    await expect(service.register(registration)).rejects.toMatchObject({ statusCode: 500, message: expect.stringContaining("Please log in") });
    verify(users.create(anything())).once();
    verify(images.delete(anything())).never();
  });

  it.each([true, false])("loads a public profile or null after authorization (present: %s)", async present => {
    when(users.get("@target")).thenResolve(present ? record() : null);
    const found = await service.getUser(token, "@target");
    expect(found ? Dto.user(found) : null).toEqual(present ? profile : null);
    verify(authorization.authorize(deepEqual(token))).once();
  });

  it("rejects unauthorized profile reads before loading a user", async () => {
    when(authorization.authorize(anything())).thenReject(new Error("unauthorized"));
    await expect(service.getUser(token, "@target")).rejects.toThrow("unauthorized");
    verify(users.get(anything())).never();
  });

  it("delegates logout revocation", async () => {
    await service.logout(token);
    verify(authorization.logout(deepEqual(token))).once();
  });
});
