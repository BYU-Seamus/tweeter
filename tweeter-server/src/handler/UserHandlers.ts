// AI-assisted: see AI-ATTRIBUTION.md
import { AuthToken, AuthResponse, AuthenticatedRequest, LoginRequest, RegisterRequest, TweeterResponse, UserRequest, UserResponse } from "tweeter-shared";
import { UserService } from "../service/UserService";
import { handler, strings, token } from "./Validation";

const service = new UserService();
const credentials = (r: Record<string, unknown>) => strings(r, "alias", "password");

export const login = handler<LoginRequest, AuthResponse>(credentials, async r => {
  const [user, authToken] = await service.login(r.alias, r.password);
  return { success: true, user: user.dto, authToken: authToken.dto };
});

export const register = handler<RegisterRequest, AuthResponse>(r => {
  credentials(r);
  strings(r, "firstName", "lastName", "imageStringBase64", "imageFileExtension");
}, async r => {
  const [user, authToken] = await service.register(r.firstName, r.lastName, r.alias,
    r.password, r.imageStringBase64, r.imageFileExtension);
  return { success: true, user: user.dto, authToken: authToken.dto };
});

export const logout = handler<AuthenticatedRequest, TweeterResponse>(r => token(r.authToken), async r => {
  await service.logout(AuthToken.fromDto(r.authToken));
  return { success: true };
});

export const getUser = handler<UserRequest, UserResponse>(r => {
  token(r.authToken);
  strings(r, "userAlias");
}, async r => {
  const user = await service.getUser(AuthToken.fromDto(r.authToken), r.userAlias);
  return { success: true, user: user?.dto ?? null };
});
