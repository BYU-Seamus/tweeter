// AI-assisted: see AI-ATTRIBUTION.md
import { SQSClient } from "@aws-sdk/client-sqs";
import { AwsDAOFactory, storageConfig } from "../dao/aws/AwsDAOFactory";
import { SqsPostWorkQueue } from "../queue/aws/SqsPostWorkQueue";
import { SqsFeedChunkQueue } from "../queue/aws/SqsFeedChunkQueue";
import { PostingPlannerService } from "../service/PostingPlannerService";
import { HistoryPostingPlannerService } from "../service/HistoryPostingPlannerService";
import { PostingDispatchService } from "../service/PostingDispatchService";
import { PacedFeedDAO } from "../dao/PacedFeedDAO";
import { FeedChunkDeliveryService } from "../service/FeedChunkDeliveryService";

let workers: ReturnType<typeof createWorkers> | undefined;
function createWorkers() {
  const config = storageConfig(), factory = new AwsDAOFactory(config), client = new SQSClient({ region: config.region });
  const postQueue = new SqsPostWorkQueue(client, process.env.POST_WORK_QUEUE_URL ?? "");
  const feedQueue = new SqsFeedChunkQueue(client, process.env.FEED_WORK_QUEUE_URL ?? "");
  return { dispatch: new PostingDispatchService(factory.outbox(), postQueue),
    planner: new HistoryPostingPlannerService(factory.asyncPosts(), factory.audienceHistory(), factory.chunks(), feedQueue,
      new PostingPlannerService(factory.plans(), factory.chunks(), feedQueue)),
    // Five consumers share the course ceiling of 100 WCUs; lower table capacity still relies on retries.
    feed: new FeedChunkDeliveryService(factory.chunks(), new PacedFeedDAO(factory.feeds(), 20)) };
}
export function getWorkers() { return workers ??= createWorkers(); }
