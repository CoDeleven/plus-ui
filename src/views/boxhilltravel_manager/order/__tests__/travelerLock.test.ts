import { describe, expect, it } from "vitest";
import {
  canChangeTravelerLock,
  travelerDetailsState,
  travelerLockedBy,
} from "../orderView";

describe("travelerDetailsState", () => {
  it("maps backend statuses", () => {
    expect(travelerDetailsState({ travelerStatus: "CONFIRMED" })).toBe(
      "locked",
    );
    expect(
      travelerDetailsState({ travelerStatus: "PENDING_CONFIRMATION" }),
    ).toBe("pending");
    expect(travelerDetailsState({ travelerStatus: "INCOMPLETE" })).toBe(
      "incomplete",
    );
    expect(travelerDetailsState({ travelerStatus: " confirmed " })).toBe(
      "locked",
    );
  });

  it("is unknown when the backend does not send a status", () => {
    expect(travelerDetailsState({})).toBe("unknown");
    expect(travelerDetailsState(undefined)).toBe("unknown");
    expect(travelerDetailsState({ travelerStatus: "SOMETHING_NEW" })).toBe(
      "unknown",
    );
  });
});

describe("travelerLockedBy", () => {
  it("is the customer when a customer id is set", () => {
    expect(
      travelerLockedBy({
        travelerStatus: "CONFIRMED",
        travelerConfirmedBy: 12,
      }),
    ).toBe("customer");
  });

  it("is staff or the deadline job when no customer id is set", () => {
    expect(travelerLockedBy({ travelerStatus: "CONFIRMED" })).toBe(
      "staffOrAuto",
    );
    expect(
      travelerLockedBy({
        travelerStatus: "CONFIRMED",
        travelerConfirmedBy: "",
      }),
    ).toBe("staffOrAuto");
  });

  it("is undefined when not locked", () => {
    expect(
      travelerLockedBy({
        travelerStatus: "PENDING_CONFIRMATION",
        travelerConfirmedBy: 12,
      }),
    ).toBeUndefined();
  });
});

describe("canChangeTravelerLock", () => {
  it("allows active bookings, including deposit-paid", () => {
    for (const status of [0, 1, 2, 6])
      expect(canChangeTravelerLock({ status })).toBe(true);
  });

  it("blocks completed, cancelled and refunded bookings", () => {
    for (const status of [3, 4, 5])
      expect(canChangeTravelerLock({ status })).toBe(false);
    expect(canChangeTravelerLock(undefined)).toBe(false);
  });
});
