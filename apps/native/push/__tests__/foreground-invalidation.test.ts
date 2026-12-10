/**
 * A push that arrives while the app is open refreshes the feature caches it
 * makes stale. Each push type maps to a feature's invalidate helper.
 */
import { PUSH_TYPES } from "@sip-and-speak/contracts/push";
import type { QueryClient } from "@tanstack/react-query";

import * as chat from "@/features/chat";
import * as matching from "@/features/matching";
import * as meetups from "@/features/meetups";
import * as profile from "@/features/profile";
import { invalidateForPush } from "@/push/foreground-invalidation";

jest.mock("@/features/chat", () => ({
  invalidateChat: jest.fn(),
  invalidateChatList: jest.fn(),
  invalidateLockedChat: jest.fn(),
}));
jest.mock("@/features/matching", () => ({ invalidateMatching: jest.fn() }));
jest.mock("@/features/meetups", () => ({ invalidateMeetups: jest.fn() }));
jest.mock("@/features/profile", () => ({ invalidateProfile: jest.fn() }));

const mockChat = jest.mocked(chat);
const mockMatching = jest.mocked(matching);
const mockMeetups = jest.mocked(meetups);
const mockProfile = jest.mocked(profile);

const queryClient = {} as QueryClient;
const helpers = [
  mockChat.invalidateChat,
  mockChat.invalidateChatList,
  mockChat.invalidateLockedChat,
  mockMatching.invalidateMatching,
  mockMeetups.invalidateMeetups,
  mockProfile.invalidateProfile,
];

beforeEach(() => {
  for (const helper of helpers) {
    helper.mockClear();
  }
});

describe("invalidateForPush", () => {
  it.each(PUSH_TYPES)("refreshes at least one feature for %s", (type) => {
    invalidateForPush(queryClient, type);
    const calls = helpers.reduce((n, h) => n + h.mock.calls.length, 0);
    expect(calls).toBeGreaterThan(0);
  });

  it.each([
    "meetup_reminder",
    "meetup_attendance_prompt",
    "meetup_proposal_expired",
  ] as const)("refreshes meetups for the time-based %s push", (type) => {
    invalidateForPush(queryClient, type);
    expect(mockMeetups.invalidateMeetups).toHaveBeenCalledWith(queryClient);
  });

  it("refreshes match lists when a match request expires", () => {
    invalidateForPush(queryClient, "match_request_expired");
    expect(mockMatching.invalidateMatching).toHaveBeenCalledWith(queryClient);
  });

  it("refreshes match lists for a match request", () => {
    invalidateForPush(queryClient, "match_request");
    expect(mockMatching.invalidateMatching).toHaveBeenCalledWith(queryClient);
  });

  it("refreshes meetups and the chat list for a confirmed meetup", () => {
    invalidateForPush(queryClient, "meetup_confirmed");
    expect(mockMeetups.invalidateMeetups).toHaveBeenCalledWith(queryClient);
    expect(mockChat.invalidateChatList).toHaveBeenCalledWith(queryClient);
  });

  it("refreshes chat for a new message", () => {
    invalidateForPush(queryClient, "message_received");
    expect(mockChat.invalidateChat).toHaveBeenCalledWith(queryClient);
  });
});
