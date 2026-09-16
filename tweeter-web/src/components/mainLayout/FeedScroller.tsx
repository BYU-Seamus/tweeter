import { useContext } from "react";
import {
  UserInfoContext,
  UserInfoActionsContext,
} from "../userInfo/UserInfoContexts";
import { AuthToken, FakeData, Status, User } from "tweeter-shared";
import { useState, useEffect } from "react";
import InfiniteScroll from "react-infinite-scroll-component";
import { ToastActionsContext } from "../toaster/ToastContexts";
import { useParams } from "react-router-dom";
import { ToastType } from "../toaster/Toast";
import StatusItem from "../statusItem/StatusItem";
import StatusItemScroller from "../statusItem/StatusItemScroller";

export const PAGE_SIZE = 10;

const FeedScroller = () => {
  const loadMoreFeedItems = async (
    authToken: AuthToken,
    userAlias: string,
    pageSize: number,
    lastItem: Status | null
  ): Promise<[Status[], boolean]> => {
    // TODO: Replace with the result of calling server
    return FakeData.instance.getPageOfStatuses(lastItem, pageSize);
  };

  return (
    <StatusItemScroller retrieveMore={loadMoreFeedItems} featurePath="feed" />
  );
};

export default FeedScroller;
