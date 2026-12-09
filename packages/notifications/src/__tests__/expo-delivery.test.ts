/**
 * ExpoPushDelivery against a stubbed `fetch`: batching (Expo accepts ≤ 100
 * messages per request) and the transient / permanent failure split.
 */
import { afterEach, describe, expect, it, spyOn } from "bun:test";
import type { DeliveryMessage } from "../delivery";
import { DeliveryError, EXPO_BATCH_SIZE, ExpoPushDelivery } from "../delivery";

const messages = (n: number): DeliveryMessage[] =>
  Array.from({ length: n }, (_, i) => ({
    to: `ExponentPushToken[${i}]`,
    title: "T",
  }));

const okResponse = (count: number) =>
  new Response(
    JSON.stringify({
      data: Array.from({ length: count }, (_, i) => ({
        status: "ok",
        id: `t-${i}`,
      })),
    }),
    { status: 200 }
  );

function sendBody(init: RequestInit | undefined): unknown[] {
  return JSON.parse(String(init?.body)) as unknown[];
}

describe("ExpoPushDelivery", () => {
  let fetchSpy: ReturnType<typeof spyOn> | undefined;

  afterEach(() => {
    fetchSpy?.mockRestore();
  });

  it(`sends at most ${EXPO_BATCH_SIZE} messages per request, in order`, async () => {
    const sizes: number[] = [];
    fetchSpy = spyOn(globalThis, "fetch").mockImplementation(((
      _url: string,
      init?: RequestInit
    ) => {
      const body = sendBody(init);
      sizes.push(body.length);
      return Promise.resolve(okResponse(body.length));
    }) as unknown as typeof fetch);

    const tickets = await new ExpoPushDelivery("http://expo.test").send(
      messages(250)
    );

    expect(sizes).toEqual([100, 100, 50]);
    expect(tickets).toHaveLength(250);
  });

  it("a 5xx is transient and carries the tickets of earlier batches", async () => {
    let call = 0;
    fetchSpy = spyOn(globalThis, "fetch").mockImplementation(((
      _url: string,
      init?: RequestInit
    ) => {
      call += 1;
      const body = sendBody(init);
      return Promise.resolve(
        call === 1
          ? okResponse(body.length)
          : new Response("down", { status: 503 })
      );
    }) as unknown as typeof fetch);

    const error = await new ExpoPushDelivery("http://expo.test")
      .send(messages(150))
      .catch((err: unknown) => err);

    expect(error).toBeInstanceOf(DeliveryError);
    expect((error as DeliveryError).transient).toBe(true);
    expect((error as DeliveryError).tickets).toHaveLength(100);
  });

  it("a 429 is transient, a network error is transient, a 400 is not", async () => {
    const delivery = new ExpoPushDelivery("http://expo.test");
    const outcomes: Array<Response | Error> = [
      new Response("slow down", { status: 429 }),
      new TypeError("fetch failed"),
      new Response("bad", { status: 400 }),
    ];
    fetchSpy = spyOn(globalThis, "fetch").mockImplementation((() => {
      const next = outcomes.shift();
      return next instanceof Error
        ? Promise.reject(next)
        : Promise.resolve(next);
    }) as unknown as typeof fetch);

    const transient: boolean[] = [];
    for (const _ of [1, 2, 3]) {
      // biome-ignore lint/performance/noAwaitInLoops: each call consumes the next stubbed outcome in order.
      const err = (await delivery
        .send(messages(1))
        .catch((e: unknown) => e)) as DeliveryError;
      transient.push(err.transient);
    }
    expect(transient).toEqual([true, true, false]);
  });
});
