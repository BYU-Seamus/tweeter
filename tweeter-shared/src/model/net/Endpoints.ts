// AI-assisted: see AI-ATTRIBUTION.md on the docs branch.
export const Endpoints = {
  register: "/user/register",
  login: "/user/login",
  logout: "/user/logout",
  getUser: "/user/get",
  followers: "/follower/list",
  followees: "/followee/list",
  followerCount: "/follower/count",
  followeeCount: "/followee/count",
  isFollower: "/follow/is-follower",
  follow: "/follow/create",
  unfollow: "/follow/delete",
  feed: "/status/feed",
  story: "/status/story",
  postStatus: "/status/post",
} as const;
