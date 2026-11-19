// AI-assisted: see AI-ATTRIBUTION.md
import { UserDAO } from "./UserDAO";
import { SessionDAO } from "./SessionDAO";
import { FollowDAO } from "./FollowDAO";
import { StoryDAO } from "./StoryDAO";
import { FeedDAO } from "./FeedDAO";
import { ProfileImageDAO } from "./ProfileImageDAO";

/** Services depend on this abstraction; the Lambda composition root chooses a provider. */
export interface DAOFactory {
  users(): UserDAO;
  sessions(): SessionDAO;
  follows(): FollowDAO;
  stories(): StoryDAO;
  feeds(): FeedDAO;
  profileImages(): ProfileImageDAO;
}
