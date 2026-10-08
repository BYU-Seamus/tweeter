import { AuthToken, User } from "tweeter-shared";
import { UserService } from "../../model.service/UserService";
import { NavigateFunction } from "react-router-dom";
import { Buffer } from "buffer";

export interface RegisterObserver {
  updateUserInfo: (currentUser: User, displayedUser: User | null, authToken: AuthToken, remember: boolean) => void;
  displayErrorMessage: (message: string, bootstrapClasses?: string | undefined) => string;
  navigate: NavigateFunction;

}

type Image = {
  url: string,
  ext: string,
  bytes: Uint8Array,
}

export class RegisterPresenter {
  private observer: RegisterObserver;
  private userService: UserService;

  private _isLoading: boolean = true;

  private _image: Image = {
    url: "",
    ext: "",
    bytes: new Uint8Array(),
  };

  public constructor(
    observer: RegisterObserver
  ) {
    this.observer = observer;
    this.userService = new UserService();
  }

  public hasImage() {
    return (
      this.image.url &&
      this.image.ext
    );
  }

  public async register(
    firstName: string,
    lastName: string,
    alias: string,
    password: string,
    rememberMe: boolean
  ) {
    try {
      this.isLoading = true;

      const [user, authToken] = await this.userService.register(
        firstName,
        lastName,
        alias,
        password,
        this.image.bytes,
        this.image.ext
      );

      this.observer.updateUserInfo(user, user, authToken, rememberMe);
      this.observer.navigate(`/feed/${user.alias}`);
    } catch (error) {
      this.observer.displayErrorMessage(
        `Failed to register user because of exception: ${error}`,
      );
    } finally {
      this.isLoading = false;
    }
  };

  public handleImageFile(file: File | undefined) {
    if (file) {
      this.image.url = URL.createObjectURL(file);

      const reader = new FileReader();
      reader.onload = (event: ProgressEvent<FileReader>) => {
        const imageStringBase64 = event.target?.result as string;

        // Remove unnecessary file metadata from the start of the string.
        const imageStringBase64BufferContents =
          imageStringBase64.split("base64,")[1];

        const bytes: Uint8Array = Buffer.from(
          imageStringBase64BufferContents,
          "base64"
        );

        this.image.bytes = bytes;
      };
      reader.readAsDataURL(file);

      // Set image file extension (and move to a separate method)
      const fileExtension = this.getFileExtension(file);
      if (fileExtension) {
        this.image.ext = fileExtension;
      }
    } else {
      this.image.url = "";
      this.image.bytes = new Uint8Array();
    }
  }

  private getFileExtension(file: File): string | undefined {
    return file.name.split(".").pop();
  };

  public get image(): Image {
    return this._image;
  }
  private set image(value: Image) {
    this._image = value;
  }
  public get isLoading(): boolean {
    return this._isLoading;
  }
  private set isLoading(value: boolean) {
    this._isLoading = value;
  }
}
