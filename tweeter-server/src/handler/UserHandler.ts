// AI-assisted: see AI-ATTRIBUTION.md
import { APIGatewayProxyHandler } from "aws-lambda";
import { Dto, RegisterRequest, TweeterResponse } from "tweeter-shared";
import { UserService } from "../service/UserService";
import { apiHandler, BadRequest, text, token } from "./ApiHandler";

export function userHandler(operation: "login" | "register" | "logout" | "get", service = new UserService()): APIGatewayProxyHandler {
  return apiHandler(async (body) => {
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
    return response;
  });
}
