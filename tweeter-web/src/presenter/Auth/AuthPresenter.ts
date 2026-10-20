import { User, AuthToken } from "tweeter-shared";
import { UserService } from "../../model.service/UserService";
import { Observer, Presenter } from "../Presenter";

export interface AuthObserver extends Observer {
  setLoading: (loading: boolean) => void;
  updateUserInfo: (currentUser: User, displayedUser: User | null, authToken: AuthToken, remember: boolean) => void;
  navigate: (path: string) => void;
}

export abstract class AuthPresenter<O extends AuthObserver = AuthObserver> extends Presenter<O> {
  private _userService: UserService;

  public constructor(
    observer: O
  ) {
    super(observer);
    this._userService = new UserService();
  }

  protected get userService(): UserService {
    return this._userService;
  }
}
