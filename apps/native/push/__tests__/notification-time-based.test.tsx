/**
 * Pushes the server sends on its own schedule (reminder, attendance prompt,
 * proposal and match-request expiry): where a tap goes.
 */
import { act, renderHook } from "@testing-library/react-native";
import { useNotificationTapHandler } from "@/push/use-notification-tap-handler";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush }),
}));

let tapListener: ((response: unknown) => void) | null = null;
jest.mock("expo-notifications", () => ({
  addNotificationResponseReceivedListener: jest.fn((cb) => {
    tapListener = cb;
    return { remove: jest.fn() };
  }),
  getLastNotificationResponseAsync: () => Promise.resolve(null),
}));

const tap = (data: Record<string, unknown>) =>
  act(() => {
    tapListener?.({ notification: { request: { content: { data } } } });
    return Promise.resolve();
  });

beforeEach(() => {
  tapListener = null;
  mockPush.mockClear();
});

describe("time-based pushes", () => {
  it.each([
    ["meetup_reminder", { meetupId: "m-1" }, "/"],
    ["meetup_attendance_prompt", { meetupId: "m-1" }, "/"],
    ["meetup_proposal_expired", { meetupId: "m-1" }, "/"],
    ["match_request_expired", { matchRequestId: "mr-1" }, "/suggestions"],
  ])("tapping %s opens %s", async (type, extra, route) => {
    renderHook(() => useNotificationTapHandler());
    await tap({ type, ...extra });
    expect(mockPush).toHaveBeenCalledWith(route);
  });
});
