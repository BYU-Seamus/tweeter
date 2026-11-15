// AI-assisted: see AI-ATTRIBUTION.md on the docs branch.
export interface UserDto {
  firstName: string;
  lastName: string;
  alias: string;
  imageUrl: string;
}

export interface AuthTokenDto {
  token: string;
  timestamp: number;
}

export interface StatusDto {
  post: string;
  user: UserDto;
  timestamp: number;
}
