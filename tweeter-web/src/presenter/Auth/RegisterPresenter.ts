import { Buffer } from "buffer";
import { AuthObserver, AuthPresenter } from "./AuthPresenter";

export interface RegisterObserver extends AuthObserver {
  setImageUrl: (imageUrl: string) => void;
  setImageExtension: (imageExtension: string) => void;
  setImageBytes: (imageBytes: Uint8Array) => void;
}

export class RegisterPresenter extends AuthPresenter<RegisterObserver> {
  public constructor(
    observer: RegisterObserver
  ) {
    super(observer);
  }

  public async register(
    firstName: string,
    lastName: string,
    alias: string,
    password: string,
    rememberMe: boolean,
    imageBytes: Uint8Array,
    imageExtension: string,
  ) {
    try {
      this.observer.setLoading(true);

      const [user, authToken] = await this.userService.register(
        firstName,
        lastName,
        alias,
        password,
        imageBytes,
        imageExtension
      );

      this.observer.updateUserInfo(user, user, authToken, rememberMe);
      this.observer.navigate(`/feed/${user.alias}`);
    } catch (error) {
      this.observer.displayErrorMessage(
        `Failed to register user because of exception: ${error}`,
      );
    } finally {
      this.observer.setLoading(false);
    }
  };

  public handleImageFile(file: File | undefined) {
    if (file) {
      this.observer.setImageUrl(URL.createObjectURL(file));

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

        this.observer.setImageBytes(bytes);
      };
      reader.readAsDataURL(file);

      this.observer.setImageExtension(this.getFileExtension(file) ?? "");
    } else {
      this.observer.setImageUrl("");
      this.observer.setImageExtension("");
      this.observer.setImageBytes(new Uint8Array());
    }
  }

  private getFileExtension(file: File): string | undefined {
    return file.name.split(".").pop();
  };

}
