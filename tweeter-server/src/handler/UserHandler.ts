// AI-assisted: see AI-ATTRIBUTION.md
import { APIGatewayProxyHandler } from "aws-lambda";
import { Dto, RegisterRequest, TweeterResponse } from "tweeter-shared";
import { UserService } from "../service/UserService";

class BadRequest extends Error {}
type Body = Record<string, unknown>;
function text(body: Body, field: string): string {
  const value = body[field];
  if (typeof value !== "string" || !value.trim()) throw new BadRequest(`${field} is required`);
  return value;
}
function token(body: Body) {
  const value = body.authToken;
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new BadRequest("authToken is required");
  const auth = value as Body;
  const token = text(auth, "token");
  if (typeof auth.timestamp !== "number" || !Number.isFinite(auth.timestamp)) throw new BadRequest("Invalid authToken timestamp");
  return Dto.toToken({ token, timestamp: auth.timestamp });
}

export function userHandler(operation: "login" | "register" | "logout" | "get", service = new UserService()): APIGatewayProxyHandler {
  return async (event) => {
    const headers = { "Access-Control-Allow-Origin": "*", "Content-Type": "application/json" };
    try {
      let body: Body;
      try {
        const parsed: unknown = JSON.parse(event.isBase64Encoded ? Buffer.from(event.body || "", "base64").toString("utf8") : event.body || "");
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error();
        body = parsed as Body;
      } catch { throw new BadRequest("Request body must be a JSON object"); }
      let response: TweeterResponse;
      if (operation === "login" || operation === "register") {
        const alias = text(body, "alias");
        const password = text(body, "password");
        let session;
        if (operation === "register") {
          const request: RegisterRequest = { alias, password, firstName: text(body, "firstName"), lastName: text(body, "lastName"), imageStringBase64: text(body, "imageStringBase64"), imageFileExtension: text(body, "imageFileExtension") };
          if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(request.imageStringBase64)) throw new BadRequest("Invalid base64 image");
          session = await service.register(request);
        } else session = await service.login(alias, password);
        const [user, authToken] = session;
        response = { success: true, ...{ user: Dto.user(user), authToken: Dto.token(authToken) } };
      } else {
        const authToken = token(body);
        if (operation === "logout") {
          await service.logout(authToken);
          response = { success: true };
        } else {
          const user = await service.getUser(authToken, text(body, "alias"));
          response = { success: true, ...{ user: user ? Dto.user(user) : null } };
        }
      }
      return { statusCode: 200, headers, body: JSON.stringify(response) };
    } catch (error) {
      const badRequest = error instanceof BadRequest;
      return { statusCode: badRequest ? 400 : 500, headers, body: JSON.stringify({ success: false, message: badRequest ? error.message : "Internal server error" }) };
    }
  };
}
